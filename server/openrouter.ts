import type { LearningModeId } from '../src/types/study';

export type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'input_audio'; input_audio: { data: string; format: 'mp3' | 'wav' } }
  | { type: 'video_url'; video_url: { url: string } }
  | { type: 'file'; file: { filename: string; file_data: string } };

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | OpenRouterContentPart[];
}

export function hasConfiguredOpenRouterKey(key = process.env.OPENROUTER_API_KEY): boolean {
  const trimmed = (key || '').trim();
  return Boolean(trimmed && trimmed !== 'MY_OPENROUTER_API_KEY');
}

export function selectOpenRouterModels(params: {
  hasImages: boolean;
  hasAudioOrVideo?: boolean;
  mode: LearningModeId;
}): string[] {
  if (params.hasAudioOrVideo) {
    return [
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'openrouter/free',
    ];
  }

  if (params.hasImages) {
    return [
      'nvidia/nemotron-3.5-super-vl:free',
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
      'particle-ai/particle-1:free',
      'openrouter/free',
    ];
  }

  if (
    params.mode === 'feynman' ||
    params.mode === 'summary' ||
    params.mode === 'conversation' ||
    params.mode === 'socratic'
  ) {
    return [
      'google/gemma-4-31b-it:free',
      'baidu/ernie-5.5-flash-preview:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
      'nvidia/nemotron-3.5-lightning:free',
      'openrouter/free',
    ];
  }

  // Mentor, Code, Practice: prioritize 550B reasoning & 1M-ctx synthesis powerhouses first
  return [
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'baidu/ernie-5.5-flash-preview:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-31b-it:free',
    'nvidia/nemotron-3.5-lightning:free',
    'openrouter/free',
  ];
}

export function parseOpenRouterSseLine(line: string): {
  done: boolean;
  deltaText: string;
} {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) {
    return { done: false, deltaText: '' };
  }
  const payload = trimmed.slice(5).trim();
  if (payload === '[DONE]') {
    return { done: true, deltaText: '' };
  }
  try {
    const json = JSON.parse(payload) as {
      choices?: Array<{
        delta?: { content?: string };
        message?: { content?: string };
      }>;
    };
    const deltaText =
      json.choices?.[0]?.delta?.content ??
      json.choices?.[0]?.message?.content ??
      '';
    return { done: false, deltaText: typeof deltaText === 'string' ? deltaText : '' };
  } catch {
    return { done: false, deltaText: '' };
  }
}

function resolveReferer(appOrigin?: string): string {
  return (
    process.env.APP_URL ||
    process.env.URL ||
    process.env.DEPLOY_PRIME_URL ||
    appOrigin ||
    'http://localhost:3000'
  );
}

export async function streamOpenRouterCascade(params: {
  apiKey: string;
  messages: OpenRouterMessage[];
  models: string[];
  hasPdf?: boolean;
  appOrigin?: string;
  onDelta: (delta: string, modelUsed: string) => void;
}): Promise<{ modelUsed: string; fullText: string }> {
  let lastError = 'Falha ao consultar OpenRouter.';

  for (const model of params.models) {
    const controller = new AbortController();
    let gotFirstDelta = false;
    const totalTimeout = setTimeout(() => controller.abort(), 35000);
    const firstByteTimeout = setTimeout(() => {
      if (!gotFirstDelta) {
        controller.abort();
      }
    }, 18000);

    try {
      const body: Record<string, unknown> = {
        model,
        messages: params.messages,
        stream: true,
      };
      if (params.hasPdf) {
        body.plugins = [{ id: 'file-parser', pdf: { engine: 'pdf-text' } }];
      }

      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': resolveReferer(params.appOrigin),
          'X-Title': 'Eleva Mentor de Estudos',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        lastError = `OpenRouter (${model}) retornou ${res.status}: ${errText.slice(0, 180)}`;
        continue;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const parsed = parseOpenRouterSseLine(line);
          if (parsed.deltaText) {
            gotFirstDelta = true;
            fullText += parsed.deltaText;
            params.onDelta(parsed.deltaText, model);
          }
          if (parsed.done) break;
        }
      }

      if (buffer.trim()) {
        const parsed = parseOpenRouterSseLine(buffer);
        if (parsed.deltaText) {
          gotFirstDelta = true;
          fullText += parsed.deltaText;
          params.onDelta(parsed.deltaText, model);
        }
      }

      if (fullText.trim().length > 0) {
        return { modelUsed: model, fullText };
      }
      lastError = `OpenRouter (${model}) não retornou texto.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(totalTimeout);
      clearTimeout(firstByteTimeout);
    }
  }

  throw new Error(lastError);
}

export async function generateOpenRouterText(params: {
  apiKey: string;
  messages: OpenRouterMessage[];
  models: string[];
  appOrigin?: string;
}): Promise<string> {
  let lastError = 'Falha ao consultar OpenRouter.';

  for (const model of params.models) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': resolveReferer(params.appOrigin),
          'X-Title': 'Eleva Mentor de Estudos',
        },
        body: JSON.stringify({
          model,
          messages: params.messages,
          stream: false,
        }),
      });

      if (!res.ok) {
        lastError = `OpenRouter (${model}) HTTP ${res.status}`;
        continue;
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(lastError);
}
