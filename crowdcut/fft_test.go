package crowdcut

import (
	"math"
	"math/rand"
	"testing"
)

func TestRealFFTRoundTripAndDFT(t *testing.T) {
	rng := rand.New(rand.NewSource(42))
	for _, size := range []int{8, 16, 64, 256, 1024} {
		in := make([]float32, size)
		for i := range in {
			in[i] = float32(rng.Float64()*2 - 1)
		}

		plan := getRealFFTPlan(size)
		spec := make([]complex64, size/2+1)
		work := make([]complex64, size/2)
		out := make([]float32, size)

		plan.forward(in, spec, work)

		if size <= 64 {
			for k := 0; k <= size/2; k++ {
				var re, im float64
				for n := 0; n < size; n++ {
					ang := -2 * math.Pi * float64(k*n) / float64(size)
					re += float64(in[n]) * math.Cos(ang)
					im += float64(in[n]) * math.Sin(ang)
				}
				if math.Abs(float64(real(spec[k]))-re) > 1e-3 || math.Abs(float64(imag(spec[k]))-im) > 1e-3 {
					t.Fatalf("size=%d bin=%d got %v want (%v,%v)", size, k, spec[k], re, im)
				}
			}
		}

		plan.inverse(spec, out, work)
		for i := range in {
			if math.Abs(float64(out[i]-in[i])) > 1e-4 {
				t.Fatalf("size=%d idx=%d roundtrip got %v want %v", size, i, out[i], in[i])
			}
		}
	}
}

func TestCrossCorrelationSignConvention(t *testing.T) {
	const size = 64
	plan := getRealFFTPlan(size)
	xi := make([]float32, size)
	xj := make([]float32, size)
	xi[10] = 1.0
	xj[6] = 1.0

	specI := make([]complex64, size/2+1)
	specJ := make([]complex64, size/2+1)
	cross := make([]complex64, size/2+1)
	work := make([]complex64, size/2)
	corr := make([]float32, size)

	plan.forward(xi, specI, work)
	plan.forward(xj, specJ, work)
	for k := range cross {
		cross[k] = specI[k] * conj64(specJ[k])
	}
	plan.inverse(cross, corr, work)

	bestIdx := 0
	for i := 1; i < size; i++ {
		if corr[i] > corr[bestIdx] {
			bestIdx = i
		}
	}
	if bestIdx != 4 {
		t.Fatalf("expected positive lag 4 (start[j]-start[i]=10-6), got %d", bestIdx)
	}

	for k := range cross {
		cross[k] = specJ[k] * conj64(specI[k])
	}
	plan.inverse(cross, corr, work)
	bestIdx = 0
	for i := 1; i < size; i++ {
		if corr[i] > corr[bestIdx] {
			bestIdx = i
		}
	}
	signedLag := bestIdx
	if signedLag >= size/2 {
		signedLag -= size
	}
	if signedLag != -4 {
		t.Fatalf("expected negative lag -4, got %d", signedLag)
	}
}

func TestResampleZeroPhasePreservesTiming(t *testing.T) {
	const srcRate = 48000
	const dstRate = 44100
	const dur = 1.0
	const tPeak = 0.4123

	src := make([]float32, srcRate)
	for i := range src {
		dt := float64(i)/srcRate - tPeak
		src[i] = float32(math.Exp(-dt*dt/(2*0.002*0.002)) * math.Cos(2*math.Pi*1000*dt))
	}

	dst := resample(src, srcRate, dstRate)
	bestIdx := 0
	for i := 1; i < len(dst); i++ {
		if dst[i] > dst[bestIdx] {
			bestIdx = i
		}
	}
	gotT := float64(bestIdx) / dstRate
	if math.Abs(gotT-tPeak) > 0.0001 {
		t.Fatalf("resampled peak timing drifted: got %.6fs want %.6fs", gotT, tPeak)
	}
}
