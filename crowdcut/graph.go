package crowdcut

import (
	"log/slog"
	"math"
	"sort"
)

const conflictToleranceSec = 0.005

type offsetDSU struct {
	parent []int
	relPos []float64
}

func newOffsetDSU(n int) *offsetDSU {
	parent := make([]int, n)
	relPos := make([]float64, n)
	for i := range parent {
		parent[i] = i
	}
	return &offsetDSU{parent: parent, relPos: relPos}
}

func (d *offsetDSU) find(x int) (int, float64) {
	if d.parent[x] == x {
		return x, 0
	}
	root, parentPos := d.find(d.parent[x])
	d.parent[x] = root
	d.relPos[x] += parentPos
	return root, d.relPos[x]
}

func (d *offsetDSU) union(u, v int, offsetUV float64) (merged bool, diff float64) {
	ru, pu := d.find(u)
	rv, pv := d.find(v)
	if ru == rv {
		implied := pv - pu
		return false, math.Abs(implied - offsetUV)
	}
	d.parent[rv] = ru
	d.relPos[rv] = pu + offsetUV - pv
	return true, 0
}

type treeEdge struct {
	to   int
	conf float64
}

func resolveTimeline(ids []string, durations []float64, invalidReasons []string, matches []PairMatch, minConfidence float64, logger *slog.Logger) Timeline {
	n := len(ids)
	tl := Timeline{
		Placed:   []PlacedClip{},
		Unplaced: []UnplacedClip{},
		Moments:  []Moment{},
	}
	if n == 0 {
		return tl
	}

	if n == 1 {
		if invalidReasons[0] != "" {
			tl.Unplaced = append(tl.Unplaced, UnplacedClip{Clip: ids[0], Reason: invalidReasons[0]})
			return tl
		}
		tl.Placed = append(tl.Placed, PlacedClip{Clip: ids[0], Start: 0, Confidence: 1.0})
		tl.Moments = buildMoments(tl.Placed, map[string]float64{ids[0]: durations[0]})
		return tl
	}

	filtered := make([]PairMatch, 0, len(matches))
	for _, m := range matches {
		if m.Confidence < minConfidence {
			continue
		}
		if m.A < 0 || m.A >= n || m.B < 0 || m.B >= n || m.A == m.B {
			continue
		}
		if invalidReasons[m.A] != "" || invalidReasons[m.B] != "" {
			continue
		}
		filtered = append(filtered, m)
	}

	sort.Slice(filtered, func(i, j int) bool {
		if filtered[i].Confidence != filtered[j].Confidence {
			return filtered[i].Confidence > filtered[j].Confidence
		}
		if filtered[i].FineZ != filtered[j].FineZ {
			return filtered[i].FineZ > filtered[j].FineZ
		}
		if filtered[i].A != filtered[j].A {
			return filtered[i].A < filtered[j].A
		}
		return filtered[i].B < filtered[j].B
	})

	dsu := newOffsetDSU(n)
	adj := make([][]treeEdge, n)
	compConfSum := make(map[int]float64)

	for _, m := range filtered {
		merged, diff := dsu.union(m.A, m.B, m.Offset)
		if merged {
			adj[m.A] = append(adj[m.A], treeEdge{to: m.B, conf: m.Confidence})
			adj[m.B] = append(adj[m.B], treeEdge{to: m.A, conf: m.Confidence})
		} else if diff > conflictToleranceSec && logger != nil {
			logger.Info("rejected conflicting pairwise match",
				"clip_a", ids[m.A],
				"clip_b", ids[m.B],
				"offset_sec", m.Offset,
				"diff_sec", diff,
				"confidence", m.Confidence,
			)
		}
	}

	compMembers := make(map[int][]int)
	positions := make([]float64, n)
	for i := 0; i < n; i++ {
		if invalidReasons[i] != "" {
			continue
		}
		root, pos := dsu.find(i)
		positions[i] = pos
		compMembers[root] = append(compMembers[root], i)
	}

	for u := 0; u < n; u++ {
		if invalidReasons[u] != "" {
			continue
		}
		root, _ := dsu.find(u)
		for _, e := range adj[u] {
			if u < e.to {
				compConfSum[root] += e.conf
			}
		}
	}

	bestRoot := -1
	bestSize := 1
	bestConfSum := -1.0
	for root, members := range compMembers {
		sz := len(members)
		if sz < 2 {
			continue
		}
		cs := compConfSum[root]
		if sz > bestSize || (sz == bestSize && cs > bestConfSum) || (sz == bestSize && cs == bestConfSum && (bestRoot == -1 || root < bestRoot)) {
			bestRoot = root
			bestSize = sz
			bestConfSum = cs
		}
	}

	if bestRoot == -1 {
		for i := 0; i < n; i++ {
			reason := invalidReasons[i]
			if reason == "" {
				reason = "couldn't place"
			}
			tl.Unplaced = append(tl.Unplaced, UnplacedClip{Clip: ids[i], Reason: reason})
		}
		return tl
	}

	inMain := make([]bool, n)
	mainMembers := compMembers[bestRoot]
	minStart := math.Inf(1)
	for _, idx := range mainMembers {
		inMain[idx] = true
		if positions[idx] < minStart {
			minStart = positions[idx]
		}
	}

	anchor := mainMembers[0]
	bestIncident := -1.0
	for _, idx := range mainMembers {
		var sum float64
		for _, e := range adj[idx] {
			sum += e.conf
		}
		if sum > bestIncident || (sum == bestIncident && idx < anchor) {
			bestIncident = sum
			anchor = idx
		}
	}

	clipConf := make([]float64, n)
	var anchorMax float64
	for _, e := range adj[anchor] {
		if e.conf > anchorMax {
			anchorMax = e.conf
		}
	}
	clipConf[anchor] = anchorMax

	visited := make([]bool, n)
	visited[anchor] = true
	queue := []int{anchor}
	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		for _, e := range adj[u] {
			if visited[e.to] {
				continue
			}
			visited[e.to] = true
			clipConf[e.to] = math.Min(clipConf[u], e.conf)
			queue = append(queue, e.to)
		}
	}

	durByID := make(map[string]float64, len(mainMembers))
	for _, idx := range mainMembers {
		start := positions[idx] - minStart
		if math.Abs(start) < 1e-9 {
			start = 0
		}
		tl.Placed = append(tl.Placed, PlacedClip{
			Clip:       ids[idx],
			Start:      math.Round(start*1e6) / 1e6,
			Confidence: math.Round(clipConf[idx]*10000) / 10000,
		})
		durByID[ids[idx]] = durations[idx]
	}

	sort.Slice(tl.Placed, func(i, j int) bool {
		if tl.Placed[i].Start != tl.Placed[j].Start {
			return tl.Placed[i].Start < tl.Placed[j].Start
		}
		return tl.Placed[i].Clip < tl.Placed[j].Clip
	})

	for i := 0; i < n; i++ {
		if inMain[i] {
			continue
		}
		reason := invalidReasons[i]
		if reason == "" {
			reason = "couldn't place"
		}
		tl.Unplaced = append(tl.Unplaced, UnplacedClip{Clip: ids[i], Reason: reason})
	}

	tl.Moments = buildMoments(tl.Placed, durByID)
	return tl
}

func buildMoments(placed []PlacedClip, durations map[string]float64) []Moment {
	if len(placed) == 0 {
		return []Moment{}
	}
	sorted := make([]PlacedClip, len(placed))
	copy(sorted, placed)
	sort.Slice(sorted, func(i, j int) bool {
		if sorted[i].Start != sorted[j].Start {
			return sorted[i].Start < sorted[j].Start
		}
		return sorted[i].Clip < sorted[j].Clip
	})

	var moments []Moment
	curStart := sorted[0].Start
	curEnd := sorted[0].Start + durations[sorted[0].Clip]
	curClips := []string{sorted[0].Clip}

	for i := 1; i < len(sorted); i++ {
		c := sorted[i]
		cEnd := c.Start + durations[c.Clip]
		if c.Start < curEnd {
			if cEnd > curEnd {
				curEnd = cEnd
			}
			curClips = append(curClips, c.Clip)
		} else {
			moments = append(moments, Moment{
				Start: math.Round(curStart*1e6) / 1e6,
				End:   math.Round(curEnd*1e6) / 1e6,
				Clips: curClips,
			})
			curStart = c.Start
			curEnd = cEnd
			curClips = []string{c.Clip}
		}
	}
	moments = append(moments, Moment{
		Start: math.Round(curStart*1e6) / 1e6,
		End:   math.Round(curEnd*1e6) / 1e6,
		Clips: curClips,
	})
	return moments
}
