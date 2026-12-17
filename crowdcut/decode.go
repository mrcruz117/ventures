package crowdcut

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

func LoadClip(path string) (Clip, error) {
	f, err := os.Open(path)
	if err != nil {
		return Clip{}, err
	}
	var hdr [12]byte
	n, readErr := io.ReadFull(f, hdr[:])
	_ = f.Close()
	if readErr != nil && !errors.Is(readErr, io.ErrUnexpectedEOF) {
		return Clip{}, readErr
	}

	if n >= 12 && string(hdr[0:4]) == "RIFF" && string(hdr[8:12]) == "WAVE" {
		return loadWAV(path)
	}
	return loadWithFFmpeg(path)
}

func loadWAV(path string) (Clip, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return Clip{}, err
	}
	if len(data) < 44 || string(data[0:4]) != "RIFF" || string(data[8:12]) != "WAVE" {
		return Clip{}, errors.New("invalid WAV header")
	}

	var (
		audioFormat   uint16
		channels      uint16
		sampleRate    uint32
		bitsPerSample uint16
		haveFmt       bool
		pcmData       []byte
		createdAt     time.Time
	)

	pos := 12
	for pos+8 <= len(data) {
		chunkID := string(data[pos : pos+4])
		chunkSize := int(binary.LittleEndian.Uint32(data[pos+4 : pos+8]))
		pos += 8
		if chunkSize < 0 || pos+chunkSize > len(data) {
			if chunkID == "data" && pos < len(data) {
				chunkSize = len(data) - pos
			} else {
				break
			}
		}
		chunk := data[pos : pos+chunkSize]
		pos += chunkSize
		if chunkSize%2 == 1 && pos < len(data) {
			pos++
		}

		switch chunkID {
		case "fmt ":
			if len(chunk) < 16 {
				return Clip{}, errors.New("truncated WAV fmt chunk")
			}
			audioFormat = binary.LittleEndian.Uint16(chunk[0:2])
			channels = binary.LittleEndian.Uint16(chunk[2:4])
			sampleRate = binary.LittleEndian.Uint32(chunk[4:8])
			bitsPerSample = binary.LittleEndian.Uint16(chunk[14:16])
			if audioFormat == 0xFFFE && len(chunk) >= 40 {
				audioFormat = binary.LittleEndian.Uint16(chunk[24:26])
			}
			haveFmt = true
		case "data":
			pcmData = chunk
		case "bext":
			if createdAt.IsZero() {
				if ts, ok := parseBextTimestamp(chunk); ok {
					createdAt = ts
				}
			}
		case "LIST":
			if len(chunk) >= 4 && string(chunk[0:4]) == "INFO" {
				if ts, ok := parseWAVInfoTimestamp(chunk[4:]); ok {
					createdAt = ts
				}
			}
		}
	}

	if !haveFmt || len(pcmData) == 0 || channels == 0 || sampleRate == 0 {
		return Clip{}, errors.New("incomplete WAV file")
	}

	samples, err := decodePCM(pcmData, audioFormat, int(channels), int(bitsPerSample))
	if err != nil {
		return Clip{}, err
	}

	return Clip{
		ID:         path,
		Path:       path,
		SampleRate: int(sampleRate),
		Samples:    samples,
		Duration:   float64(len(samples)) / float64(sampleRate),
		CreatedAt:  createdAt,
	}, nil
}

func decodePCM(data []byte, audioFormat uint16, channels, bitsPerSample int) ([]float32, error) {
	bytesPerSample := bitsPerSample / 8
	if bytesPerSample == 0 || bitsPerSample%8 != 0 {
		return nil, fmt.Errorf("unsupported bits per sample: %d", bitsPerSample)
	}
	frameBytes := bytesPerSample * channels
	numFrames := len(data) / frameBytes
	out := make([]float32, numFrames)
	invCh := 1.0 / float64(channels)

	switch {
	case audioFormat == 1 && bitsPerSample == 8:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				sum += (float64(data[base+c]) - 128.0) / 128.0
			}
			out[i] = float32(sum * invCh)
		}
	case audioFormat == 1 && bitsPerSample == 16:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				v := int16(binary.LittleEndian.Uint16(data[base+2*c : base+2*c+2]))
				sum += float64(v) / 32768.0
			}
			out[i] = float32(sum * invCh)
		}
	case audioFormat == 1 && bitsPerSample == 24:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				off := base + 3*c
				v := int32(data[off]) | int32(data[off+1])<<8 | int32(data[off+2])<<16
				if v&0x800000 != 0 {
					v |= ^0xFFFFFF
				}
				sum += float64(v) / 8388608.0
			}
			out[i] = float32(sum * invCh)
		}
	case audioFormat == 1 && bitsPerSample == 32:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				v := int32(binary.LittleEndian.Uint32(data[base+4*c : base+4*c+4]))
				sum += float64(v) / 2147483648.0
			}
			out[i] = float32(sum * invCh)
		}
	case audioFormat == 3 && bitsPerSample == 32:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				bits := binary.LittleEndian.Uint32(data[base+4*c : base+4*c+4])
				sum += float64(math.Float32frombits(bits))
			}
			out[i] = float32(sum * invCh)
		}
	case audioFormat == 3 && bitsPerSample == 64:
		for i := 0; i < numFrames; i++ {
			var sum float64
			base := i * frameBytes
			for c := 0; c < channels; c++ {
				bits := binary.LittleEndian.Uint64(data[base+8*c : base+8*c+8])
				sum += math.Float64frombits(bits)
			}
			out[i] = float32(sum * invCh)
		}
	default:
		return nil, fmt.Errorf("unsupported WAV format=%d bits=%d", audioFormat, bitsPerSample)
	}
	return out, nil
}

func parseBextTimestamp(chunk []byte) (time.Time, bool) {
	if len(chunk) < 338 {
		return time.Time{}, false
	}
	dateStr := strings.TrimRight(string(chunk[320:330]), "\x00 ")
	timeStr := strings.TrimRight(string(chunk[330:338]), "\x00 ")
	if dateStr == "" || timeStr == "" {
		return time.Time{}, false
	}
	return parseTimestampString(dateStr + "T" + timeStr + "Z")
}

func parseWAVInfoTimestamp(chunk []byte) (time.Time, bool) {
	pos := 0
	for pos+8 <= len(chunk) {
		id := string(chunk[pos : pos+4])
		sz := int(binary.LittleEndian.Uint32(chunk[pos+4 : pos+8]))
		pos += 8
		if sz < 0 || pos+sz > len(chunk) {
			break
		}
		val := strings.TrimRight(string(chunk[pos:pos+sz]), "\x00 ")
		pos += sz
		if sz%2 == 1 && pos < len(chunk) {
			pos++
		}
		if id == "ICRD" && val != "" {
			if ts, ok := parseTimestampString(val); ok {
				return ts, true
			}
		}
	}
	return time.Time{}, false
}

func parseTimestampString(s string) (time.Time, bool) {
	s = strings.TrimSpace(s)
	layouts := []string{
		time.RFC3339Nano,
		time.RFC3339,
		"2006-01-02 15:04:05.999999999",
		"2006-01-02T15:04:05.999999999",
		"2006-01-02 15:04:05",
		"2006-01-02T15:04:05",
		"2006:01:02 15:04:05",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if ts, err := time.Parse(layout, s); err == nil {
			return ts.UTC(), true
		}
	}
	return time.Time{}, false
}

func parseMP4CreationTime(path string) (time.Time, bool) {
	f, err := os.Open(path)
	if err != nil {
		return time.Time{}, false
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return time.Time{}, false
	}
	return scanMP4Atoms(f, 0, info.Size())
}

func scanMP4Atoms(r io.ReaderAt, offset, end int64) (time.Time, bool) {
	var hdr [16]byte
	for offset+8 <= end {
		if _, err := r.ReadAt(hdr[:8], offset); err != nil {
			return time.Time{}, false
		}
		size := int64(binary.BigEndian.Uint32(hdr[0:4]))
		atomType := string(hdr[4:8])
		hdrLen := int64(8)
		if size == 1 {
			if offset+16 > end {
				return time.Time{}, false
			}
			if _, err := r.ReadAt(hdr[8:16], offset+8); err != nil {
				return time.Time{}, false
			}
			size = int64(binary.BigEndian.Uint64(hdr[8:16]))
			hdrLen = 16
		} else if size == 0 {
			size = end - offset
		}
		if size < hdrLen || offset+size > end {
			return time.Time{}, false
		}

		bodyStart := offset + hdrLen
		bodyEnd := offset + size
		switch atomType {
		case "moov":
			if ts, ok := scanMP4Atoms(r, bodyStart, bodyEnd); ok {
				return ts, true
			}
		case "mvhd":
			if bodyEnd-bodyStart >= 12 {
				var buf [20]byte
				n := bodyEnd - bodyStart
				if n > int64(len(buf)) {
					n = int64(len(buf))
				}
				if _, err := r.ReadAt(buf[:n], bodyStart); err == nil {
					version := buf[0]
					var secs uint64
					if version == 0 && n >= 8 {
						secs = uint64(binary.BigEndian.Uint32(buf[4:8]))
					} else if version == 1 && n >= 12 {
						secs = binary.BigEndian.Uint64(buf[4:12])
					}
					if secs > 0 {
						epoch1904 := time.Date(1904, 1, 1, 0, 0, 0, 0, time.UTC)
						return epoch1904.Add(time.Duration(secs) * time.Second), true
					}
				}
			}
		}
		offset += size
	}
	return time.Time{}, false
}

func loadWithFFmpeg(path string) (Clip, error) {
	ffmpegPath, err := exec.LookPath("ffmpeg")
	if err != nil {
		return Clip{}, errors.New("ffmpeg not found in PATH (required for non-WAV files)")
	}

	sampleRate, createdAt := probeMediaMetadata(path)
	if sampleRate <= 0 {
		sampleRate = 48000
	}
	if createdAt.IsZero() {
		if ts, ok := parseMP4CreationTime(path); ok {
			createdAt = ts
		}
	}

	cmd := exec.Command(
		ffmpegPath,
		"-v", "error",
		"-i", path,
		"-vn",
		"-ac", "1",
		"-ar", strconv.Itoa(sampleRate),
		"-f", "f32le",
		"pipe:1",
	)
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		msg := strings.TrimSpace(stderr.String())
		if msg == "" {
			msg = err.Error()
		}
		return Clip{}, fmt.Errorf("ffmpeg decode failed: %s", msg)
	}

	raw := stdout.Bytes()
	n := len(raw) / 4
	if n == 0 {
		return Clip{}, errors.New("no audio track decoded")
	}
	samples := make([]float32, n)
	for i := 0; i < n; i++ {
		bits := binary.LittleEndian.Uint32(raw[4*i : 4*i+4])
		samples[i] = math.Float32frombits(bits)
	}

	return Clip{
		ID:         path,
		Path:       path,
		SampleRate: sampleRate,
		Samples:    samples,
		Duration:   float64(n) / float64(sampleRate),
		CreatedAt:  createdAt,
	}, nil
}

func probeMediaMetadata(path string) (int, time.Time) {
	ffprobePath, err := exec.LookPath("ffprobe")
	if err != nil {
		return 0, time.Time{}
	}
	cmd := exec.Command(
		ffprobePath,
		"-v", "quiet",
		"-print_format", "json",
		"-show_format",
		"-show_streams",
		"-select_streams", "a:0",
		path,
	)
	out, err := cmd.Output()
	if err != nil {
		return 0, time.Time{}
	}
	var parsed struct {
		Format struct {
			Tags map[string]string `json:"tags"`
		} `json:"format"`
		Streams []struct {
			SampleRate string            `json:"sample_rate"`
			Tags       map[string]string `json:"tags"`
		} `json:"streams"`
	}
	if err := json.Unmarshal(out, &parsed); err != nil {
		return 0, time.Time{}
	}
	var rate int
	var createdAt time.Time
	if len(parsed.Streams) > 0 {
		if r, err := strconv.Atoi(parsed.Streams[0].SampleRate); err == nil && r > 0 {
			rate = r
		}
		for k, v := range parsed.Streams[0].Tags {
			if strings.EqualFold(k, "creation_time") {
				if ts, ok := parseTimestampString(v); ok {
					createdAt = ts
				}
			}
		}
	}
	if createdAt.IsZero() {
		for k, v := range parsed.Format.Tags {
			if strings.EqualFold(k, "creation_time") {
				if ts, ok := parseTimestampString(v); ok {
					createdAt = ts
				}
			}
		}
	}
	return rate, createdAt
}
