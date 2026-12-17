# Lemma data

## lemmas-es.tsv.gz

One line per lemma: `lemma<TAB>form form form…`. Lines are ordered by how often the lemma's citation form occurs, so when a form belongs to several lemmas the earlier line wins (`casa` → casa, not casar; `era` → ser, not erar).

- Forms: [lemmatization-lists](https://github.com/michmech/lemmatization-lists) by Michal Měchura, `lemmatization-es.txt`. Licence: [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). This file is a derived database under the same licence.
- Ordering only: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave, `content/2018/es/es_50k.txt`. Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). No words from it are stored here, only the order it implies.

Rebuild: `node earshot/scripts/build-lexicon.ts`.

## fixed-forms-es.tsv

Written for Earshot. `form<TAB>lemma lemma…`, checked before the table: articles, pronouns, prepositions, conjunctions, contractions (`al` → a el), invariable words the table lacks, and a few forms where the table's choice is wrong for a learner (`sé` → saber).
