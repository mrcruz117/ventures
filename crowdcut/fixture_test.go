package crowdcut

import (
	"encoding/binary"
	"math"
	"math/rand"
	"os"
	"time"
)

type phoneDegradation struct {
	gain    float64
	lowHz   float64
	highHz  float64
	echoes  []echoTap
	drive   float64
	snrDB   float64
	dstRate int
}

type echoTap struct {
	delaySec float64
	gain     float64
}

func generateSyntheticSong(sampleRate int, durationSec float64, seed int64) []float32 {
	rng := rand.New(rand.NewSource(seed))
	n := int(math.Round(durationSec * float64(sampleRate)))
	out := make([]float32, n)

	scale := []float64{130.81, 146.83, 164.81, 174.61, 196.00, 220.00, 246.94, 261.63}
	bpm := 112.0 + float64(rng.Intn(24))
	beatSec := 60.0 / bpm
	barSec := 4.0 * beatSec
	numBars := int(math.Ceil(durationSec/barSec)) + 1

	barRoots := make([]float64, numBars)
	barMelodies := make([][8]float64, numBars)
	barHitMask := make([][16]uint8, numBars)
	barTimbre := make([]float64, numBars)
	for b := 0; b < numBars; b++ {
		barRoots[b] = scale[rng.Intn(len(scale))]
		barTimbre[b] = 1.5 + rng.Float64()*3.0
		for step := 0; step < 8; step++ {
			mult := 2.0
			if rng.Float64() < 0.35 {
				mult = 4.0
			}
			barMelodies[b][step] = scale[rng.Intn(len(scale))] * mult
		}
		for s := 0; s < 16; s++ {
			var mask uint8
			if s == 0 || s == 8 || (s == 10 && rng.Float64() < 0.5) || (s == 14 && rng.Float64() < 0.4) {
				mask |= 1
			}
			if s == 4 || s == 12 || (s == 15 && rng.Float64() < 0.35) {
				mask |= 2
			}
			if s%2 == 0 || rng.Float64() < 0.45 {
				mask |= 4
			}
			barHitMask[b][s] = mask
		}
	}

	stepSec := barSec / 16.0
	melStepSec := barSec / 8.0
	invRate := 1.0 / float64(sampleRate)

	var lpState float64
	for i := 0; i < n; i++ {
		t := float64(i) * invRate
		bar := int(t / barSec)
		if bar >= numBars {
			bar = numBars - 1
		}
		barT := t - float64(bar)*barSec
		root := barRoots[bar]

		step16 := int(barT / stepSec)
		if step16 > 15 {
			step16 = 15
		}
		tStep := barT - float64(step16)*stepSec

		step8 := int(barT / melStepSec)
		if step8 > 7 {
			step8 = 7
		}
		tMel := barT - float64(step8)*melStepSec
		melFreq := barMelodies[bar][step8]

		var s float64

		bassEnv := math.Exp(-tMel * 3.2)
		s += 0.24 * bassEnv * (math.Sin(2*math.Pi*root*t) + 0.45*math.Sin(4*math.Pi*root*t))

		chordEnv := 0.5 + 0.5*math.Exp(-barT*0.8)
		s += 0.14 * chordEnv * (math.Sin(2*math.Pi*root*2.0*t) +
			0.8*math.Sin(2*math.Pi*root*2.5*t+0.3) +
			0.7*math.Sin(2*math.Pi*root*3.0*t+0.7))

		melEnv := math.Exp(-tMel * 5.5)
		mod := barTimbre[bar] * math.Sin(2*math.Pi*melFreq*2.0*t)
		s += 0.22 * melEnv * math.Sin(2*math.Pi*melFreq*t+0.8*mod)

		hits := barHitMask[bar][step16]
		if hits&1 != 0 && tStep < 0.14 {
			kEnv := math.Exp(-tStep * 28.0)
			kPhase := 2 * math.Pi * (55.0*tStep + 140.0*(1.0-math.Exp(-tStep*35.0))/35.0)
			s += 0.45 * kEnv * math.Sin(kPhase)
		}

		white := rng.Float64()*2 - 1
		lpState = 0.72*lpState + 0.28*white
		if hits&2 != 0 && tStep < 0.12 {
			snEnv := math.Exp(-tStep * 32.0)
			s += 0.35 * snEnv * (0.6*white + 0.4*math.Sin(2*math.Pi*195*tStep))
		}
		if hits&4 != 0 && tStep < 0.045 {
			hhEnv := math.Exp(-tStep * 90.0)
			hp := white - lpState
			s += 0.22 * hhEnv * hp
		}

		out[i] = float32(math.Tanh(s))
	}
	return out
}

func generateBeatLoopedSong(sampleRate int, durationSec, loopSec float64, seed int64) []float32 {
	loopSamples := generateSyntheticSong(sampleRate, loopSec, seed)
	total := int(math.Round(durationSec * float64(sampleRate)))
	out := make([]float32, total)
	loopLen := len(loopSamples)
	for i := 0; i < total; i++ {
		out[i] = loopSamples[i%loopLen]
	}
	return out
}

func degradePhoneClip(master []float32, masterRate int, startSec, durSec float64, cfg phoneDegradation, seed int64) []float32 {
	outLen := int(math.Round(durSec * float64(cfg.dstRate)))
	sig := resampleSlice(master, masterRate, startSec, outLen, cfg.dstRate)

	for i := range sig {
		sig[i] = float32(float64(sig[i]) * cfg.gain)
	}

	if cfg.lowHz > 0 {
		applyBiquadHighPass(sig, float64(cfg.dstRate), cfg.lowHz, 0.7071)
	}
	if cfg.highHz > 0 {
		applyBiquadLowPass(sig, float64(cfg.dstRate), cfg.highHz, 0.7071)
	}

	if len(cfg.echoes) > 0 {
		dry := make([]float32, len(sig))
		copy(dry, sig)
		for _, tap := range cfg.echoes {
			d := int(math.Round(tap.delaySec * float64(cfg.dstRate)))
			if d <= 0 || d >= len(sig) {
				continue
			}
			g := float32(tap.gain)
			for i := d; i < len(sig); i++ {
				sig[i] += g * dry[i-d]
			}
		}
	}

	if cfg.drive > 0 {
		norm := 1.0 / math.Tanh(cfg.drive)
		for i := range sig {
			sig[i] = float32(math.Tanh(cfg.drive*float64(sig[i])) * norm)
		}
	}

	if !math.IsInf(cfg.snrDB, 1) {
		rng := rand.New(rand.NewSource(seed))
		noise := generateCrowdNoise(len(sig), cfg.dstRate, rng)
		sigRMS := clipRMS(sig)
		noiseRMS := clipRMS(noise)
		if sigRMS > 0 && noiseRMS > 0 {
			targetNoiseRMS := sigRMS * math.Pow(10.0, -cfg.snrDB/20.0)
			scale := float32(targetNoiseRMS / noiseRMS)
			for i := range sig {
				sig[i] += noise[i] * scale
			}
		}
	}

	return sig
}

func generateCrowdNoise(n, sampleRate int, rng *rand.Rand) []float32 {
	out := make([]float32, n)
	var b0, b1, b2 float64
	invRate := 1.0 / float64(sampleRate)
	for i := 0; i < n; i++ {
		w := rng.Float64()*2 - 1
		b0 = 0.997*b0 + w*0.029
		b1 = 0.985*b1 + w*0.032
		b2 = 0.950*b2 + w*0.048
		pink := b0 + b1 + b2 + w*0.18
		t := float64(i) * invRate
		env := 0.75 + 0.25*math.Sin(2*math.Pi*0.7*t+1.1)*math.Sin(2*math.Pi*2.3*t)
		out[i] = float32(pink * env)
	}
	return out
}

func applyBiquadHighPass(samples []float32, fs, freq, q float64) {
	w0 := 2 * math.Pi * freq / fs
	cosW := math.Cos(w0)
	alpha := math.Sin(w0) / (2 * q)
	b0 := (1 + cosW) / 2
	b1 := -(1 + cosW)
	b2 := (1 + cosW) / 2
	a0 := 1 + alpha
	a1 := -2 * cosW
	a2 := 1 - alpha
	applyBiquad(samples, b0/a0, b1/a0, b2/a0, a1/a0, a2/a0)
}

func applyBiquadLowPass(samples []float32, fs, freq, q float64) {
	w0 := 2 * math.Pi * freq / fs
	cosW := math.Cos(w0)
	alpha := math.Sin(w0) / (2 * q)
	b0 := (1 - cosW) / 2
	b1 := 1 - cosW
	b2 := (1 - cosW) / 2
	a0 := 1 + alpha
	a1 := -2 * cosW
	a2 := 1 - alpha
	applyBiquad(samples, b0/a0, b1/a0, b2/a0, a1/a0, a2/a0)
}

func applyBiquad(samples []float32, b0, b1, b2, a1, a2 float64) {
	var x1, x2, y1, y2 float64
	for i, s := range samples {
		x0 := float64(s)
		y0 := b0*x0 + b1*x1 + b2*x2 - a1*y1 - a2*y2
		x2, x1 = x1, x0
		y2, y1 = y1, y0
		samples[i] = float32(y0)
	}
}

func writeWAVFile(path string, samples []float32, sampleRate int, createdAt time.Time) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()

	dataBytes := len(samples) * 2
	var listChunk []byte
	if !createdAt.IsZero() {
		ts := []byte(createdAt.UTC().Format(time.RFC3339Nano) + "\x00")
		padded := len(ts)
		if padded%2 == 1 {
			ts = append(ts, 0)
		}
		infoPayload := make([]byte, 4+8+len(ts))
		copy(infoPayload[0:4], "INFO")
		copy(infoPayload[4:8], "ICRD")
		binary.LittleEndian.PutUint32(infoPayload[8:12], uint32(padded))
		copy(infoPayload[12:], ts)
		listChunk = make([]byte, 8+len(infoPayload))
		copy(listChunk[0:4], "LIST")
		binary.LittleEndian.PutUint32(listChunk[4:8], uint32(len(infoPayload)))
		copy(listChunk[8:], infoPayload)
	}

	riffSize := 4 + (8 + 16) + len(listChunk) + (8 + dataBytes)
	hdr := make([]byte, 44)
	copy(hdr[0:4], "RIFF")
	binary.LittleEndian.PutUint32(hdr[4:8], uint32(riffSize))
	copy(hdr[8:12], "WAVE")
	copy(hdr[12:16], "fmt ")
	binary.LittleEndian.PutUint32(hdr[16:20], 16)
	binary.LittleEndian.PutUint16(hdr[20:22], 1)
	binary.LittleEndian.PutUint16(hdr[22:24], 1)
	binary.LittleEndian.PutUint32(hdr[24:28], uint32(sampleRate))
	binary.LittleEndian.PutUint32(hdr[28:32], uint32(sampleRate*2))
	binary.LittleEndian.PutUint16(hdr[32:34], 2)
	binary.LittleEndian.PutUint16(hdr[34:36], 16)

	if _, err := f.Write(hdr[0:36]); err != nil {
		return err
	}
	if len(listChunk) > 0 {
		if _, err := f.Write(listChunk); err != nil {
			return err
		}
	}
	var dataHdr [8]byte
	copy(dataHdr[0:4], "data")
	binary.LittleEndian.PutUint32(dataHdr[4:8], uint32(dataBytes))
	if _, err := f.Write(dataHdr[:]); err != nil {
		return err
	}

	pcm := make([]byte, dataBytes)
	var peak float64
	for _, s := range samples {
		if a := math.Abs(float64(s)); a > peak {
			peak = a
		}
	}
	scale := 32767.0
	if peak > 1.0 {
		scale = 32767.0 / peak
	}
	for i, s := range samples {
		v := int(math.Round(float64(s) * scale))
		if v > 32767 {
			v = 32767
		} else if v < -32768 {
			v = -32768
		}
		binary.LittleEndian.PutUint16(pcm[2*i:2*i+2], uint16(int16(v)))
	}
	_, err = f.Write(pcm)
	return err
}
