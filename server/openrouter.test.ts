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

test('selectOpenRouterModels routes multimodal and omni requests to verified free models', () => {
  const visionModels = selectOpenRouterModels({ hasImages: true, mode: 'code' });
  assert.equal(visionModels[0], 'nvidia/nemotron-3.5-super-vl:free');
  assert.ok(visionModels.includes('google/gemma-4-31b-it:free'));
  assert.equal(visionModels[visionModels.length - 1], 'openrouter/free');

  const omniModels = selectOpenRouterModels({
    hasImages: false,
    hasAudioOrVideo: true,
    mode: 'mentor',
  });
  assert.equal(omniModels[0], 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free');
  assert.equal(omniModels[omniModels.length - 1], 'openrouter/free');
});

test('selectOpenRouterModels routes reasoning/code requests to nemotron-3-ultra-550b and ernie-5.5 first', () => {
  const models = selectOpenRouterModels({ hasImages: false, mode: 'code' });
  assert.equal(models[0], 'nvidia/nemotron-3-ultra-550b-a55b:free');
  assert.ok(models.includes('baidu/ernie-5.5-flash-preview:free'));
  assert.ok(!models.includes('inclusionai/ling-3.2-flash:free'));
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
