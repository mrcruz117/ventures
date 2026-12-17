package crowdcut

import (
	"math"
	"sort"
)

const (
	coarseRate         = 8000
	coarseBandLowHz    = 120.0
	coarseBandHighHz   = 3800.0
	fineBandLowHz      = 120.0
	fineBandHighHz     = 8000.0
	phatRegFactor      = 0.05
	minOverlapFloorSec = 0.25
	minOverlapTarget   = 0.50
	minCoarsePeakZ     = 5.5
	minCompetitorZ     = 6.5
	minFineZ           = 8.5
	ambiguityFineRatio = 0.72
	peakSuppressionSec = 0.15
	maxRefineShiftSec  = 0.05
	maxFineSegSec      = 2.65
	priorDisambigRatio = 0.45
	maxPriorDisambig   = 2.0
)

type preparedClip struct {
	index      int
	clip       Clip
	duration   float64
	coarse     []float32
	coarseSpec []complex64
	valid      bool
	failReason string
}

type coarseCandidate struct {
	lagIdx  int
	lagSec  float64
	rawVal  float64
	zRaw    float64
	ovSec   float64
	normVal float64
}

type fineResult struct {
	lagSec    float64
	fineZ     float64
	coherence float64
	valid     bool
}

type pairScratch struct {
	cross []complex64
	work  []complex64
	corr  []float32
}

func newPairScratch(fftSize int) *pairScratch {
	return &pairScratch{
		cross: make([]complex64, fftSize/2+1),
		work:  make([]complex64, fftSize/2),
		corr:  make([]float32, fftSize),
	}
}

func clipRMS(samples []float32) float64 {
	if len(samples) == 0 {
		return 0
	}
	var sum float64
	for _, s := range samples {
		v := float64(s)
		sum += v * v
	}
	return math.Sqrt(sum / float64(len(samples)))
}

func removeDC(samples []float32) {
	if len(samples) == 0 {
		return
	}
	var sum float64
	for _, s := range samples {
		sum += float64(s)
	}
	mean := float32(sum / float64(len(samples)))
	for i := range samples {
		samples[i] -= mean
	}
}

func minOverlapDuration(durA, durB float64) float64 {
	shorter := math.Min(durA, durB)
	ov := math.Min(minOverlapTarget, 0.4*shorter)
	if ov < minOverlapFloorSec {
		return minOverlapFloorSec
	}
	return ov
}

func overlapDuration(durA, durB, lagSec float64) float64 {
	start := math.Max(0, lagSec)
	end := math.Min(durA, lagSec+durB)
	if end <= start {
		return 0
	}
	return end - start
}

func computeCrossPHAT(specA, specB, cross []complex64, fftSize int, fs float64, fLow, fHigh float64) int {
	half := fftSize / 2
	kLow := int(math.Ceil(fLow * float64(fftSize) / fs))
	kHigh := int(math.Floor(fHigh * float64(fftSize) / fs))
	if kLow < 1 {
		kLow = 1
	}
	if kHigh > half-1 {
		kHigh = half - 1
	}
	if kHigh <= kLow {
		for k := range cross {
			cross[k] = 0
		}
		return 0
	}

	for k := 0; k < kLow; k++ {
		cross[k] = 0
	}
	for k := kHigh + 1; k <= half; k++ {
		cross[k] = 0
	}

	var magSum float64
	for k := kLow; k <= kHigh; k++ {
		s := specA[k] * conj64(specB[k])
		cross[k] = s
		re := float64(real(s))
		im := float64(imag(s))
		magSum += math.Hypot(re, im)
	}
	count := kHigh - kLow + 1
	meanMag := magSum / float64(count)
	if meanMag <= 0 {
		for k := kLow; k <= kHigh; k++ {
			cross[k] = 0
		}
		return 0
	}
	eps := phatRegFactor * meanMag

	taperBins := count / 20
	if taperBins > 64 {
		taperBins = 64
	}

	for k := kLow; k <= kHigh; k++ {
		s := cross[k]
		re := float64(real(s))
		im := float64(imag(s))
		w := 1.0 / (math.Hypot(re, im) + eps)
		if taperBins > 0 {
			if d := k - kLow; d < taperBins {
				w *= 0.5 * (1.0 - math.Cos(math.Pi*float64(d+1)/float64(taperBins+1)))
			} else if d := kHigh - k; d < taperBins {
				w *= 0.5 * (1.0 - math.Cos(math.Pi*float64(d+1)/float64(taperBins+1)))
			}
		}
		cross[k] = complex(float32(re*w), float32(im*w))
	}
	return count
}

func robustNoiseStats(corr []float32, fftSize int, minLag, maxLag int, excludeCenter, excludeRadius int) (float64, float64) {
	span := maxLag - minLag + 1
	if span <= 0 {
		return 0, 0
	}
	const maxSamples = 4096
	step := span / maxSamples
	if step < 1 {
		step = 1
	}
	vals := make([]float64, 0, min(span, maxSamples+16))
	for lag := minLag; lag <= maxLag; lag += step {
		if excludeRadius > 0 && absInt(lag-excludeCenter) <= excludeRadius {
			continue
		}
		idx := lag
		if idx < 0 {
			idx += fftSize
		}
		vals = append(vals, float64(corr[idx]))
	}
	if len(vals) < 16 {
		return 0, 0
	}
	sort.Float64s(vals)
	med := vals[len(vals)/2]
	devs := make([]float64, len(vals))
	for i, v := range vals {
		devs[i] = math.Abs(v - med)
	}
	sort.Float64s(devs)
	mad := devs[len(devs)/2]
	sigma := 1.4826 * mad
	if sigma <= 1e-12 {
		var sumSq float64
		for _, v := range vals {
			d := v - med
			sumSq += d * d
		}
		sigma = math.Sqrt(sumSq / float64(len(vals)))
	}
	return med, sigma
}

func matchPreparedPair(a, b *preparedClip, plan *realFFTPlan, scratch *pairScratch, opts Options) (PairMatch, bool) {
	if !a.valid || !b.valid {
		return PairMatch{}, false
	}
	minOv := minOverlapDuration(a.duration, b.duration)
	if a.duration < minOv || b.duration < minOv {
		return PairMatch{}, false
	}

	fullMinSec := -b.duration + minOv
	fullMaxSec := a.duration - minOv
	searchMinSec := fullMinSec
	searchMaxSec := fullMaxSec

	hasPrior := !a.clip.CreatedAt.IsZero() && !b.clip.CreatedAt.IsZero()
	var priorOffset float64
	if hasPrior {
		priorOffset = b.clip.CreatedAt.Sub(a.clip.CreatedAt).Seconds()
		win := opts.PriorWindow
		if win <= 0 {
			win = defaultOptions().PriorWindow
		}
		pMin := priorOffset - win
		pMax := priorOffset + win
		if pMin > searchMinSec {
			searchMinSec = pMin
		}
		if pMax < searchMaxSec {
			searchMaxSec = pMax
		}
		if searchMinSec > searchMaxSec {
			return PairMatch{}, false
		}
	}

	fftSize := plan.size
	activeBins := computeCrossPHAT(a.coarseSpec, b.coarseSpec, scratch.cross, fftSize, coarseRate, coarseBandLowHz, coarseBandHighHz)
	if activeBins == 0 {
		return PairMatch{}, false
	}
	plan.inverse(scratch.cross, scratch.corr, scratch.work)

	fullMinIdx := int(math.Ceil(fullMinSec * coarseRate))
	fullMaxIdx := int(math.Floor(fullMaxSec * coarseRate))
	searchMinIdx := int(math.Ceil(searchMinSec * coarseRate))
	searchMaxIdx := int(math.Floor(searchMaxSec * coarseRate))
	if searchMinIdx > searchMaxIdx {
		return PairMatch{}, false
	}

	med, sigma := robustNoiseStats(scratch.corr, fftSize, fullMinIdx, fullMaxIdx, 0, 0)
	if sigma <= 1e-12 {
		return PairMatch{}, false
	}

	normScale := math.Sqrt(a.duration * b.duration)
	rawCandidates := extractCoarseCandidates(scratch.corr, fftSize, searchMinIdx, searchMaxIdx, med, sigma, a.duration, b.duration, normScale, hasPrior)
	if len(rawCandidates) == 0 {
		return PairMatch{}, false
	}

	chosen, ambiguousRatio, ok := selectAndRefineCandidate(a, b, rawCandidates, hasPrior, priorOffset)
	if !ok {
		return PairMatch{}, false
	}

	confidence := computeMatchConfidence(chosen.fineZ, ambiguousRatio)
	minConf := opts.MinConfidence
	if minConf <= 0 {
		minConf = defaultOptions().MinConfidence
	}
	if confidence < minConf {
		return PairMatch{}, false
	}

	return PairMatch{
		A:          a.index,
		B:          b.index,
		Offset:     chosen.lagSec,
		Confidence: confidence,
		Overlap:    overlapDuration(a.duration, b.duration, chosen.lagSec),
		CoarseZ:    chosen.coarseZ,
		FineZ:      chosen.fineZ,
	}, true
}

func extractCoarseCandidates(corr []float32, fftSize, minIdx, maxIdx int, med, sigma, durA, durB, normScale float64, hasPrior bool) []coarseCandidate {
	var raw []coarseCandidate
	for lag := minIdx; lag <= maxIdx; lag++ {
		idx := lag
		if idx < 0 {
			idx += fftSize
		}
		v := float64(corr[idx])
		z := (v - med) / sigma
		if z < minCoarsePeakZ {
			continue
		}
		if lag > minIdx {
			pIdx := lag - 1
			if pIdx < 0 {
				pIdx += fftSize
			}
			if float64(corr[pIdx]) > v {
				continue
			}
		}
		if lag < maxIdx {
			nIdx := lag + 1
			if nIdx < 0 {
				nIdx += fftSize
			}
			if float64(corr[nIdx]) > v {
				continue
			}
		}
		lagSec := float64(lag) / coarseRate
		ov := overlapDuration(durA, durB, lagSec)
		if ov <= 0 {
			continue
		}
		raw = append(raw, coarseCandidate{
			lagIdx:  lag,
			lagSec:  lagSec,
			rawVal:  v,
			zRaw:    z,
			ovSec:   ov,
			normVal: (v - med) * normScale / ov,
		})
	}
	if len(raw) == 0 {
		return nil
	}

	sort.Slice(raw, func(i, j int) bool {
		if raw[i].zRaw != raw[j].zRaw {
			return raw[i].zRaw > raw[j].zRaw
		}
		return raw[i].lagIdx < raw[j].lagIdx
	})

	maxPeaks := 32
	if hasPrior {
		maxPeaks = 160
	}
	suppRadius := int(math.Round(peakSuppressionSec * coarseRate))
	var peaks []coarseCandidate
	for _, c := range raw {
		suppressed := false
		for _, p := range peaks {
			if absInt(c.lagIdx-p.lagIdx) <= suppRadius {
				suppressed = true
				break
			}
		}
		if !suppressed {
			peaks = append(peaks, c)
			if len(peaks) >= maxPeaks {
				break
			}
		}
	}
	return peaks
}

type refinedCandidate struct {
	lagSec    float64
	coarseZ   float64
	fineZ     float64
	coherence float64
}

func selectAndRefineCandidate(a, b *preparedClip, candidates []coarseCandidate, hasPrior bool, priorOffset float64) (refinedCandidate, float64, bool) {
	if !hasPrior {
		best := candidates[0]
		bestFine := refinePairLag(a, b, best.lagSec)
		if !bestFine.valid {
			return refinedCandidate{}, 1.0, false
		}

		maxRatio := 0.0
		checked := 0
		for i := 1; i < len(candidates) && checked < 6; i++ {
			c := candidates[i]
			if c.zRaw < minCompetitorZ {
				break
			}
			ovRatio := c.ovSec / best.ovSec
			if ovRatio > 1.0 {
				ovRatio = 1.0
			}
			minExpectedZ := 0.35 * best.zRaw * ovRatio * ovRatio
			if minExpectedZ < minCompetitorZ {
				minExpectedZ = minCompetitorZ
			}
			if c.zRaw < minExpectedZ {
				continue
			}
			checked++
			altFine := refinePairLag(a, b, c.lagSec)
			if !altFine.valid {
				continue
			}
			ratio := altFine.coherence / bestFine.coherence
			if ratio > maxRatio {
				maxRatio = ratio
			}
			if ratio >= ambiguityFineRatio {
				return refinedCandidate{}, ratio, false
			}
		}

		return refinedCandidate{
			lagSec:    bestFine.lagSec,
			coarseZ:   best.zRaw,
			fineZ:     bestFine.fineZ,
			coherence: bestFine.coherence,
		}, maxRatio, true
	}

	topCoarse := candidates[0]
	var strong []coarseCandidate
	strong = append(strong, topCoarse)
	for i := 1; i < len(candidates); i++ {
		c := candidates[i]
		if c.zRaw >= minCompetitorZ {
			strong = append(strong, c)
		}
	}

	if len(strong) == 1 {
		f := refinePairLag(a, b, strong[0].lagSec)
		if !f.valid {
			return refinedCandidate{}, 1.0, false
		}
		return refinedCandidate{
			lagSec:    f.lagSec,
			coarseZ:   strong[0].zRaw,
			fineZ:     f.fineZ,
			coherence: f.coherence,
		}, 0, true
	}

	sort.Slice(strong, func(i, j int) bool {
		di := math.Abs(strong[i].lagSec - priorOffset)
		dj := math.Abs(strong[j].lagSec - priorOffset)
		if di != dj {
			return di < dj
		}
		return strong[i].zRaw > strong[j].zRaw
	})

	toRefine := make([]coarseCandidate, 0, 5)
	hasTop := false
	for i := 0; i < len(strong) && len(toRefine) < 4; i++ {
		toRefine = append(toRefine, strong[i])
		if strong[i].lagIdx == topCoarse.lagIdx {
			hasTop = true
		}
	}
	if !hasTop {
		toRefine = append(toRefine, topCoarse)
	}

	var verified []refinedCandidate
	for _, c := range toRefine {
		f := refinePairLag(a, b, c.lagSec)
		if !f.valid {
			continue
		}
		verified = append(verified, refinedCandidate{
			lagSec:    f.lagSec,
			coarseZ:   c.zRaw,
			fineZ:     f.fineZ,
			coherence: f.coherence,
		})
	}
	if len(verified) == 0 {
		return refinedCandidate{}, 1.0, false
	}

	bestCoh := 0.0
	for _, v := range verified {
		if v.coherence > bestCoh {
			bestCoh = v.coherence
		}
	}
	var competitive []refinedCandidate
	for _, v := range verified {
		if v.coherence >= ambiguityFineRatio*bestCoh {
			competitive = append(competitive, v)
		}
	}
	if len(competitive) == 1 {
		return competitive[0], 0, true
	}

	sort.Slice(competitive, func(i, j int) bool {
		return math.Abs(competitive[i].lagSec-priorOffset) < math.Abs(competitive[j].lagSec-priorOffset)
	})
	d1 := math.Abs(competitive[0].lagSec - priorOffset)
	d2 := math.Abs(competitive[1].lagSec - priorOffset)
	if d1 <= maxPriorDisambig && d1 < priorDisambigRatio*d2 {
		return competitive[0], d1 / d2, true
	}
	return refinedCandidate{}, 1.0, false
}

func refinePairLag(a, b *preparedClip, coarseLagSec float64) fineResult {
	ovStartA := math.Max(0, coarseLagSec)
	ovEndA := math.Min(a.duration, coarseLagSec+b.duration)
	ovDur := ovEndA - ovStartA
	minOv := minOverlapDuration(a.duration, b.duration)
	if ovDur < minOv {
		return fineResult{}
	}

	segDur := ovDur
	if segDur > maxFineSegSec {
		segDur = maxFineSegSec
	}
	fineRate := a.clip.SampleRate
	if b.clip.SampleRate > fineRate {
		fineRate = b.clip.SampleRate
	}
	if fineRate < coarseRate {
		fineRate = coarseRate
	}

	segStartA := pickEnergeticWindow(a.coarse, b.coarse, ovStartA, ovEndA, coarseLagSec, segDur)
	segStartA = math.Round(segStartA*float64(fineRate)) / float64(fineRate)
	if segStartA < ovStartA {
		segStartA = ovStartA
	}
	if segStartA+segDur > ovEndA {
		segStartA = math.Max(ovStartA, ovEndA-segDur)
	}
	segStartB := segStartA - coarseLagSec

	segLen := int(math.Floor(segDur * float64(fineRate)))
	if segLen < 256 {
		return fineResult{}
	}

	segA := resampleSlice(a.clip.Samples, a.clip.SampleRate, segStartA, segLen, fineRate)
	segB := resampleSlice(b.clip.Samples, b.clip.SampleRate, segStartB, segLen, fineRate)
	removeDC(segA)
	removeDC(segB)

	fftSize := nextPow2(2*segLen - 1)
	plan := getRealFFTPlan(fftSize)
	half := fftSize / 2
	specA := make([]complex64, half+1)
	specB := make([]complex64, half+1)
	cross := make([]complex64, half+1)
	work := make([]complex64, half)
	corr := make([]float32, fftSize)

	plan.forward(segA, specA, work)
	plan.forward(segB, specB, work)

	fHigh := math.Min(fineBandHighHz, 0.45*float64(fineRate))
	activeBins := computeCrossPHAT(specA, specB, cross, fftSize, float64(fineRate), fineBandLowHz, fHigh)
	if activeBins == 0 {
		return fineResult{}
	}
	plan.inverse(cross, corr, work)

	maxShift := int(math.Ceil(maxRefineShiftSec * float64(fineRate)))
	if maxShift > segLen/2 {
		maxShift = segLen / 2
	}

	bestLag := 0
	bestVal := math.Inf(-1)
	for lag := -maxShift; lag <= maxShift; lag++ {
		idx := lag
		if idx < 0 {
			idx += fftSize
		}
		v := float64(corr[idx])
		if v > bestVal {
			bestVal = v
			bestLag = lag
		}
	}

	noiseMin := -(segLen - 1)
	noiseMax := segLen - 1
	exclRadius := int(math.Ceil(0.20 * float64(fineRate)))
	if exclRadius > segLen/3 {
		exclRadius = segLen / 3
	}
	med, sigma := robustNoiseStats(corr, fftSize, noiseMin, noiseMax, bestLag, exclRadius)
	if sigma <= 1e-12 {
		return fineResult{}
	}
	fineZ := (bestVal - med) / sigma
	if fineZ < minFineZ {
		return fineResult{}
	}

	idxPrev := bestLag - 1
	if idxPrev < 0 {
		idxPrev += fftSize
	}
	idxCur := bestLag
	if idxCur < 0 {
		idxCur += fftSize
	}
	idxNext := bestLag + 1
	if idxNext < 0 {
		idxNext += fftSize
	}
	y0 := float64(corr[idxPrev])
	y1 := float64(corr[idxCur])
	y2 := float64(corr[idxNext])
	var delta float64
	if denom := y0 - 2*y1 + y2; denom < -1e-12 {
		delta = 0.5 * (y0 - y2) / denom
		if delta < -0.5 {
			delta = -0.5
		} else if delta > 0.5 {
			delta = 0.5
		}
	}

	idealPeak := 2.0 * float64(activeBins) / float64(fftSize)
	coherence := (bestVal - med) / idealPeak
	if coherence < 0 {
		coherence = 0
	}

	refinedLag := coarseLagSec + (float64(bestLag)+delta)/float64(fineRate)
	return fineResult{
		lagSec:    refinedLag,
		fineZ:     fineZ,
		coherence: coherence,
		valid:     true,
	}
}

func pickEnergeticWindow(coarseA, coarseB []float32, ovStartA, ovEndA, lagSec, segDur float64) float64 {
	ovDur := ovEndA - ovStartA
	if ovDur <= segDur+0.01 {
		return ovStartA
	}
	bestStart := ovStartA + 0.5*(ovDur-segDur)
	bestScore := -1.0

	const numSteps = 7
	step := (ovDur - segDur) / float64(numSteps-1)
	winSamples := int(segDur * coarseRate)
	if winSamples < 1 {
		return bestStart
	}

	for s := 0; s < numSteps; s++ {
		candA := ovStartA + float64(s)*step
		candB := candA - lagSec
		idxA := int(candA * coarseRate)
		idxB := int(candB * coarseRate)
		if idxA < 0 || idxA+winSamples > len(coarseA) || idxB < 0 || idxB+winSamples > len(coarseB) {
			continue
		}
		var eA, eB float64
		stride := winSamples / 256
		if stride < 1 {
			stride = 1
		}
		for k := 0; k < winSamples; k += stride {
			va := float64(coarseA[idxA+k])
			vb := float64(coarseB[idxB+k])
			eA += va * va
			eB += vb * vb
		}
		score := math.Min(eA, eB)
		if score > bestScore {
			bestScore = score
			bestStart = candA
		}
	}
	return bestStart
}

func computeMatchConfidence(fineZ, secondRatio float64) float64 {
	if fineZ < minFineZ {
		return 0
	}
	zScore := 1.0 - math.Exp(-(fineZ-6.0)/16.0)
	if zScore < 0 {
		zScore = 0
	}
	uniq := 1.0
	if secondRatio > 0.35 {
		uniq = math.Max(0.2, 1.0-(secondRatio-0.35)/0.50)
	}
	conf := zScore * uniq
	if conf > 0.9999 {
		conf = 0.9999
	}
	return math.Round(conf*10000) / 10000
}

func absInt(x int) int {
	if x < 0 {
		return -x
	}
	return x
}
