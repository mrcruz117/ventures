package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"math"
	"math/rand"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"crowdcut"
)

func writeTestWAV(t *testing.T, path string, samples []float32, rate int) {
	t.Helper()
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	dataBytes := len(samples) * 2
	hdr := make([]byte, 44)
	copy(hdr[0:4], "RIFF")
	binary.LittleEndian.PutUint32(hdr[4:8], uint32(36+dataBytes))
	copy(hdr[8:12], "WAVE")
	copy(hdr[12:16], "fmt ")
	binary.LittleEndian.PutUint32(hdr[16:20], 16)
	binary.LittleEndian.PutUint16(hdr[20:22], 1)
	binary.LittleEndian.PutUint16(hdr[22:24], 1)
	binary.LittleEndian.PutUint32(hdr[24:28], uint32(rate))
	binary.LittleEndian.PutUint32(hdr[28:32], uint32(rate*2))
	binary.LittleEndian.PutUint16(hdr[32:34], 2)
	binary.LittleEndian.PutUint16(hdr[34:36], 16)
	copy(hdr[36:40], "data")
	binary.LittleEndian.PutUint32(hdr[40:44], uint32(dataBytes))
	if _, err := f.Write(hdr); err != nil {
		t.Fatal(err)
	}
	pcm := make([]byte, dataBytes)
	for i, s := range samples {
		v := int(math.Round(float64(s) * 32767.0))
		if v > 32767 {
			v = 32767
		} else if v < -32768 {
			v = -32768
		}
		binary.LittleEndian.PutUint16(pcm[2*i:2*i+2], uint16(int16(v)))
	}
	if _, err := f.Write(pcm); err != nil {
		t.Fatal(err)
	}
}

func TestCLIOutputsValidTimelineJSON(t *testing.T) {
	const rate = 48000
	rng := rand.New(rand.NewSource(77))
	master := make([]float32, rate*15)
	for i := range master {
		tf := float64(i) / rate
		master[i] = float32(0.4*math.Sin(2*math.Pi*(220+110*math.Sin(2*math.Pi*0.6*tf))*tf) + 0.3*(rng.Float64()*2-1))
	}
	other := make([]float32, rate*8)
	rng2 := rand.New(rand.NewSource(88))
	for i := range other {
		tf := float64(i) / rate
		other[i] = float32(0.4*math.Sin(2*math.Pi*510*tf) + 0.3*(rng2.Float64()*2-1))
	}

	dir := t.TempDir()
	p1 := filepath.Join(dir, "c1.wav")
	p2 := filepath.Join(dir, "c2.wav")
	p3 := filepath.Join(dir, "other.wav")
	writeTestWAV(t, p1, master[0:rate*10], rate)
	writeTestWAV(t, p2, master[rate*3:rate*13], rate)
	writeTestWAV(t, p3, other, rate)

	var stdout, stderr bytes.Buffer
	code := run([]string{"-verbose", p1, p2, p3}, &stdout, &stderr)
	if code != 0 {
		t.Fatalf("cli exited %d: stderr=%s", code, stderr.String())
	}
	if !strings.Contains(stderr.String(), "sync finished") {
		t.Errorf("expected verbose logs on stderr, got %q", stderr.String())
	}

	var tl crowdcut.Timeline
	if err := json.Unmarshal(stdout.Bytes(), &tl); err != nil {
		t.Fatalf("stdout is not valid timeline JSON: %v\n%s", err, stdout.String())
	}
	if len(tl.Placed) != 2 || len(tl.Unplaced) != 1 || len(tl.Moments) != 1 {
		t.Fatalf("unexpected CLI timeline: %+v", tl)
	}
	if math.Abs(tl.Placed[1].Start-3.0) > 0.001 {
		t.Errorf("expected c2 at 3.0s, got %.6fs", tl.Placed[1].Start)
	}
}
