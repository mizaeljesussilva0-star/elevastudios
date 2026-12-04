import {
  searchWikimediaEducationalImages,
  searchYouTubeEducational,
} from '../../server/mediaSearch';
import {
  fetchProxiedMedia,
  generateQuizQuestions,
  generateStudyFlashcards,
  getHealthPayload,
  parseHistoryJson,
  parseProfileContextJson,
  runChatStream,
  type UploadedStudyFile,
} from '../../server/mentorCore';
import type { LearningModeId } from '../../src/types/study';

export const config = {
  path: '/api/*',
};

export function normalizeApiRoute(pathname: string): string {
  if (pathname.startsWith('/.netlify/functions/api')) {
    const rest = pathname.slice('/.netlify/functions/api'.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  if (pathname.startsWith('/api')) {
    const rest = pathname.slice('/api'.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname || '/';
}

async function parseChatRequest(req: Request): Promise<{
  prompt: string;
  mode: LearningModeId;
  historyRaw: unknown;
  profileRaw: unknown;
  files: UploadedStudyFile[];
}> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    const prompt = String(formData.get('prompt') ?? '');
    const mode = String(formData.get('mode') ?? 'mentor') as LearningModeId;
    const historyRaw = formData.get('history');
    const profileRaw = formData.get('profileContext');
    const files: UploadedStudyFile[] = [];

    for (const [key, value] of formData.entries()) {
      if (key === 'files' && typeof value !== 'string') {
        const arrayBuf = await value.arrayBuffer();
        files.push({
          originalname: value.name || `arquivo-${files.length + 1}`,
          mimetype: value.type || 'application/octet-stream',
          size: arrayBuf.byteLength,
          buffer: Buffer.from(arrayBuf),
        });
      }
    }

    return { prompt, mode, historyRaw, profileRaw, files };
  }

  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      mode: (typeof body.mode === 'string' ? body.mode : 'mentor') as LearningModeId,
      historyRaw:
        typeof body.history === 'string'
          ? body.history
          : JSON.stringify(body.history ?? []),
      profileRaw:
        typeof body.profileContext === 'string'
          ? body.profileContext
          : JSON.stringify(body.profileContext ?? ''),
      files: [],
    };
  }

  return {
    prompt: '',
    mode: 'mentor',
    historyRaw: '',
    profileRaw: '',
    files: [],
  };
}

export async function handleNetlifyApiRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const route = normalizeApiRoute(url.pathname);
  const method = req.method.toUpperCase();
  const originHeader =
    req.headers.get('origin') || req.headers.get('referer') || url.origin;

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  if (method === 'GET' && route === '/health') {
    return Response.json({
      ...getHealthPayload(),
      runtime: 'netlify',
    });
  }

  if (method === 'GET' && route === '/media/proxy') {
    const rawUrl = url.searchParams.get('url') || '';
    const result = await fetchProxiedMedia(rawUrl);
    if (!result.ok) {
      if (result.error) {
        return Response.json({ error: result.error }, { status: result.status });
      }
      return new Response(null, { status: result.status });
    }
    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  if (method === 'GET' && route === '/youtube/search') {
    const q = (url.searchParams.get('q') || '').trim();
    if (!q) {
      return Response.json(
        { error: 'Parâmetro q obrigatório.' },
        { status: 400 }
      );
    }
    const videos = await searchYouTubeEducational(q, 4);
    return Response.json({ videos });
  }

  if (method === 'GET' && route === '/reference/images') {
    const q = (url.searchParams.get('q') || '').trim();
    if (!q) {
      return Response.json(
        { error: 'Parâmetro q obrigatório.' },
        { status: 400 }
      );
    }
    const images = await searchWikimediaEducationalImages(q, 4);
    return Response.json({ images });
  }

  if (method === 'POST' && route === '/chat/stream') {
    let parsed: Awaited<ReturnType<typeof parseChatRequest>>;
    try {
      parsed = await parseChatRequest(req);
    } catch {
      return Response.json(
        { error: 'Não foi possível ler os arquivos ou dados enviados.' },
        { status: 400 }
      );
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        const closeSafe = () => {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Already closed
            }
          }
        };

        req.signal?.addEventListener('abort', closeSafe, { once: true });

        const sendEvent = (payload: Record<string, unknown>) => {
          if (closed) return;
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
            );
          } catch {
            closed = true;
          }
        };

        try {
          await runChatStream(
            {
              prompt: parsed.prompt,
              mode: parsed.mode,
              history: parseHistoryJson(parsed.historyRaw),
              profileContext: parseProfileContextJson(parsed.profileRaw),
              files: parsed.files,
              appOrigin: originHeader,
            },
            sendEvent
          );
        } finally {
          closeSafe();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  if (method === 'POST' && route === '/quiz/generate') {
    const body = (await req.json().catch(() => ({}))) as {
      context?: unknown;
      difficulty?: unknown;
    };
    const difficulty = body?.difficulty === 'desafio' ? 'desafio' : 'padrao';
    const result = await generateQuizQuestions(body?.context, originHeader, difficulty);
    return Response.json(result.body, { status: result.status });
  }

  if (method === 'POST' && route === '/flashcards/generate') {
    const body = (await req.json().catch(() => ({}))) as { context?: unknown };
    const result = await generateStudyFlashcards(body?.context, originHeader);
    return Response.json(result.body, { status: result.status });
  }

  return Response.json({ error: 'Rota da API não encontrada.' }, { status: 404 });
}

export default async function handler(req: Request): Promise<Response> {
  try {
    return await handleNetlifyApiRequest(req);
  } catch (err) {
    console.error('Erro na função Netlify /api:', err);
    return Response.json(
      { error: 'Erro interno no servidor do mentor. Tente novamente em instantes.' },
      { status: 500 }
    );
  }
}
