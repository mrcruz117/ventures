package crowdcut

import (
	"log/slog"
	"time"
)

type Clip struct {
	ID         string
	Path       string
	SampleRate int
	Samples    []float32
	Duration   float64
	CreatedAt  time.Time
}

type PlacedClip struct {
	Clip       string  `json:"clip"`
	Start      float64 `json:"start"`
	Confidence float64 `json:"confidence"`
}

type UnplacedClip struct {
	Clip   string `json:"clip"`
	Reason string `json:"reason"`
}

type Moment struct {
	Start float64  `json:"start"`
	End   float64  `json:"end"`
	Clips []string `json:"clips"`
}

type Timeline struct {
	Placed   []PlacedClip   `json:"placed"`
	Unplaced []UnplacedClip `json:"unplaced"`
	Moments  []Moment       `json:"moments"`
}

type PairMatch struct {
	A          int
	B          int
	Offset     float64
	Confidence float64
	Overlap    float64
	CoarseZ    float64
	FineZ      float64
}

type Options struct {
	PriorWindow   float64
	MinConfidence float64
	Workers       int
	Logger        *slog.Logger
}

func defaultOptions() Options {
	return Options{
		PriorWindow:   10.0,
		MinConfidence: 0.20,
	}
}
