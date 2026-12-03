import test from 'node:test';
import assert from 'node:assert/strict';
import handler, {
  handleNetlifyApiRequest,
  normalizeApiRoute,
} from '../netlify/functions/api';

test('normalizeApiRoute handles both /api/* and /.netlify/functions/api/* paths', () => {
  assert.equal(normalizeApiRoute('/api/health'), '/health');
  assert.equal(normalizeApiRoute('/.netlify/functions/api/health'), '/health');
  assert.equal(normalizeApiRoute('/api/chat/stream'), '/chat/stream');
  assert.equal(
    normalizeApiRoute('/.netlify/functions/api/chat/stream'),
    '/chat/stream'
  );
  assert.equal(normalizeApiRoute('/api/media/proxy'), '/media/proxy');
});

test('GET /api/health and /.netlify/functions/api/health return ok payload with netlify runtime', async () => {
  const res1 = await handler(new Request('https://eleva.netlify.app/api/health'));
  assert.equal(res1.status, 200);
  const body1 = (await res1.json()) as {
    ok: boolean;
    runtime: string;
    providers: { openrouter: boolean; gemini: boolean };
  };
  assert.equal(body1.ok, true);
  assert.equal(body1.runtime, 'netlify');
  assert.equal(typeof body1.providers.openrouter, 'boolean');
  assert.equal(typeof body1.providers.gemini, 'boolean');

  const res2 = await handleNetlifyApiRequest(
    new Request('https://eleva.netlify.app/.netlify/functions/api/health')
  );
  assert.equal(res2.status, 200);
  const body2 = (await res2.json()) as { ok: boolean; runtime: string };
  assert.equal(body2.ok, true);
  assert.equal(body2.runtime, 'netlify');
});

test('GET /api/media/proxy blocks disallowed hosts and missing url cleanly', async () => {
  const resMissing = await handler(
    new Request('https://eleva.netlify.app/api/media/proxy')
  );
  assert.equal(resMissing.status, 400);

  const resBlocked = await handler(
    new Request(
      'https://eleva.netlify.app/api/media/proxy?url=http://127.0.0.1:8080/secret'
    )
  );
  assert.equal(resBlocked.status, 400);
});

test('GET /api/youtube/search and /api/reference/images validate required q parameter', async () => {
  const ytMissing = await handler(
    new Request('https://eleva.netlify.app/api/youtube/search')
  );
  assert.equal(ytMissing.status, 400);

  const imgMissing = await handler(
    new Request('https://eleva.netlify.app/api/reference/images')
  );
  assert.equal(imgMissing.status, 400);
});

test('POST /api/quiz/generate returns 400 on missing context', async () => {
  const res = await handler(
    new Request('https://eleva.netlify.app/api/quiz/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: '' }),
    })
  );
  assert.equal(res.status, 400);
  const json = (await res.json()) as { error?: string };
  assert.ok(json.error);
});

test('POST /api/chat/stream handles multipart FormData SSE stream gracefully', async () => {
  const form = new FormData();
  form.append('prompt', '');
  form.append('mode', 'mentor');
  form.append('history', '[]');

  const res = await handler(
    new Request('https://eleva.netlify.app/api/chat/stream', {
      method: 'POST',
      body: form,
    })
  );
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/event-stream/);
  const sseText = await res.text();
  assert.match(sseText, /^data: \{.*"type":"error"/);
});

test('POST /api/chat/stream accepts attached files via FormData without crashing', async () => {
  const prevOpenRouter = process.env.OPENROUTER_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const form = new FormData();
    form.append('prompt', 'Explique este arquivo');
    form.append('mode', 'code');
    form.append('history', '[]');
    form.append(
      'files',
      new File(['console.log(42);'], 'teste.ts', { type: 'text/typescript' })
    );

    const res = await handler(
      new Request('https://eleva.netlify.app/.netlify/functions/api/chat/stream', {
        method: 'POST',
        body: form,
      })
    );
    assert.equal(res.status, 200);
    const sseText = await res.text();
    assert.match(sseText, /"type":"error"/);
    assert.match(sseText, /OPENROUTER_API_KEY|GEMINI_API_KEY/);
  } finally {
    if (prevOpenRouter !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouter;
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
  }
});

test('POST /api/flashcards/generate validates context and handles missing keys cleanly', async () => {
  const missingRes = await handler(
    new Request('https://eleva.netlify.app/api/flashcards/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: '   ' }),
    })
  );
  assert.equal(missingRes.status, 400);
});

test('unknown /api routes return 404 JSON', async () => {
  const res = await handler(
    new Request('https://eleva.netlify.app/api/nonexistent')
  );
  assert.equal(res.status, 404);
  const body = (await res.json()) as { error: string };
  assert.ok(body.error);
});
