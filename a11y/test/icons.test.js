import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDocument } from 'htmlparser2';
import { selectOne } from 'css-select';
import { iconLabel, normPath } from '../src/icons.js';

const el = (html) => selectOne('button,a', parseDocument(html));

test('relative and absolute paths normalise the same', () => {
  assert.equal(normPath('M18 8a6 6 0 0 0-12 0'), normPath('M18 8A6 6 0 0 0 6 8'));
  assert.equal(normPath('M3 3h4v4'), normPath('M3 3L7 3L7 7'));
});

test('recognises icons by class, data attribute, sprite and title', () => {
  assert.equal(iconLabel(el('<button><svg class="lucide lucide-x"></svg></button>')).label, 'Close');
  assert.equal(iconLabel(el('<button><i class="fa-solid fa-trash"></i></button>')).label, 'Delete');
  assert.equal(iconLabel(el('<button><i data-feather="menu"></i></button>')).label, 'Menu');
  assert.equal(iconLabel(el('<a href="/"><svg><use href="#icon-search"></use></svg></a>')).label, 'Search');
  assert.equal(iconLabel(el('<button><svg><title>Download report</title></svg></button>')).label, 'Download report');
});

test('recognises a minified Feather x by its drawing', () => {
  const hit = iconLabel(el('<button><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'));
  assert.equal(hit?.label, 'Close');
});

test('leaves unknown drawings alone', () => {
  assert.equal(iconLabel(el('<button><svg><path d="M1 1l3 7"/></svg></button>')), null);
});
