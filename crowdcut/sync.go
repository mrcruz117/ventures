package crowdcut

import (
	"fmt"
	"runtime"
	"sync"
	"time"
)

func Sync(clips []Clip) Timeline {
	return SyncWithOptions(clips, defaultOptions())
}

func SyncFiles(paths []string) Timeline {
	clips := make([]Clip, len(paths))
	for i, p := range paths {
		clips[i] = Clip{ID: p, Path: p}
	}
	return Sync(clips)
}

func SyncWithOptions(clips []Clip, opts Options) Timeline {
	started := time.Now()
	defaults := defaultOptions()
	if opts.PriorWindow <= 0 {
		opts.PriorWindow = defaults.PriorWindow
	}
	if opts.MinConfidence <= 0 {
		opts.MinConfidence = defaults.MinConfidence
	}
	workers := opts.Workers
	if workers <= 0 {
		workers = runtime.GOMAXPROCS(0)
		if workers < 1 {
			workers = 1
		}
	}
	logger := opts.Logger

	n := len(clips)
	ids := make([]string, n)
	durations := make([]float64, n)
	invalidReasons := make([]string, n)
	prepared := make([]preparedClip, n)

	for i, c := range clips {
		id := c.ID
		if id == "" {
			id = c.Path
		}
		if id == "" {
			id = fmt.Sprintf("clip-%d", i)
		}
		ids[i] = id
		prepared[i] = preparedClip{index: i, clip: c}
	}

	if logger != nil {
		logger.Info("sync started", "clips", n, "workers", workers)
	}

	type prepJob struct{ idx int }
	prepJobs := make(chan prepJob, n)
	for i := 0; i < n; i++ {
		prepJobs <- prepJob{idx: i}
	}
	close(prepJobs)

	var prepWG sync.WaitGroup
	prepWorkers := min(workers, max(1, n))
	for w := 0; w < prepWorkers; w++ {
		prepWG.Add(1)
		go func() {
			defer prepWG.Done()
			for job := range prepJobs {
				i := job.idx
				c := prepared[i].clip
				if len(c.Samples) == 0 && c.Path != "" {
					loaded, err := LoadClip(c.Path)
					if err != nil {
						prepared[i].failReason = "couldn't place: " + err.Error()
						continue
					}
					if c.ID != "" {
						loaded.ID = c.ID
					}
					if !c.CreatedAt.IsZero() {
						loaded.CreatedAt = c.CreatedAt
					}
					c = loaded
					prepared[i].clip = c
				}
				if c.SampleRate <= 0 || len(c.Samples) == 0 {
					prepared[i].failReason = "couldn't place: empty audio"
					continue
				}
				dur := c.Duration
				if dur <= 0 {
					dur = float64(len(c.Samples)) / float64(c.SampleRate)
				}
				prepared[i].duration = dur
				if dur < minOverlapFloorSec {
					prepared[i].failReason = "couldn't place: audio too short"
					continue
				}
				coarse := resample(c.Samples, c.SampleRate, coarseRate)
				removeDC(coarse)
				if clipRMS(coarse) < 1e-6 {
					prepared[i].failReason = "couldn't place: silent audio"
					continue
				}
				prepared[i].coarse = coarse
				prepared[i].valid = true
			}
		}()
	}
	prepWG.Wait()

	longest, secondLongest := 0, 0
	validIndices := make([]int, 0, n)
	for i := 0; i < n; i++ {
		durations[i] = prepared[i].duration
		invalidReasons[i] = prepared[i].failReason
		if prepared[i].valid {
			validIndices = append(validIndices, i)
			l := len(prepared[i].coarse)
			if l >= longest {
				secondLongest = longest
				longest = l
			} else if l > secondLongest {
				secondLongest = l
			}
		}
	}

	if len(validIndices) < 2 {
		tl := resolveTimeline(ids, durations, invalidReasons, nil, opts.MinConfidence, logger)
		if logger != nil {
			logger.Info("sync finished", "placed", len(tl.Placed), "unplaced", len(tl.Unplaced), "elapsed", time.Since(started))
		}
		return tl
	}

	coarseFFTSize := nextPow2(longest + secondLongest - 1)
	plan := getRealFFTPlan(coarseFFTSize)

	fftJobs := make(chan int, len(validIndices))
	for _, idx := range validIndices {
		fftJobs <- idx
	}
	close(fftJobs)

	var fftWG sync.WaitGroup
	fftWorkers := min(workers, len(validIndices))
	for w := 0; w < fftWorkers; w++ {
		fftWG.Add(1)
		go func() {
			defer fftWG.Done()
			work := make([]complex64, coarseFFTSize/2)
			for idx := range fftJobs {
				spec := make([]complex64, coarseFFTSize/2+1)
				plan.forward(prepared[idx].coarse, spec, work)
				prepared[idx].coarseSpec = spec
			}
		}()
	}
	fftWG.Wait()

	type pairJob struct{ i, j int }
	numPairs := len(validIndices) * (len(validIndices) - 1) / 2
	pairJobs := make(chan pairJob, numPairs)
	for a := 0; a < len(validIndices); a++ {
		for b := a + 1; b < len(validIndices); b++ {
			pairJobs <- pairJob{i: validIndices[a], j: validIndices[b]}
		}
	}
	close(pairJobs)

	var matchMu sync.Mutex
	var matches []PairMatch
	var pairWG sync.WaitGroup
	pairWorkers := min(workers, max(1, numPairs))
	for w := 0; w < pairWorkers; w++ {
		pairWG.Add(1)
		go func() {
			defer pairWG.Done()
			scratch := newPairScratch(coarseFFTSize)
			var local []PairMatch
			for job := range pairJobs {
				m, ok := matchPreparedPair(&prepared[job.i], &prepared[job.j], plan, scratch, opts)
				if ok {
					local = append(local, m)
				}
			}
			if len(local) > 0 {
				matchMu.Lock()
				matches = append(matches, local...)
				matchMu.Unlock()
			}
		}()
	}
	pairWG.Wait()

	tl := resolveTimeline(ids, durations, invalidReasons, matches, opts.MinConfidence, logger)
	if logger != nil {
		logger.Info("sync finished",
			"clips", n,
			"matches", len(matches),
			"placed", len(tl.Placed),
			"unplaced", len(tl.Unplaced),
			"moments", len(tl.Moments),
			"elapsed", time.Since(started),
		)
	}
	return tl
}
