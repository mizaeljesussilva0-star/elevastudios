export type HighlightColorId = 'amarelo' | 'verde' | 'azul' | 'rosa' | 'roxo';

export interface TextHighlight {
  id: string;
  text: string;
  color: HighlightColorId;
  createdAt: number;
}

export interface HighlightColorConfig {
  id: HighlightColorId;
  label: string;
  meaning: string;
  swatchClass: string;
  markClass: string;
}

export const HIGHLIGHT_COLORS: HighlightColorConfig[] = [
  {
    id: 'amarelo',
    label: 'Amarelo',
    meaning: 'Conceito-chave',
    swatchClass: 'bg-amber-300 border-amber-400',
    markClass:
      'rounded-[4px] bg-amber-200/90 px-0.5 text-slate-950 dark:bg-amber-400/35 dark:text-amber-50',
  },
  {
    id: 'verde',
    label: 'Verde',
    meaning: 'Exemplo prático',
    swatchClass: 'bg-emerald-300 border-emerald-400',
    markClass:
      'rounded-[4px] bg-emerald-200/85 px-0.5 text-slate-950 dark:bg-emerald-400/30 dark:text-emerald-50',
  },
  {
    id: 'azul',
    label: 'Azul',
    meaning: 'Fórmula & regra',
    swatchClass: 'bg-sky-300 border-sky-400',
    markClass:
      'rounded-[4px] bg-sky-200/85 px-0.5 text-slate-950 dark:bg-sky-400/30 dark:text-sky-50',
  },
  {
    id: 'rosa',
    label: 'Rosa',
    meaning: 'Atenção & erro comum',
    swatchClass: 'bg-pink-300 border-pink-400',
    markClass:
      'rounded-[4px] bg-pink-200/85 px-0.5 text-slate-950 dark:bg-pink-400/30 dark:text-pink-50',
  },
  {
    id: 'roxo',
    label: 'Roxo',
    meaning: 'Revisar depois',
    swatchClass: 'bg-violet-300 border-violet-400',
    markClass:
      'rounded-[4px] bg-violet-200/85 px-0.5 text-slate-950 dark:bg-violet-400/35 dark:text-violet-50',
  },
];

export function getHighlightColorConfig(color: HighlightColorId): HighlightColorConfig {
  return HIGHLIGHT_COLORS.find((c) => c.id === color) ?? HIGHLIGHT_COLORS[0];
}

export function normalizeHighlightText(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length < 2) return '';
  return collapsed.slice(0, 260);
}

export function addHighlightItem(
  existing: TextHighlight[],
  rawText: string,
  color: HighlightColorId
): TextHighlight[] {
  const normalized = normalizeHighlightText(rawText);
  if (!normalized) return existing;

  const lower = normalized.toLowerCase();
  const idx = existing.findIndex((h) => h.text.toLowerCase() === lower);
  if (idx >= 0) {
    return existing.map((h, i) =>
      i === idx ? { ...h, color, createdAt: Date.now() } : h
    );
  }

  return [
    ...existing,
    {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: normalized,
      color,
      createdAt: Date.now(),
    },
  ];
}

export function removeHighlightItem(
  existing: TextHighlight[],
  highlightId: string
): TextHighlight[] {
  return existing.filter((h) => h.id !== highlightId);
}

export interface HighlightSegment {
  text: string;
  highlight?: TextHighlight;
}

export function splitTextByHighlights(
  sourceText: string,
  highlights: TextHighlight[]
): HighlightSegment[] {
  if (!sourceText || highlights.length === 0) {
    return [{ text: sourceText }];
  }

  // Sort longest match first so longer highlighted phrases take precedence
  const ordered = [...highlights]
    .filter((h) => h.text.trim().length >= 2)
    .sort((a, b) => b.text.length - a.text.length);

  if (ordered.length === 0) {
    return [{ text: sourceText }];
  }

  const lowerSource = sourceText.toLowerCase();
  const matches: Array<{ start: number; end: number; highlight: TextHighlight }> = [];

  for (const hl of ordered) {
    const needle = hl.text.toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lowerSource.length) {
      const foundAt = lowerSource.indexOf(needle, searchFrom);
      if (foundAt === -1) break;
      const foundEnd = foundAt + needle.length;
      const overlaps = matches.some(
        (m) => !(foundEnd <= m.start || foundAt >= m.end)
      );
      if (!overlaps) {
        matches.push({ start: foundAt, end: foundEnd, highlight: hl });
      }
      searchFrom = foundEnd;
    }
  }

  if (matches.length === 0) {
    return [{ text: sourceText }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ text: sourceText.slice(cursor, match.start) });
    }
    segments.push({
      text: sourceText.slice(match.start, match.end),
      highlight: match.highlight,
    });
    cursor = match.end;
  }
  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }

  return segments;
}

export interface ComposerMetrics {
  isTyping: boolean;
  lineCount: number;
  charCount: number;
  currentLineText: string;
}

export function computeComposerMetrics(prompt: string): ComposerMetrics {
  const charCount = prompt.length;
  const isTyping = prompt.trim().length > 0;
  const lines = prompt.split('\n');
  const lineCount = Math.max(1, lines.length);
  const currentLineText = lines[lines.length - 1] ?? '';
  return {
    isTyping,
    lineCount,
    charCount,
    currentLineText,
  };
}
