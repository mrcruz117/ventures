package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log/slog"
	"os"

	"crowdcut"
)

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}

func run(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("crowdcut", flag.ContinueOnError)
	fs.SetOutput(stderr)
	priorWindow := fs.Float64("prior-window", 10.0, "timestamp prior search half-window in seconds")
	minConfidence := fs.Float64("min-confidence", 0.20, "minimum pairwise match confidence")
	verbose := fs.Bool("verbose", false, "emit structured sync logs to stderr")
	if err := fs.Parse(args); err != nil {
		return 2
	}

	files := fs.Args()
	if len(files) == 0 {
		fmt.Fprintln(stderr, "usage: crowdcut [flags] <file> [file...]")
		return 2
	}

	clips := make([]crowdcut.Clip, len(files))
	for i, path := range files {
		clips[i] = crowdcut.Clip{ID: path, Path: path}
	}

	opts := crowdcut.Options{
		PriorWindow:   *priorWindow,
		MinConfidence: *minConfidence,
	}
	if *verbose {
		opts.Logger = slog.New(slog.NewTextHandler(stderr, nil))
	}

	timeline := crowdcut.SyncWithOptions(clips, opts)
	enc := json.NewEncoder(stdout)
	enc.SetIndent("", "  ")
	if err := enc.Encode(timeline); err != nil {
		fmt.Fprintf(stderr, "crowdcut: encode json: %v\n", err)
		return 1
	}
	return 0
}
