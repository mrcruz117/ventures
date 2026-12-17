# Earshot

A Spanish audio drama you are in, written to the words you already know. Spec: VEN-104.

This folder holds the episode format and the vocabulary gate. Player, audio and memory come later.

## Check an episode

```
node earshot/src/cli.ts <episode.json> <known-words.txt> [--json]
```

Exit 0 pass, 1 fail, 2 invalid episode. The known-words file is one lemma per line.

Gate rules: at least 95% of tokens known, at most 8 new lemmas, each new lemma used at least 3 times. Character names and the episode's `properNouns` are left out of the count, as is any capitalized word mid-sentence.

## Layout

- `src/episode.ts`: episode format `earshot.episode/1`, validated at load; errors name the field
- `src/lemmatize.ts`: deterministic Spanish lemmatizer (inflections, clitics, `al`/`del`)
- `src/gate.ts`: coverage report and pass/fail
- `src/cli.ts`: command line
- `data/`: lemma tables, see `data/README.md`
- `scripts/build-lexicon.ts`: rebuilds `data/lemmas-es.tsv.gz` from its sources
- `test/`: tests and fixtures (600+ inflected forms, a draft episode that fails, its repair that passes)
