package crowdcut

import (
	"math"
	"sync"
)

type realFFTPlan struct {
	size      int
	half      int
	bitrev    []int
	stageTw   [][]complex64
	stageTwI  [][]complex64
	unpackTw  []complex64
	unpackTwI []complex64
}

var planCache sync.Map

func getRealFFTPlan(size int) *realFFTPlan {
	if p, ok := planCache.Load(size); ok {
		return p.(*realFFTPlan)
	}
	p := buildRealFFTPlan(size)
	actual, _ := planCache.LoadOrStore(size, p)
	return actual.(*realFFTPlan)
}

func nextPow2(n int) int {
	if n <= 2 {
		return 2
	}
	p := 1
	for p < n {
		p <<= 1
	}
	return p
}

func buildRealFFTPlan(size int) *realFFTPlan {
	half := size >> 1
	bits := 0
	for (1 << bits) < half {
		bits++
	}
	bitrev := make([]int, half)
	for i := 0; i < half; i++ {
		r := 0
		v := i
		for b := 0; b < bits; b++ {
			r = (r << 1) | (v & 1)
			v >>= 1
		}
		bitrev[i] = r
	}

	var stageTw [][]complex64
	var stageTwI [][]complex64
	for step := 2; step <= half; step <<= 1 {
		h := step >> 1
		tw := make([]complex64, h)
		twI := make([]complex64, h)
		ang := -2.0 * math.Pi / float64(step)
		for j := 0; j < h; j++ {
			s, c := math.Sincos(ang * float64(j))
			tw[j] = complex(float32(c), float32(s))
			twI[j] = complex(float32(c), float32(-s))
		}
		stageTw = append(stageTw, tw)
		stageTwI = append(stageTwI, twI)
	}

	quarter := half >> 1
	unpackTw := make([]complex64, quarter+1)
	unpackTwI := make([]complex64, quarter+1)
	ang := -2.0 * math.Pi / float64(size)
	for k := 0; k <= quarter; k++ {
		s, c := math.Sincos(ang * float64(k))
		unpackTw[k] = complex(float32(c), float32(s))
		unpackTwI[k] = complex(float32(c), float32(-s))
	}

	return &realFFTPlan{
		size:      size,
		half:      half,
		bitrev:    bitrev,
		stageTw:   stageTw,
		stageTwI:  stageTwI,
		unpackTw:  unpackTw,
		unpackTwI: unpackTwI,
	}
}

func (p *realFFTPlan) fftComplex(buf []complex64, inverse bool) {
	n := p.half
	br := p.bitrev
	for i := 0; i < n; i++ {
		j := br[i]
		if i < j {
			buf[i], buf[j] = buf[j], buf[i]
		}
	}

	if n >= 2 {
		for i := 0; i < n; i += 2 {
			u := buf[i]
			v := buf[i+1]
			buf[i] = u + v
			buf[i+1] = u - v
		}
	}

	if n >= 4 {
		if !inverse {
			for i := 0; i < n; i += 4 {
				u0 := buf[i]
				v0 := buf[i+2]
				buf[i] = u0 + v0
				buf[i+2] = u0 - v0

				u1 := buf[i+1]
				v1 := buf[i+3]
				t := complex(imag(v1), -real(v1))
				buf[i+1] = u1 + t
				buf[i+3] = u1 - t
			}
		} else {
			for i := 0; i < n; i += 4 {
				u0 := buf[i]
				v0 := buf[i+2]
				buf[i] = u0 + v0
				buf[i+2] = u0 - v0

				u1 := buf[i+1]
				v1 := buf[i+3]
				t := complex(-imag(v1), real(v1))
				buf[i+1] = u1 + t
				buf[i+3] = u1 - t
			}
		}
	}

	stages := p.stageTw
	if inverse {
		stages = p.stageTwI
	}
	stageIdx := 2
	for step := 8; step <= n; step <<= 1 {
		h := step >> 1
		tw := stages[stageIdx]
		stageIdx++
		for i := 0; i < n; i += step {
			for j := 0; j < h; j++ {
				u := buf[i+j]
				v := buf[i+j+h] * tw[j]
				buf[i+j] = u + v
				buf[i+j+h] = u - v
			}
		}
	}

	if inverse {
		invN := float32(1.0 / float64(n))
		for i := 0; i < n; i++ {
			buf[i] = complex(real(buf[i])*invN, imag(buf[i])*invN)
		}
	}
}

func (p *realFFTPlan) forward(in []float32, out []complex64, work []complex64) {
	half := p.half
	n := len(in)
	limit := n >> 1
	if limit > half {
		limit = half
	}
	for k := 0; k < limit; k++ {
		work[k] = complex(in[2*k], in[2*k+1])
	}
	if (n&1) == 1 && limit < half {
		work[limit] = complex(in[2*limit], 0)
		limit++
	}
	for k := limit; k < half; k++ {
		work[k] = 0
	}

	p.fftComplex(work, false)

	z0 := work[0]
	out[0] = complex(real(z0)+imag(z0), 0)
	out[half] = complex(real(z0)-imag(z0), 0)

	quarter := half >> 1
	tw := p.unpackTw
	for k := 1; k <= quarter; k++ {
		a := work[k]
		b := conj64(work[half-k])
		even := complex(0.5*(real(a)+real(b)), 0.5*(imag(a)+imag(b)))
		diff := a - b
		odd := complex(0.5*imag(diff), -0.5*real(diff))
		prod := tw[k] * odd
		out[k] = even + prod
		out[half-k] = conj64(even - prod)
	}
}

func (p *realFFTPlan) inverse(spec []complex64, out []float32, work []complex64) {
	half := p.half
	x0 := real(spec[0])
	xh := real(spec[half])
	work[0] = complex(0.5*(x0+xh), 0.5*(x0-xh))

	quarter := half >> 1
	twI := p.unpackTwI
	for k := 1; k <= quarter; k++ {
		a := spec[k]
		b := conj64(spec[half-k])
		even := complex(0.5*(real(a)+real(b)), 0.5*(imag(a)+imag(b)))
		odd := complex(0.5*(real(a)-real(b)), 0.5*(imag(a)-imag(b))) * twI[k]
		iOdd := complex(-imag(odd), real(odd))
		work[k] = even + iOdd
		work[half-k] = conj64(even - iOdd)
	}

	p.fftComplex(work, true)

	for k := 0; k < half; k++ {
		out[2*k] = real(work[k])
		out[2*k+1] = imag(work[k])
	}
}

func conj64(c complex64) complex64 {
	return complex(real(c), -imag(c))
}
