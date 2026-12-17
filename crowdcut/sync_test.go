package crowdcut

import (
	"encoding/binary"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func placedMap(tl Timeline) map[string]PlacedClip {
	m := make(map[string]PlacedClip, len(tl.Placed))
	for _, p := range tl.Placed {
		m[p.Clip] = p
	}
	return m
}

func TestSyncDegradedOverlappingClipsWithin1ms(t *testing.T) {
	const masterRate = 48000
	song := generateSyntheticSong(masterRate, 45.0, 101)
	dir := t.TempDir()

	specs := []struct {
		name  string
		start float64
		dur   float64
		deg   phoneDegradation
	}{
		{
			name: "phone-a.wav", start: 2.0, dur: 16.0,
			deg: phoneDegradation{
				gain: 0.45, lowHz: 260, highHz: 3900,
				echoes: []echoTap{{0.045, 0.28}, {0.095, 0.16}},
				drive:  2.2, snrDB: 0, dstRate: 48000,
			},
		},
		{
			name: "phone-b.wav", start: 7.345, dur: 17.0,
			deg: phoneDegradation{
				gain: 1.85, lowHz: 300, highHz: 3600,
				echoes: []echoTap{{0.060, 0.30}, {0.130, 0.14}},
				drive:  3.0, snrDB: 0, dstRate: 44100,
			},
		},
		{
			name: "phone-c.wav", start: 14.128, dur: 16.0,
			deg: phoneDegradation{
				gain: 0.80, lowHz: 240, highHz: 4200,
				echoes: []echoTap{{0.038, 0.25}, {0.088, 0.15}},
				drive:  2.5, snrDB: 0, dstRate: 48000,
			},
		},
		{
			name: "phone-d.wav", start: 21.812, dur: 15.0,
			deg: phoneDegradation{
				gain: 2.20, lowHz: 320, highHz: 3500,
				echoes: []echoTap{{0.052, 0.27}, {0.112, 0.12}},
				drive:  2.8, snrDB: 0, dstRate: 44100,
			},
		},
		{
			name: "phone-e.wav", start: 27.503, dur: 14.0,
			deg: phoneDegradation{
				gain: 0.60, lowHz: 280, highHz: 4000,
				echoes: []echoTap{{0.070, 0.24}, {0.145, 0.13}},
				drive:  2.4, snrDB: 0, dstRate: 48000,
			},
		},
	}

	paths := make([]string, len(specs))
	for i, s := range specs {
		samples := degradePhoneClip(song, masterRate, s.start, s.dur, s.deg, int64(200+i))
		p := filepath.Join(dir, s.name)
		if err := writeWAVFile(p, samples, s.deg.dstRate, time.Time{}); err != nil {
			t.Fatalf("write wav %s: %v", s.name, err)
		}
		paths[i] = p
	}

	tl := SyncFiles(paths)
	if len(tl.Unplaced) != 0 {
		t.Fatalf("expected 0 unplaced, got %+v", tl.Unplaced)
	}
	if len(tl.Placed) != len(specs) {
		t.Fatalf("expected %d placed, got %d", len(specs), len(tl.Placed))
	}

	pm := placedMap(tl)
	minTrue := specs[0].start
	for _, s := range specs {
		p, ok := pm[filepath.Join(dir, s.name)]
		if !ok {
			t.Fatalf("missing placed clip %s", s.name)
		}
		want := s.start - minTrue
		errMs := math.Abs(p.Start-want) * 1000.0
		t.Logf("%s: got=%.6fs want=%.6fs err=%.3fms conf=%.4f", s.name, p.Start, want, errMs, p.Confidence)
		if errMs > 1.0 {
			t.Errorf("%s offset error %.3fms exceeds 1ms", s.name, errMs)
		}
		if p.Confidence < 0.5 {
			t.Errorf("%s confidence %.4f unexpectedly low", s.name, p.Confidence)
		}
	}

	if len(tl.Moments) != 1 {
		t.Fatalf("expected 1 moment, got %d: %+v", len(tl.Moments), tl.Moments)
	}
	if len(tl.Moments[0].Clips) != len(specs) {
		t.Fatalf("expected %d clips in moment, got %d", len(specs), len(tl.Moments[0].Clips))
	}
	wantEnd := (specs[4].start + specs[4].dur) - minTrue
	if math.Abs(tl.Moments[0].End-wantEnd) > 0.01 {
		t.Errorf("moment end got %.4fs want %.4fs", tl.Moments[0].End, wantEnd)
	}
}

func TestSyncDifferentSongUnplaced(t *testing.T) {
	const masterRate = 48000
	songA := generateSyntheticSong(masterRate, 30.0, 301)
	songB := generateSyntheticSong(masterRate, 30.0, 999)

	deg48 := phoneDegradation{
		gain: 1.0, lowHz: 280, highHz: 3900,
		echoes: []echoTap{{0.05, 0.25}}, drive: 2.2, snrDB: 0, dstRate: 48000,
	}
	deg44 := phoneDegradation{
		gain: 1.3, lowHz: 300, highHz: 3700,
		echoes: []echoTap{{0.06, 0.25}}, drive: 2.5, snrDB: 0, dstRate: 44100,
	}

	clips := []Clip{
		{ID: "a1", SampleRate: 48000, Samples: degradePhoneClip(songA, masterRate, 1.0, 14.0, deg48, 1)},
		{ID: "a2", SampleRate: 44100, Samples: degradePhoneClip(songA, masterRate, 5.4, 14.0, deg44, 2)},
		{ID: "other", SampleRate: 48000, Samples: degradePhoneClip(songB, masterRate, 3.0, 14.0, deg48, 3)},
	}

	tl := Sync(clips)
	if len(tl.Placed) != 2 {
		t.Fatalf("expected 2 placed, got %+v", tl.Placed)
	}
	if len(tl.Unplaced) != 1 || tl.Unplaced[0].Clip != "other" {
		t.Fatalf("expected only 'other' unplaced, got %+v", tl.Unplaced)
	}
	if !strings.Contains(tl.Unplaced[0].Reason, "couldn't place") {
		t.Errorf("expected unplaced reason to say couldn't place, got %q", tl.Unplaced[0].Reason)
	}

	tlTwoDiff := Sync([]Clip{clips[0], clips[2]})
	if len(tlTwoDiff.Placed) != 0 || len(tlTwoDiff.Unplaced) != 2 {
		t.Fatalf("two clips from different songs should both be unplaced, got placed=%+v unplaced=%+v", tlTwoDiff.Placed, tlTwoDiff.Unplaced)
	}
}

func TestSyncChainABCNoACOverlap(t *testing.T) {
	const masterRate = 48000
	song := generateSyntheticSong(masterRate, 40.0, 404)

	degA := phoneDegradation{gain: 0.7, lowHz: 250, highHz: 4000, echoes: []echoTap{{0.04, 0.25}}, drive: 2.0, snrDB: 0, dstRate: 48000}
	degB := phoneDegradation{gain: 1.4, lowHz: 290, highHz: 3700, echoes: []echoTap{{0.06, 0.28}}, drive: 2.6, snrDB: 0, dstRate: 44100}
	degC := phoneDegradation{gain: 0.9, lowHz: 270, highHz: 3800, echoes: []echoTap{{0.05, 0.22}}, drive: 2.3, snrDB: 0, dstRate: 48000}

	clips := []Clip{
		{ID: "A", SampleRate: 48000, Samples: degradePhoneClip(song, masterRate, 0.0, 12.0, degA, 11)},
		{ID: "B", SampleRate: 44100, Samples: degradePhoneClip(song, masterRate, 8.25, 14.0, degB, 12)},
		{ID: "C", SampleRate: 48000, Samples: degradePhoneClip(song, masterRate, 18.625, 12.0, degC, 13)},
	}

	tl := Sync(clips)
	if len(tl.Unplaced) != 0 || len(tl.Placed) != 3 {
		t.Fatalf("expected all 3 chain clips placed, got placed=%+v unplaced=%+v", tl.Placed, tl.Unplaced)
	}

	pm := placedMap(tl)
	truth := map[string]float64{"A": 0.0, "B": 8.25, "C": 18.625}
	for id, want := range truth {
		errMs := math.Abs(pm[id].Start-want) * 1000.0
		t.Logf("chain %s: got=%.6fs want=%.6fs err=%.3fms conf=%.4f", id, pm[id].Start, want, errMs, pm[id].Confidence)
		if errMs > 1.0 {
			t.Errorf("chain clip %s error %.3fms exceeds 1ms", id, errMs)
		}
	}
	if len(tl.Moments) != 1 || len(tl.Moments[0].Clips) != 3 {
		t.Fatalf("expected 1 moment with 3 clips, got %+v", tl.Moments)
	}
}

func TestSyncBeatLoopedSongPriorAndNoPrior(t *testing.T) {
	const masterRate = 48000
	loopSong := generateBeatLoopedSong(masterRate, 32.0, 2.0, 707)

	baseTime := time.Date(2026, 6, 15, 22, 0, 0, 0, time.UTC)
	deg48 := phoneDegradation{gain: 0.9, lowHz: 260, highHz: 3900, echoes: []echoTap{{0.045, 0.25}}, drive: 2.3, snrDB: 0, dstRate: 48000}
	deg44 := phoneDegradation{gain: 1.5, lowHz: 300, highHz: 3700, echoes: []echoTap{{0.055, 0.25}}, drive: 2.6, snrDB: 0, dstRate: 44100}

	trueStarts := []float64{0.0, 4.37, 8.12}
	priors := []time.Time{
		baseTime.Add(100 * time.Millisecond),
		baseTime.Add(4200 * time.Millisecond),
		baseTime.Add(8300 * time.Millisecond),
	}

	makeClips := func(withPrior bool) []Clip {
		rates := []int{48000, 44100, 48000}
		degs := []phoneDegradation{deg48, deg44, deg48}
		ids := []string{"loop-a", "loop-b", "loop-c"}
		out := make([]Clip, 3)
		for i := 0; i < 3; i++ {
			var ts time.Time
			if withPrior {
				ts = priors[i]
			}
			out[i] = Clip{
				ID:         ids[i],
				SampleRate: rates[i],
				Samples:    degradePhoneClip(loopSong, masterRate, trueStarts[i], 14.0, degs[i], int64(500+i)),
				CreatedAt:  ts,
			}
		}
		return out
	}

	tlPrior := Sync(makeClips(true))
	if len(tlPrior.Placed) != 3 || len(tlPrior.Unplaced) != 0 {
		t.Fatalf("beat-looped song with prior: expected 3 placed, got placed=%+v unplaced=%+v", tlPrior.Placed, tlPrior.Unplaced)
	}
	pm := placedMap(tlPrior)
	for i, id := range []string{"loop-a", "loop-b", "loop-c"} {
		errMs := math.Abs(pm[id].Start-trueStarts[i]) * 1000.0
		t.Logf("beat-loop with prior %s: got=%.6fs want=%.6fs err=%.3fms conf=%.4f", id, pm[id].Start, trueStarts[i], errMs, pm[id].Confidence)
		if errMs > 1.0 {
			t.Errorf("beat-loop with prior %s error %.3fms exceeds 1ms", id, errMs)
		}
	}

	tlNoPrior := Sync(makeClips(false))
	if len(tlNoPrior.Placed) > 0 {
		pmNo := placedMap(tlNoPrior)
		anchorID := tlNoPrior.Placed[0].Clip
		var anchorTrue float64
		for i, id := range []string{"loop-a", "loop-b", "loop-c"} {
			if id == anchorID {
				anchorTrue = trueStarts[i]
			}
		}
		for i, id := range []string{"loop-a", "loop-b", "loop-c"} {
			p, ok := pmNo[id]
			if !ok {
				continue
			}
			gotRel := p.Start - pmNo[anchorID].Start
			wantRel := trueStarts[i] - anchorTrue
			if math.Abs(gotRel-wantRel) > 0.001 {
				t.Fatalf("beat-loop without prior placed %s confidently wrong: gotRel=%.6fs wantRel=%.6fs conf=%.4f", id, gotRel, wantRel, p.Confidence)
			}
		}
	} else {
		t.Logf("beat-loop without prior safely unplaced all %d clips", len(tlNoPrior.Unplaced))
		for _, u := range tlNoPrior.Unplaced {
			if !strings.Contains(u.Reason, "couldn't place") {
				t.Errorf("unexpected unplaced reason: %q", u.Reason)
			}
		}
	}
}

func TestResolveTimelineConflictsByConfidenceNotAveraged(t *testing.T) {
	ids := []string{"A", "B", "C", "D", "E"}
	durs := []float64{15, 15, 15, 15, 15}
	invalids := make([]string, len(ids))
	matches := []PairMatch{
		{A: 0, B: 1, Offset: 10.0, Confidence: 0.92, FineZ: 45},
		{A: 1, B: 2, Offset: 12.0, Confidence: 0.88, FineZ: 40},
		{A: 0, B: 2, Offset: 25.0, Confidence: 0.55, FineZ: 18},
		{A: 3, B: 4, Offset: 5.0, Confidence: 0.10, FineZ: 7},
	}

	tl := resolveTimeline(ids, durs, invalids, matches, 0.20, nil)
	if len(tl.Placed) != 3 {
		t.Fatalf("expected 3 placed, got %+v", tl.Placed)
	}
	pm := placedMap(tl)
	if pm["A"].Start != 0 || pm["B"].Start != 10.0 || pm["C"].Start != 22.0 {
		t.Fatalf("expected exact confidence-winning offsets A=0 B=10 C=22 (no averaging), got %+v", tl.Placed)
	}
	if len(tl.Unplaced) != 2 {
		t.Fatalf("expected D and E unplaced due to low confidence, got %+v", tl.Unplaced)
	}
}

func TestMomentsGroupingDisjointClusters(t *testing.T) {
	placed := []PlacedClip{
		{Clip: "a", Start: 0, Confidence: 0.9},
		{Clip: "b", Start: 5, Confidence: 0.9},
		{Clip: "c", Start: 30, Confidence: 0.9},
		{Clip: "d", Start: 36, Confidence: 0.9},
	}
	durs := map[string]float64{"a": 10, "b": 10, "c": 10, "d": 12}
	moments := buildMoments(placed, durs)
	if len(moments) != 2 {
		t.Fatalf("expected 2 moments, got %+v", moments)
	}
	if moments[0].Start != 0 || moments[0].End != 15 || len(moments[0].Clips) != 2 {
		t.Errorf("unexpected moment 0: %+v", moments[0])
	}
	if moments[1].Start != 30 || moments[1].End != 48 || len(moments[1].Clips) != 2 {
		t.Errorf("unexpected moment 1: %+v", moments[1])
	}
}

func TestWAVAndMP4CreationTimeMetadata(t *testing.T) {
	dir := t.TempDir()
	wantTS := time.Date(2026, 7, 4, 21, 30, 15, 0, time.UTC)

	wavPath := filepath.Join(dir, "stamped.wav")
	samples := make([]float32, 4800)
	for i := range samples {
		samples[i] = float32(0.5 * math.Sin(2*math.Pi*440*float64(i)/48000))
	}
	if err := writeWAVFile(wavPath, samples, 48000, wantTS); err != nil {
		t.Fatal(err)
	}
	loaded, err := LoadClip(wavPath)
	if err != nil {
		t.Fatal(err)
	}
	if !loaded.CreatedAt.Equal(wantTS) {
		t.Fatalf("WAV CreatedAt got %v want %v", loaded.CreatedAt, wantTS)
	}

	mp4Path := filepath.Join(dir, "minimal.mp4")
	epoch1904 := time.Date(1904, 1, 1, 0, 0, 0, 0, time.UTC)
	secs := uint32(wantTS.Sub(epoch1904) / time.Second)
	mvhd := make([]byte, 8+100)
	binary.BigEndian.PutUint32(mvhd[0:4], uint32(len(mvhd)))
	copy(mvhd[4:8], "mvhd")
	mvhd[8] = 0
	binary.BigEndian.PutUint32(mvhd[12:16], secs)
	moov := make([]byte, 8+len(mvhd))
	binary.BigEndian.PutUint32(moov[0:4], uint32(len(moov)))
	copy(moov[4:8], "moov")
	copy(moov[8:], mvhd)
	if err := os.WriteFile(mp4Path, moov, 0o600); err != nil {
		t.Fatal(err)
	}
	gotMP4TS, ok := parseMP4CreationTime(mp4Path)
	if !ok || !gotMP4TS.Equal(wantTS) {
		t.Fatalf("MP4 mvhd CreatedAt got (%v, %v) want %v", gotMP4TS, ok, wantTS)
	}
}

func TestSync20OneMinuteClipsUnder30s(t *testing.T) {
	const masterRate = 48000
	const numClips = 20
	const clipDur = 60.0
	song := generateSyntheticSong(masterRate, 180.0, 2026)

	clips := make([]Clip, numClips)
	trueStarts := make([]float64, numClips)
	for i := 0; i < numClips; i++ {
		start := float64(i) * 5.75
		trueStarts[i] = start
		rate := 48000
		if i%2 == 1 {
			rate = 44100
		}
		deg := phoneDegradation{
			gain:    0.5 + 0.1*float64(i%7),
			lowHz:   250 + 10*float64(i%5),
			highHz:  3600 + 150*float64(i%4),
			echoes:  []echoTap{{0.04 + 0.005*float64(i%5), 0.25}, {0.095, 0.12}},
			drive:   2.3,
			snrDB:   0,
			dstRate: rate,
		}
		clips[i] = Clip{
			ID:         string(rune('A'+i)) + "-clip",
			SampleRate: rate,
			Samples:    degradePhoneClip(song, masterRate, start, clipDur, deg, int64(1000+i)),
		}
	}

	t0 := time.Now()
	tl := Sync(clips)
	elapsed := time.Since(t0)
	t.Logf("20 x 60s clips synced in %v (placed=%d unplaced=%d)", elapsed, len(tl.Placed), len(tl.Unplaced))

	if elapsed > 30*time.Second {
		t.Errorf("20 one-minute clips took %v, exceeding 30s budget", elapsed)
	}
	if len(tl.Placed) != numClips || len(tl.Unplaced) != 0 {
		t.Fatalf("expected all %d clips placed, got placed=%d unplaced=%+v", numClips, len(tl.Placed), tl.Unplaced)
	}

	pm := placedMap(tl)
	var maxErrMs float64
	for i, c := range clips {
		errMs := math.Abs(pm[c.ID].Start-trueStarts[i]) * 1000.0
		if errMs > maxErrMs {
			maxErrMs = errMs
		}
		if errMs > 1.0 {
			t.Errorf("clip %s offset error %.3fms exceeds 1ms", c.ID, errMs)
		}
	}
	t.Logf("20 x 60s max offset error: %.3fms", maxErrMs)
}

func TestPriorNarrowsSearchAudioDecidesOffset(t *testing.T) {
	const masterRate = 48000
	song := generateSyntheticSong(masterRate, 30.0, 808)
	base := time.Date(2026, 8, 1, 20, 0, 0, 0, time.UTC)
	deg48 := phoneDegradation{gain: 1.0, lowHz: 260, highHz: 3900, echoes: []echoTap{{0.04, 0.22}}, drive: 2.2, snrDB: 0, dstRate: 48000}
	deg44 := phoneDegradation{gain: 1.3, lowHz: 290, highHz: 3700, echoes: []echoTap{{0.06, 0.25}}, drive: 2.5, snrDB: 0, dstRate: 44100}

	clips := []Clip{
		{ID: "a", SampleRate: 48000, Samples: degradePhoneClip(song, masterRate, 0.0, 14.0, deg48, 81), CreatedAt: base},
		{ID: "b", SampleRate: 44100, Samples: degradePhoneClip(song, masterRate, 5.234, 14.0, deg44, 82), CreatedAt: base.Add(9 * time.Second)},
	}
	tl := Sync(clips)
	if len(tl.Placed) != 2 {
		t.Fatalf("expected 2 placed, got placed=%+v unplaced=%+v", tl.Placed, tl.Unplaced)
	}
	pm := placedMap(tl)
	errMs := math.Abs(pm["b"].Start-5.234) * 1000.0
	if errMs > 1.0 {
		t.Fatalf("expected audio to decide exact offset 5.234s despite 3.766s prior skew; got %.6fs (err=%.3fms)", pm["b"].Start, errMs)
	}
}

func TestInvalidAndSilentClipsDoNotBreakValidClips(t *testing.T) {
	const masterRate = 48000
	song := generateSyntheticSong(masterRate, 20.0, 909)
	deg := phoneDegradation{gain: 1.0, lowHz: 260, highHz: 3900, drive: 2.0, snrDB: 6, dstRate: 48000}

	clips := []Clip{
		{ID: "good-1", SampleRate: 48000, Samples: degradePhoneClip(song, masterRate, 0.0, 10.0, deg, 91)},
		{ID: "good-2", SampleRate: 48000, Samples: degradePhoneClip(song, masterRate, 3.5, 10.0, deg, 92)},
		{ID: "silent", SampleRate: 48000, Samples: make([]float32, 48000*5)},
		{ID: "tiny", SampleRate: 48000, Samples: make([]float32, 100)},
		{ID: "missing", Path: "/nonexistent/crowdcut-missing.wav"},
	}

	tl := Sync(clips)
	if len(tl.Placed) != 2 || len(tl.Unplaced) != 3 {
		t.Fatalf("expected 2 placed and 3 unplaced, got placed=%+v unplaced=%+v", tl.Placed, tl.Unplaced)
	}
	for _, u := range tl.Unplaced {
		if !strings.Contains(u.Reason, "couldn't place") {
			t.Errorf("unplaced %s reason %q missing couldn't place", u.Clip, u.Reason)
		}
	}
}

func TestWAVBextAndFloat32StereoDecode(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "float32-stereo-bext.wav")

	const rate = 44100
	const frames = 2205
	bext := make([]byte, 348)
	copy(bext[320:330], "2026-09-10")
	copy(bext[330:338], "19:45:30")

	pcm := make([]byte, frames*2*4)
	for i := 0; i < frames; i++ {
		v := float32(0.5 * math.Sin(2*math.Pi*440*float64(i)/rate))
		binary.LittleEndian.PutUint32(pcm[8*i:8*i+4], math.Float32bits(v))
		binary.LittleEndian.PutUint32(pcm[8*i+4:8*i+8], math.Float32bits(v))
	}

	riffSize := 4 + (8 + 16) + (8 + len(bext)) + (8 + len(pcm))
	var buf []byte
	buf = append(buf, "RIFF"...)
	buf = binary.LittleEndian.AppendUint32(buf, uint32(riffSize))
	buf = append(buf, "WAVE"...)
	buf = append(buf, "fmt "...)
	buf = binary.LittleEndian.AppendUint32(buf, 16)
	buf = binary.LittleEndian.AppendUint16(buf, 3)
	buf = binary.LittleEndian.AppendUint16(buf, 2)
	buf = binary.LittleEndian.AppendUint32(buf, rate)
	buf = binary.LittleEndian.AppendUint32(buf, rate*8)
	buf = binary.LittleEndian.AppendUint16(buf, 8)
	buf = binary.LittleEndian.AppendUint16(buf, 32)
	buf = append(buf, "bext"...)
	buf = binary.LittleEndian.AppendUint32(buf, uint32(len(bext)))
	buf = append(buf, bext...)
	buf = append(buf, "data"...)
	buf = binary.LittleEndian.AppendUint32(buf, uint32(len(pcm)))
	buf = append(buf, pcm...)

	if err := os.WriteFile(path, buf, 0o600); err != nil {
		t.Fatal(err)
	}

	c, err := LoadClip(path)
	if err != nil {
		t.Fatal(err)
	}
	if c.SampleRate != rate || len(c.Samples) != frames {
		t.Fatalf("unexpected decoded clip: rate=%d frames=%d", c.SampleRate, len(c.Samples))
	}
	wantTS := time.Date(2026, 9, 10, 19, 45, 30, 0, time.UTC)
	if !c.CreatedAt.Equal(wantTS) {
		t.Fatalf("bext CreatedAt got %v want %v", c.CreatedAt, wantTS)
	}
}
