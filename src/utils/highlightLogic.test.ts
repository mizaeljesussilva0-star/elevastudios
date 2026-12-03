import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIGHLIGHT_COLORS,
  addHighlightItem,
  computeComposerMetrics,
  normalizeHighlightText,
  removeHighlightItem,
  splitTextByHighlights,
  type TextHighlight,
} from './highlightLogic';

test('HIGHLIGHT_COLORS exposes 5 distinct highlighter colors', () => {
  assert.equal(HIGHLIGHT_COLORS.length, 5);
  assert.deepEqual(
    HIGHLIGHT_COLORS.map((c) => c.id),
    ['amarelo', 'verde', 'azul', 'rosa', 'roxo']
  );
});

test('normalizeHighlightText collapses whitespace and rejects single-char noise', () => {
  assert.equal(normalizeHighlightText('   a  '), '');
  assert.equal(
    normalizeHighlightText('  Horizonte\n  de   Eventos  '),
    'Horizonte de Eventos'
  );
});

test('addHighlightItem adds, deduplicates by case-insensitive match, and updates color', () => {
  let list: TextHighlight[] = [];
  list = addHighlightItem(list, 'gravidade', 'amarelo');
  assert.equal(list.length, 1);
  assert.equal(list[0].color, 'amarelo');

  list = addHighlightItem(list, 'Gravidade', 'rosa');
  assert.equal(list.length, 1);
  assert.equal(list[0].color, 'rosa');

  list = addHighlightItem(list, 'relatividade geral', 'verde');
  assert.equal(list.length, 2);

  list = removeHighlightItem(list, list[0].id);
  assert.equal(list.length, 1);
  assert.equal(list[0].text, 'relatividade geral');
});

test('splitTextByHighlights splits text cleanly with longest-match precedence', () => {
  const highlights: TextHighlight[] = [
    { id: '1', text: 'buraco', color: 'azul', createdAt: 1 },
    { id: '2', text: 'buraco negro', color: 'amarelo', createdAt: 2 },
    { id: '3', text: 'luz', color: 'verde', createdAt: 3 },
  ];

  const segments = splitTextByHighlights(
    'Perto de um buraco negro a luz desacelera.',
    highlights
  );

  assert.equal(segments.length, 5);
  assert.equal(segments[0].text, 'Perto de um ');
  assert.equal(segments[0].highlight, undefined);
  assert.equal(segments[1].text, 'buraco negro');
  assert.equal(segments[1].highlight?.color, 'amarelo');
  assert.equal(segments[2].text, ' a ');
  assert.equal(segments[3].text, 'luz');
  assert.equal(segments[3].highlight?.color, 'verde');
  assert.equal(segments[4].text, ' desacelera.');
});

test('computeComposerMetrics tracks typing state, lines, and active line', () => {
  const idle = computeComposerMetrics('   ');
  assert.equal(idle.isTyping, false);
  assert.equal(idle.lineCount, 1);

  const active = computeComposerMetrics('Linha 1\nLinha 2 em progresso');
  assert.equal(active.isTyping, true);
  assert.equal(active.lineCount, 2);
  assert.equal(active.currentLineText, 'Linha 2 em progresso');
});
