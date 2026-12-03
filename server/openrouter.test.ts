import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasConfiguredOpenRouterKey,
  parseOpenRouterSseLine,
  selectOpenRouterModels,
} from './openrouter';

test('hasConfiguredOpenRouterKey rejects empty and placeholder keys', () => {
  assert.equal(hasConfiguredOpenRouterKey(''), false);
  assert.equal(hasConfiguredOpenRouterKey('MY_OPENROUTER_API_KEY'), false);
  assert.equal(hasConfiguredOpenRouterKey('sk-or-v1-abc123'), true);
});

test('selectOpenRouterModels routes multimodal requests to vision-capable free models', () => {
  const models = selectOpenRouterModels({ hasImages: true, mode: 'code' });
  assert.equal(models[0], 'google/gemma-4-31b-it:free');
  assert.ok(models.includes('nvidia/nemotron-3.5-super-vl:free'));
  assert.equal(models[models.length - 1], 'openrouter/free');
});

test('selectOpenRouterModels routes reasoning/code requests to nemotron-3-ultra-550b first', () => {
  const models = selectOpenRouterModels({ hasImages: false, mode: 'code' });
  assert.equal(models[0], 'nvidia/nemotron-3-ultra-550b-a55b:free');
  assert.equal(models[models.length - 1], 'openrouter/free');
});

test('parseOpenRouterSseLine decodes delta content and [DONE] markers cleanly', () => {
  const chunk = parseOpenRouterSseLine(
    'data: {"choices":[{"delta":{"content":"Olá "}}]}'
  );
  assert.equal(chunk.done, false);
  assert.equal(chunk.deltaText, 'Olá ');

  const done = parseOpenRouterSseLine('data: [DONE]');
  assert.equal(done.done, true);
  assert.equal(done.deltaText, '');

  const ignored = parseOpenRouterSseLine(': OPENROUTER PROCESSING');
  assert.equal(ignored.done, false);
  assert.equal(ignored.deltaText, '');
});
