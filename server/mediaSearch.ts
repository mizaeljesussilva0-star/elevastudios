import type {
  ReferenceImageItem,
  VerifiedSource,
  YouTubeVideoItem,
} from '../src/types/study';

const ALLOWED_PROXY_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'i.ytimg.com',
  'i9.ytimg.com',
]);

const ENGLISH_CHANNEL_BLOCKLIST = [
  '3blue1brown',
  'veritasium',
  'kurzgesagt',
  'khan academy',
  'freecodecamp',
  'crashcourse',
  'crash course',
  'ted-ed',
  'fireship',
  'numberphile',
  'minutephysics',
  'smartereveryday',
  'mark rober',
  'amoeba sisters',
  'the organic chemistry tutor',
  'mit opencourseware',
  'stanford',
  'harvard',
  'bozeman science',
  'professor dave explains',
  'scienceclic english',
  'scishow',
  'asapscience',
];

const ENGLISH_PHRASE_PATTERNS = [
  /\bhow\s+to\b/i,
  /\bexplained\b/i,
  /\bcrash\s*course\b/i,
  /\bfor\s+beginners\b/i,
  /\bwhat\s+is\b/i,
  /\bfull\s+course\b/i,
  /\bintroduction\s+to\b/i,
  /\bstep\s+by\s+step\b/i,
  /\bwith\s+examples\b/i,
  /\bwhy\s+does\b/i,
  /\bscience\s+of\b/i,
  /\bhistory\s+of\b/i,
  /\bmade\s+simple\b/i,
  /\bin\s+\d+\s+minutes?\b/i,
  /\bcomplete\s+guide\b/i,
  /\bbasics\s+of\b/i,
  /\bunderstanding\b/i,
  /\beverything\s+you\s+need\b/i,
  /\bfundamentals\b/i,
  /\benglish\s+(version|sub|dub|audio)\b/i,
];

const PT_BR_DIACRITICS_REGEX = /[áàâãéêíóôõúç]/i;

const PT_BR_WORDS_REGEX =
  /\b(aula|videoaula|vídeo|explicação|explicacao|explicado|explicada|explica|curso|resumo|como|para|com|sobre|entenda|aprenda|brasil|brasileiro|português|portugues|enem|vestibular|exercícios|exercicios|matemática|matematica|física|fisica|química|quimica|biologia|história|historia|geografia|redação|redacao|programação|programacao|algoritmo|algoritmos|cálculo|calculo|derivada|integral|fotossíntese|fotossintese|relatividade|buraco|negro|iniciantes|básico|basico|completo|passo|guia|dicas|funciona|por\s+que|o\s+que\s+[eé])\b/i;

const ENGLISH_STOPWORDS_REGEX =
  /\b(the|and|for|with|from|your|this|that|how|what|why|when|where|into|about|which|learn|tutorial|guide|course|lecture|part|works)\b/gi;

export function isLikelyBrazilianPortugueseVideo(
  title: string,
  channel = ''
): boolean {
  const cleanTitle = title.trim();
  if (!cleanTitle) return false;

  const normalizedChannel = channel.trim().toLowerCase();
  if (
    normalizedChannel &&
    ENGLISH_CHANNEL_BLOCKLIST.some((blocked) =>
      normalizedChannel.includes(blocked)
    )
  ) {
    return false;
  }

  // Reject explicit English educational phrasing unconditionally
  if (ENGLISH_PHRASE_PATTERNS.some((pattern) => pattern.test(cleanTitle))) {
    return false;
  }

  const combined = `${cleanTitle} ${channel}`.trim();
  const hasPortugueseSignals =
    PT_BR_DIACRITICS_REGEX.test(combined) || PT_BR_WORDS_REGEX.test(combined);

  const englishStopMatches = cleanTitle.match(ENGLISH_STOPWORDS_REGEX) ?? [];
  if (englishStopMatches.length >= 2 && !hasPortugueseSignals) {
    return false;
  }

  // Strictly require Brazilian Portuguese signal in title or channel
  return hasPortugueseSignals;
}

export function isAllowedMediaProxyUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_PROXY_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }

    const host = parsed.hostname.toLowerCase();
    if (!host) return false;

    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal'
    ) {
      return false;
    }

    // Block IPv6 literals or private IPv6 ranges
    if (host.startsWith('[') || host.includes(':')) {
      return false;
    }

    // Block private, loopback, link-local, and CGNAT IPv4 addresses
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const octets = ipv4Match.slice(1).map((n) => Number(n));
      if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
        return false;
      }
      const [a, b] = octets;
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return false;
      }
    }

    return host.includes('.');
  } catch {
    return false;
  }
}

export async function fetchSafePublicUrlContext(
  rawUrl: string
): Promise<{ url: string; title: string; snippet: string } | null> {
  if (!isSafePublicHttpUrl(rawUrl)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(rawUrl, {
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        'User-Agent': 'ElevaStudyMentor/1.0 (educational reader)',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
      },
    });
    if (!res.ok) return null;

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (
      !contentType.includes('text/') &&
      !contentType.includes('application/xhtml+xml') &&
      !contentType.includes('application/json')
    ) {
      return null;
    }

    const rawBody = (await res.text()).slice(0, 150_000);
    const titleMatch = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch
      ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 140)
      : rawUrl;

    const stripped = rawBody
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4000);

    if (!stripped) return null;
    return { url: rawUrl, title, snippet: stripped };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildYouTubeItem(params: {
  id: string;
  title: string;
  channel?: string;
  duration?: string;
  views?: string;
}): YouTubeVideoItem {
  const cleanId = params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const rawThumb = `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`;
  return {
    id: cleanId,
    title: params.title.trim() || 'Vídeo explicativo',
    channel: params.channel?.trim() || 'YouTube Educacional',
    duration: params.duration?.trim() || 'Vídeo',
    views: params.views?.trim() || '',
    thumbnailUrl: `/api/media/proxy?url=${encodeURIComponent(rawThumb)}`,
    watchUrl: `https://www.youtube.com/watch?v=${cleanId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${cleanId}?rel=0`,
  };
}

function readYtText(obj: unknown): string {
  if (!obj || typeof obj !== 'object') return '';
  const record = obj as Record<string, unknown>;
  if (typeof record.simpleText === 'string') return record.simpleText;
  if (Array.isArray(record.runs)) {
    return record.runs
      .map((r) =>
        r && typeof r === 'object' && typeof (r as Record<string, unknown>).text === 'string'
          ? (r as Record<string, unknown>).text
          : ''
      )
      .join('');
  }
  return '';
}

function collectVideoRenderers(
  node: unknown,
  out: Array<Record<string, unknown>>,
  limit: number
): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, limit);
      if (out.length >= limit) return;
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    out.push(record.videoRenderer as Record<string, unknown>);
    if (out.length >= limit) return;
  }

  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, limit);
      if (out.length >= limit) return;
    }
  }
}

export function extractYouTubeVideosFromHtml(
  html: string,
  limit = 3,
  options?: { allowFallbackPlaceholders?: boolean }
): YouTubeVideoItem[] {
  if (!html) return [];

  const match =
    html.match(/var\s+ytInitialData\s*=\s*(\{[\s\S]*?\});\s*(?:<\/script>|var\s)/) ??
    html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);

  if (match) {
    try {
      const json = JSON.parse(match[1]);
      const renderers: Array<Record<string, unknown>> = [];
      collectVideoRenderers(json, renderers, limit * 2);

      const results: YouTubeVideoItem[] = [];
      const seen = new Set<string>();

      for (const vr of renderers) {
        const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
        if (!videoId || seen.has(videoId)) continue;
        const title = readYtText(vr.title);
        if (!title) continue;

        const channel =
          readYtText(vr.ownerText) ||
          readYtText(vr.longBylineText) ||
          readYtText(vr.shortBylineText);
        const duration = readYtText(vr.lengthText);
        const views =
          readYtText(vr.shortViewCountText) || readYtText(vr.viewCountText);

        seen.add(videoId);
        results.push(
          buildYouTubeItem({
            id: videoId,
            title,
            channel,
            duration,
            views,
          })
        );
        if (results.length >= limit) break;
      }

      if (results.length > 0) return results;
    } catch {
      // Fall through to regex extraction if explicitly permitted
    }
  }

  if (options?.allowFallbackPlaceholders === false) {
    return [];
  }

  const fallbackIds = new Set<string>();
  const idRegex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
  let idMatch: RegExpExecArray | null;
  while ((idMatch = idRegex.exec(html)) !== null && fallbackIds.size < limit) {
    fallbackIds.add(idMatch[1]);
  }

  return Array.from(fallbackIds).map((id, i) =>
    buildYouTubeItem({
      id,
      title: `Aula explicativa #${i + 1}`,
      channel: 'YouTube Brasil',
      duration: 'Vídeo',
    })
  );
}

export function extractYouTubeVideoIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const embedMatch = parsed.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
      if (embedMatch) return embedMatch[1];
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractVerifiedSources(groundingMetadata: unknown): {
  sources: VerifiedSource[];
  youtubeFromGrounding: YouTubeVideoItem[];
} {
  const sources: VerifiedSource[] = [];
  const youtubeFromGrounding: YouTubeVideoItem[] = [];
  const seenUrls = new Set<string>();
  const seenYt = new Set<string>();

  if (!groundingMetadata || typeof groundingMetadata !== 'object') {
    return { sources, youtubeFromGrounding };
  }

  const chunks = (groundingMetadata as Record<string, unknown>).groundingChunks;
  if (!Array.isArray(chunks)) {
    return { sources, youtubeFromGrounding };
  }

  for (const chunk of chunks) {
    if (!chunk || typeof chunk !== 'object') continue;
    const web = (chunk as Record<string, unknown>).web as
      | Record<string, unknown>
      | undefined;
    if (!web || typeof web.uri !== 'string') continue;

    const uri = web.uri;
    const title =
      typeof web.title === 'string' && web.title.trim() ? web.title.trim() : uri;
    let domain = 'web';
    try {
      domain = new URL(uri).hostname.replace(/^www\./, '');
    } catch {
      domain = 'fonte';
    }

    const ytId = extractYouTubeVideoIdFromUrl(uri);
    const cleanYtTitle = title.replace(/\s*-\s*YouTube$/i, '');
    if (
      ytId &&
      !seenYt.has(ytId) &&
      isLikelyBrazilianPortugueseVideo(cleanYtTitle)
    ) {
      seenYt.add(ytId);
      youtubeFromGrounding.push(
        buildYouTubeItem({
          id: ytId,
          title: cleanYtTitle,
          channel: 'YouTube Brasil',
          duration: 'Vídeo',
        })
      );
    }

    if (!seenUrls.has(uri)) {
      seenUrls.add(uri);
      sources.push({ title, url: uri, domain });
    }
  }

  return {
    sources: sources.slice(0, 6),
    youtubeFromGrounding: youtubeFromGrounding.slice(0, 3),
  };
}

export function extractWikimediaImages(
  apiJson: unknown,
  limit = 3
): ReferenceImageItem[] {
  if (!apiJson || typeof apiJson !== 'object') return [];
  const query = (apiJson as Record<string, unknown>).query as
    | Record<string, unknown>
    | undefined;
  const pages = query?.pages as Record<string, Record<string, unknown>> | undefined;
  if (!pages) return [];

  const items: ReferenceImageItem[] = [];

  for (const page of Object.values(pages)) {
    const title =
      typeof page.title === 'string'
        ? page.title.replace(/^File:/i, '').replace(/\.[^.]+$/, '')
        : 'Referência visual';
    const imageinfo = Array.isArray(page.imageinfo)
      ? (page.imageinfo[0] as Record<string, unknown> | undefined)
      : undefined;
    if (!imageinfo) continue;

    const thumbUrl =
      typeof imageinfo.thumburl === 'string'
        ? imageinfo.thumburl
        : typeof imageinfo.url === 'string'
          ? imageinfo.url
          : '';
    const descUrl =
      typeof imageinfo.descriptionurl === 'string'
        ? imageinfo.descriptionurl
        : thumbUrl;
    if (!thumbUrl || !isAllowedMediaProxyUrl(thumbUrl)) continue;
    const lowerUrl = thumbUrl.toLowerCase();
    if (
      lowerUrl.endsWith('.djvu') ||
      lowerUrl.endsWith('.tiff') ||
      lowerUrl.endsWith('.pdf') ||
      lowerUrl.endsWith('.webm') ||
      lowerUrl.endsWith('.ogv')
    ) {
      continue;
    }

    const extmetadata = imageinfo.extmetadata as
      | Record<string, { value?: string }>
      | undefined;
    const rawDesc =
      extmetadata?.ImageDescription?.value || extmetadata?.ObjectName?.value || '';
    const cleanDesc = rawDesc
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);
    const artist = (extmetadata?.Artist?.value || 'Wikimedia Commons')
      .replace(/<[^>]+>/g, '')
      .trim()
      .slice(0, 50);

    items.push({
      id: String(page.pageid ?? items.length),
      title: title.replace(/_/g, ' ').slice(0, 72),
      description: cleanDesc || 'Ilustração educativa de referência',
      imageUrl: `/api/media/proxy?url=${encodeURIComponent(thumbUrl)}`,
      sourceUrl: descUrl,
      attribution: artist || 'Wikimedia Commons',
    });

    if (items.length >= limit) break;
  }

  return items;
}

export async function searchYouTubeEducational(
  query: string,
  limit = 3
): Promise<YouTubeVideoItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const ptQuery = /\b(portugu[eê]s|pt-?br|brasil)\b/i.test(trimmed)
    ? trimmed
    : `${trimmed} em português Brasil`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(ptQuery)}&hl=pt&gl=BR&lr=lang_pt`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const candidates = extractYouTubeVideosFromHtml(html, limit * 6, {
      allowFallbackPlaceholders: false,
    });
    return candidates
      .filter((video) => isLikelyBrazilianPortugueseVideo(video.title, video.channel))
      .slice(0, limit);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchWikimediaEducationalImages(
  query: string,
  limit = 3
): Promise<ReferenceImageItem[]> {
  if (!query.trim()) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${limit + 5}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=720&format=json&origin=*`;
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ElevaStudyMentor/1.0 (educational study app)',
      },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return extractWikimediaImages(json, limit);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchWikipediaVerifiedSources(
  query: string,
  limit = 3
): Promise<VerifiedSource[]> {
  if (!query.trim()) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = `https://pt.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=${limit}&namespace=0&format=json&origin=*`;
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ElevaStudyMentor/1.0 (educational study app)',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as [string, string[], string[], string[]];
    const titles = Array.isArray(data?.[1]) ? data[1] : [];
    const urls = Array.isArray(data?.[3]) ? data[3] : [];
    const results: VerifiedSource[] = [];
    for (let i = 0; i < Math.min(titles.length, urls.length); i++) {
      if (urls[i]) {
        results.push({
          title: `${titles[i]} — Wikipédia`,
          url: urls[i],
          domain: 'pt.wikipedia.org',
        });
      }
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
