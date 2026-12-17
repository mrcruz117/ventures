package crowdcut

import "math"

func resample(samples []float32, srcRate, dstRate int) []float32 {
	if srcRate <= 0 || dstRate <= 0 || len(samples) == 0 {
		return nil
	}
	if srcRate == dstRate {
		out := make([]float32, len(samples))
		copy(out, samples)
		return out
	}

	ratio := float64(dstRate) / float64(srcRate)
	outLen := int(math.Round(float64(len(samples)) * ratio))
	if outLen <= 0 {
		return nil
	}
	out := make([]float32, outLen)

	cutoff := 0.92
	if ratio < 1.0 {
		cutoff = 0.92 * ratio
	}

	const baseLobes = 6
	halfWidth := float64(baseLobes)
	if ratio < 1.0 {
		halfWidth = float64(baseLobes) / ratio
		if halfWidth > 96 {
			halfWidth = 96
		}
	}

	if srcRate%dstRate == 0 {
		factor := srcRate / dstRate
		radius := int(math.Ceil(halfWidth))
		kernel := make([]float64, 2*radius+1)
		var sum float64
		for i := -radius; i <= radius; i++ {
			x := float64(i)
			w := 0.5 * (1.0 + math.Cos(math.Pi*x/halfWidth))
			if math.Abs(x) >= halfWidth {
				w = 0
			}
			v := sinc(cutoff*x) * cutoff * w
			kernel[i+radius] = v
			sum += v
		}
		invSum := 1.0 / sum
		for i := range kernel {
			kernel[i] *= invSum
		}
		n := len(samples)
		for o := 0; o < outLen; o++ {
			center := o * factor
			start := center - radius
			end := center + radius
			if start < 0 {
				start = 0
			}
			if end >= n {
				end = n - 1
			}
			var acc float64
			for idx := start; idx <= end; idx++ {
				acc += float64(samples[idx]) * kernel[idx-center+radius]
			}
			out[o] = float32(acc)
		}
		return out
	}

	n := len(samples)
	invRatio := float64(srcRate) / float64(dstRate)
	invHalfWidth := math.Pi / halfWidth
	const tableSteps = 256
	const numTableSamples = 96*tableSteps + 2
	maxIdx := int(math.Ceil(halfWidth))
	tableLen := (maxIdx+1)*tableSteps + 2
	if tableLen > numTableSamples {
		tableLen = numTableSamples
	}
	table := make([]float64, tableLen)
	for i := 0; i < tableLen; i++ {
		x := float64(i) / float64(tableSteps)
		if x >= halfWidth {
			table[i] = 0
			continue
		}
		w := 0.5 * (1.0 + math.Cos(x*invHalfWidth))
		table[i] = sinc(cutoff*x) * cutoff * w
	}

	for o := 0; o < outLen; o++ {
		center := float64(o) * invRatio
		start := int(math.Ceil(center - halfWidth))
		end := int(math.Floor(center + halfWidth))
		if start < 0 {
			start = 0
		}
		if end >= n {
			end = n - 1
		}
		var acc float64
		var wsum float64
		for idx := start; idx <= end; idx++ {
			d := math.Abs(center - float64(idx))
			pos := d * tableSteps
			ti := int(pos)
			if ti+1 >= tableLen {
				continue
			}
			frac := pos - float64(ti)
			k := table[ti]*(1.0-frac) + table[ti+1]*frac
			acc += float64(samples[idx]) * k
			wsum += k
		}
		if wsum > 0 {
			out[o] = float32(acc / wsum)
		}
	}
	return out
}

func resampleSlice(samples []float32, srcRate int, startSec float64, outLen int, dstRate int) []float32 {
	if srcRate <= 0 || dstRate <= 0 || len(samples) == 0 || outLen <= 0 {
		return nil
	}
	out := make([]float32, outLen)
	if srcRate == dstRate {
		base := startSec * float64(srcRate)
		ibase := int(math.Round(base))
		if math.Abs(base-float64(ibase)) < 1e-4 {
			srcStart := ibase
			dstStart := 0
			if srcStart < 0 {
				dstStart = -srcStart
				srcStart = 0
			}
			if dstStart < outLen && srcStart < len(samples) {
				copy(out[dstStart:], samples[srcStart:])
			}
			return out
		}
	}
	ratio := float64(dstRate) / float64(srcRate)
	cutoff := 0.92
	if ratio < 1.0 {
		cutoff = 0.92 * ratio
	}
	const baseLobes = 8
	halfWidth := float64(baseLobes)
	if ratio < 1.0 {
		halfWidth = float64(baseLobes) / ratio
		if halfWidth > 96 {
			halfWidth = 96
		}
	}
	invHalfWidth := math.Pi / halfWidth
	const tableSteps = 256
	maxIdx := int(math.Ceil(halfWidth))
	tableLen := (maxIdx+1)*tableSteps + 2
	table := make([]float64, tableLen)
	for i := 0; i < tableLen; i++ {
		x := float64(i) / float64(tableSteps)
		if x >= halfWidth {
			table[i] = 0
			continue
		}
		w := 0.5 * (1.0 + math.Cos(x*invHalfWidth))
		table[i] = sinc(cutoff*x) * cutoff * w
	}

	n := len(samples)
	invDst := float64(srcRate) / float64(dstRate)
	base := startSec * float64(srcRate)
	for o := 0; o < outLen; o++ {
		center := base + float64(o)*invDst
		if center < 0 || center > float64(n-1) {
			continue
		}
		if srcRate == dstRate {
			ic := int(math.Round(center))
			if math.Abs(center-float64(ic)) < 1e-6 && ic >= 0 && ic < n {
				out[o] = samples[ic]
				continue
			}
		}
		start := int(math.Ceil(center - halfWidth))
		end := int(math.Floor(center + halfWidth))
		if start < 0 {
			start = 0
		}
		if end >= n {
			end = n - 1
		}
		var acc float64
		var wsum float64
		for idx := start; idx <= end; idx++ {
			d := math.Abs(center - float64(idx))
			pos := d * tableSteps
			ti := int(pos)
			if ti+1 >= tableLen {
				continue
			}
			frac := pos - float64(ti)
			k := table[ti]*(1.0-frac) + table[ti+1]*frac
			acc += float64(samples[idx]) * k
			wsum += k
		}
		if wsum > 0 {
			out[o] = float32(acc / wsum)
		}
	}
	return out
}

func sinc(x float64) float64 {
	if math.Abs(x) < 1e-9 {
		return 1.0
	}
	px := math.Pi * x
	return math.Sin(px) / px
}
