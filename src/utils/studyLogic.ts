import type {
  AttachmentKind,
  CodeArtifact,
  LearningModeId,
  ResponseDepth,
  StudyMessage,
  StudyNotebook,
} from '../types/study';

export interface LearningModeConfig {
  id: LearningModeId;
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
}

export const LEARNING_MODES: LearningModeConfig[] = [
  {
    id: 'mentor',
    label: 'Mentor Completo',
    shortLabel: 'Mentor',
    description: 'Explicação humana profunda com analogias, vídeos e fontes verificadas.',
    placeholder: 'Pergunte qualquer coisa, cole um link, tire foto ou solte PDFs e códigos...',
  },
  {
    id: 'socratic',
    label: 'Tutor Socrático',
    shortLabel: 'Socrático',
    description: 'Ensina passo a passo com perguntas-guia e dicas sem entregar a resposta pronta.',
    placeholder: 'Conte o que está tentando resolver e vamos construir o raciocínio juntos...',
  },
  {
    id: 'conversation',
    label: 'Modo Conversa',
    shortLabel: 'Conversa',
    description: 'Diálogo livre, natural e dinâmico para trocar ideias e tirar dúvidas na hora.',
    placeholder: 'Converse naturalmente sobre qualquer matéria, ideia ou dúvida do dia...',
  },
  {
    id: 'feynman',
    label: 'Modo Feynman',
    shortLabel: 'Feynman',
    description: 'Zero jargão: explica até o tema mais difícil como uma conversa clara.',
    placeholder: 'Qual tema parece impossível de entender? Vou tornar cristalino...',
  },
  {
    id: 'code',
    label: 'Engenharia & Código',
    shortLabel: 'Código',
    description: 'Arquitetura, algoritmos, depuração complexa e código executável ao vivo.',
    placeholder: 'Cole seu código, erro, algoritmo ou desafio de engenharia...',
  },
  {
    id: 'practice',
    label: 'Prática & Simulado',
    shortLabel: 'Prática',
    description: 'Exercícios guiados, provas e correção passo a passo com dicas.',
    placeholder: 'Diga o assunto da prova ou envie a lista de exercícios...',
  },
  {
    id: 'summary',
    label: 'Resumo de Material',
    shortLabel: 'Resumo',
    description: 'Transforma PDFs extensos, aulas e artigos em mapas mentais e fichas.',
    placeholder: 'Envie PDFs, fotos, links ou cole um texto longo para destilar o essencial...',
  },
];

export interface ResponseDepthConfig {
  id: ResponseDepth;
  label: string;
  description: string;
}

export const RESPONSE_DEPTHS: ResponseDepthConfig[] = [
  {
    id: 'essencial',
    label: 'Essencial',
    description: 'Direto ao ponto em blocos curtos para revisão rápida.',
  },
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    description: 'Intuição clara, exemplo prático e estrutura didática.',
  },
  {
    id: 'aprofundado',
    label: 'Aprofundado',
    description: 'Detalhamento completo, nuances, provas e casos de borda.',
  },
];

const CODE_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'java', 'cpp', 'cc', 'c', 'h', 'hpp',
  'cs', 'go', 'rs', 'rb', 'php', 'swift', 'kt', 'kts', 'scala', 'r', 'sql', 'sh', 'bash',
  'html', 'htm', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'astro', 'json', 'yaml',
  'yml', 'toml', 'xml', 'graphql', 'prisma', 'dockerfile', 'makefile',
]);

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'rst', 'tex', 'log', 'env', 'ini', 'conf', 'srt', 'vtt',
]);

const SPREADSHEET_EXTENSIONS = new Set(['csv', 'tsv', 'xlsx', 'xls', 'ods']);

export function getFileExtension(fileName: string): string {
  const base = fileName.trim().toLowerCase();
  const lastDot = base.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === base.length - 1) {
    return base;
  }
  return base.slice(lastDot + 1);
}

export function classifyAttachment(mimeType: string, fileName: string): AttachmentKind {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)) {
    return 'audio';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext)) {
    return 'video';
  }
  if (SPREADSHEET_EXTENSIONS.has(ext) || mime.includes('csv') || mime.includes('spreadsheet')) {
    return 'spreadsheet';
  }
  if (CODE_EXTENSIONS.has(ext) || mime.includes('javascript') || mime.includes('typescript') || mime.includes('json') || mime.includes('xml')) {
    return 'code';
  }
  if (TEXT_EXTENSIONS.has(ext) || mime.startsWith('text/')) {
    return 'text';
  }
  return 'other';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatPomodoroTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMessageTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function shouldShowScrollToBottom(
  scrollHeight: number,
  scrollTop: number,
  clientHeight: number,
  thresholdPx = 160
): boolean {
  if (
    !Number.isFinite(scrollHeight) ||
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(clientHeight)
  ) {
    return false;
  }
  const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
  return distanceFromBottom > thresholdPx;
}

export function cycleResponseDepth(current: ResponseDepth): ResponseDepth {
  const index = RESPONSE_DEPTHS.findIndex((d) => d.id === current);
  if (index === -1) return 'equilibrado';
  return RESPONSE_DEPTHS[(index + 1) % RESPONSE_DEPTHS.length].id;
}

export function isTextReadableFile(mimeType: string, fileName: string): boolean {
  const kind = classifyAttachment(mimeType, fileName);
  return kind === 'code' || kind === 'text' || kind === 'spreadsheet';
}

export function extractCodeArtifacts(markdown: string, messageId = 'msg'): CodeArtifact[] {
  if (!markdown) return [];
  const artifacts: CodeArtifact[] = [];
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = regex.exec(markdown)) !== null) {
    const rawLang = (match[1] || 'text').toLowerCase();
    const code = match[2].trim();
    if (!code) continue;

    const isHtml = rawLang === 'html' || rawLang === 'htm';
    const isSvg = rawLang === 'svg' || (rawLang === 'xml' && code.includes('<svg'));
    const isJs = rawLang === 'js' || rawLang === 'javascript';
    const isPreviewable = isHtml || isSvg || isJs;

    artifacts.push({
      id: `${messageId}-artifact-${index}`,
      language: rawLang || 'texto',
      title: isSvg
        ? 'Diagrama Visual SVG'
        : isHtml
          ? 'Protótipo Interativo HTML'
          : isJs
            ? 'Script JavaScript Ao Vivo'
            : `Bloco ${rawLang.toUpperCase()}`,
      code,
      isPreviewable,
    });
    index += 1;
  }

  return artifacts;
}

export interface ParsedSearchHints {
  cleanText: string;
  youtubeQuery: string | null;
  imageQuery: string | null;
  suggestions: string[];
}

export function stripAndParseMetaBlocks(rawText: string): ParsedSearchHints {
  if (!rawText) {
    return { cleanText: '', youtubeQuery: null, imageQuery: null, suggestions: [] };
  }

  let cleanText = rawText;
  let youtubeQuery: string | null = null;
  let imageQuery: string | null = null;
  const suggestions: string[] = [];

  const mediaMatch = cleanText.match(/\[\[RECURSOS_VISUAIS:\s*([^\]]+)\]\]/i);
  if (mediaMatch) {
    const inner = mediaMatch[1];
    const ytMatch = inner.match(/youtube\s*=\s*"([^"]+)"/i);
    const imgMatch = inner.match(/imagem\s*=\s*"([^"]+)"/i);
    if (ytMatch) youtubeQuery = ytMatch[1].trim();
    if (imgMatch) imageQuery = imgMatch[1].trim();
    cleanText = cleanText.replace(mediaMatch[0], '');
  }

  const sugMatch = cleanText.match(/\[\[PROXIMOS_PASSOS:\s*([^\]]+)\]\]/i);
  if (sugMatch) {
    const parts = sugMatch[1]
      .split('|')
      .map((s) => s.replace(/^["'\s]+|["'\s]+$/g, '').trim())
      .filter(Boolean);
    suggestions.push(...parts.slice(0, 3));
    cleanText = cleanText.replace(sugMatch[0], '');
  }

  // Strip incomplete trailing meta marker while streaming
  cleanText = cleanText.replace(/\[\[(RECURSOS_VISUAIS|PROXIMOS_PASSOS)[^\]]*$/i, '');

  return {
    cleanText: cleanText.trimEnd(),
    youtubeQuery,
    imageQuery,
    suggestions,
  };
}

export function buildContextWindow(
  messages: StudyMessage[],
  maxRecentMessages = 16,
  notebookNotes?: string
): Array<{ role: 'user' | 'model'; text: string }> {
  const valid = messages.filter((m) => !m.isError && m.content.trim().length > 0);
  const notesPrefix = notebookNotes?.trim()
    ? [
        {
          role: 'user' as const,
          text: `[Anotações pessoais do estudante neste caderno]\n${notebookNotes.trim().slice(0, 1200)}`,
        },
      ]
    : [];

  if (valid.length <= maxRecentMessages) {
    return [
      ...notesPrefix,
      ...valid.map((m) => ({
        role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
        text: m.content,
      })),
    ];
  }

  const older = valid.slice(0, valid.length - maxRecentMessages);
  const recent = valid.slice(valid.length - maxRecentMessages);

  const olderSummaryLines = older.map((m) => {
    const prefix = m.role === 'user' ? 'Estudante' : 'Mentor';
    const compact = m.content.replace(/\s+/g, ' ').slice(0, 220);
    return `- ${prefix}: ${compact}${m.content.length > 220 ? '...' : ''}`;
  });

  const summaryMessage = {
    role: 'user' as const,
    text: `[Resumo automático das mensagens anteriores desta conversa ilimitada para continuidade]\n${olderSummaryLines.join('\n')}`,
  };

  return [
    ...notesPrefix,
    summaryMessage,
    ...recent.map((m) => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: m.content,
    })),
  ];
}

export function deriveNotebookTitle(firstPrompt: string, attachments?: Array<{ name: string }>): string {
  const cleaned = firstPrompt.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length >= 4) {
    return cleaned.length > 52 ? `${cleaned.slice(0, 49).trim()}...` : cleaned;
  }
  if (attachments && attachments.length > 0) {
    return `Estudo: ${attachments[0].name}`;
  }
  return 'Novo Estudo';
}

const SUBJECT_RULES: Array<{ subject: string; keywords: RegExp }> = [
  {
    subject: 'Engenharia & Código',
    keywords: /\b(algoritmo|grafo|bfs|dfs|typescript|javascript|python|react|api|sql|código|bug|função|big-o|recursão|html|css|banco de dados|programação)\b/i,
  },
  {
    subject: 'Matemática',
    keywords: /\b(derivada|integral|cálculo|equação|matriz|logaritmo|geometria|trigonometria|probabilidade|estatística|álgebra|função quadrática|bhaskara|limite)\b/i,
  },
  {
    subject: 'Física & Astrofísica',
    keywords: /\b(buraco negro|relatividade|física|quântica|newton|termodinâmica|cinemática|eletromagnetismo|gravidade|óptica|velocidade da luz|energia cinética)\b/i,
  },
  {
    subject: 'Biologia',
    keywords: /\b(fotossíntese|célula|mitose|meiose|dna|rna|genética|ecologia|evolução|sistema nervoso|cloroplasto|respiração celular|biologia)\b/i,
  },
  {
    subject: 'Química',
    keywords: /\b(química|molécula|átomo|ligação covalente|estequiometria|ph|ácido|base|reação|tabela periódica|orgânica|oxirredução)\b/i,
  },
  {
    subject: 'Redação & Linguagens',
    keywords: /\b(redação|enem|argumentação|tese|dissertativa|gramática|crase|literatura|sintaxe|texto|inglês|espanhol|interpretação)\b/i,
  },
  {
    subject: 'História & Humanas',
    keywords: /\b(história|revolução|guerra|geografia|filosofia|sociologia|constituição|idade média|república|iluminismo|brasil colônia)\b/i,
  },
];

export function inferNotebookSubject(
  prompt: string,
  mode: LearningModeId = 'mentor',
  fallback = 'Estudo Geral'
): string {
  const normalized = prompt.trim();
  if (normalized) {
    for (const rule of SUBJECT_RULES) {
      if (rule.keywords.test(normalized)) {
        return rule.subject;
      }
    }
  }
  if (mode === 'code') return 'Engenharia & Código';
  return fallback;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  interactions: number;
}

export interface StudyStatsSummary {
  totalNotebooks: number;
  totalQuestions: number;
  totalMaterials: number;
  totalVideosWatched: number;
  totalQuizzesCompleted: number;
  quizAnsweredCount: number;
  quizCorrectCount: number;
  quizAccuracyPercent: number;
  totalFlashcards: number;
  masteredFlashcards: number;
  totalFocusMinutes: number;
  dailyActivity: DailyActivityPoint[];
  modeBreakdown: Record<LearningModeId, number>;
}

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function computeStudyStats(
  notebooks: StudyNotebook[],
  referenceNowMs = Date.now()
): StudyStatsSummary {
  const modeBreakdown: Record<LearningModeId, number> = {
    mentor: 0,
    socratic: 0,
    conversation: 0,
    feynman: 0,
    code: 0,
    practice: 0,
    summary: 0,
  };

  let totalQuestions = 0;
  let totalMaterials = 0;
  let totalVideosWatched = 0;
  let totalQuizzesCompleted = 0;
  let quizAnsweredCount = 0;
  let quizCorrectCount = 0;
  let totalFlashcards = 0;
  let masteredFlashcards = 0;
  let totalFocusMinutes = 0;

  const dayCounts = new Map<string, number>();
  const dailyActivity: DailyActivityPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(referenceNowMs - offset * 86400_000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    dayCounts.set(key, 0);
    dailyActivity.push({
      dateKey: key,
      label: WEEKDAY_SHORT[d.getDay()],
      interactions: 0,
    });
  }

  for (const nb of notebooks) {
    if (modeBreakdown[nb.mode] !== undefined) {
      modeBreakdown[nb.mode] += 1;
    }
    totalVideosWatched += nb.watchedVideoIds.length;
    totalQuizzesCompleted += nb.completedQuizIds.length;
    totalFocusMinutes += Math.max(0, nb.focusMinutes ?? 0);

    for (const msg of nb.messages) {
      const msgDate = new Date(msg.createdAt || nb.updatedAt);
      const msgKey = `${msgDate.getFullYear()}-${String(msgDate.getMonth() + 1).padStart(2, '0')}-${String(msgDate.getDate()).padStart(2, '0')}`;
      if (dayCounts.has(msgKey)) {
        dayCounts.set(msgKey, (dayCounts.get(msgKey) ?? 0) + 1);
      }

      if (msg.role === 'user') {
        totalQuestions += 1;
        totalMaterials += msg.attachments?.length ?? 0;
      }

      if (msg.quiz && msg.quizAnswers) {
        for (const q of msg.quiz) {
          const picked = msg.quizAnswers[q.id];
          if (typeof picked === 'number') {
            quizAnsweredCount += 1;
            if (picked === q.correctIndex) {
              quizCorrectCount += 1;
            }
          }
        }
      }

      if (msg.flashcards && msg.flashcards.length > 0) {
        totalFlashcards += msg.flashcards.length;
        if (msg.flashcardRatings) {
          for (const card of msg.flashcards) {
            const rating = msg.flashcardRatings[card.id];
            if (rating === 'easy' || rating === 'good') {
              masteredFlashcards += 1;
            }
          }
        }
      }
    }
  }

  for (const point of dailyActivity) {
    point.interactions = dayCounts.get(point.dateKey) ?? 0;
  }

  const quizAccuracyPercent =
    quizAnsweredCount > 0
      ? Math.round((quizCorrectCount / quizAnsweredCount) * 100)
      : 0;

  return {
    totalNotebooks: notebooks.length,
    totalQuestions,
    totalMaterials,
    totalVideosWatched,
    totalQuizzesCompleted,
    quizAnsweredCount,
    quizCorrectCount,
    quizAccuracyPercent,
    totalFlashcards,
    masteredFlashcards,
    totalFocusMinutes,
    dailyActivity,
    modeBreakdown,
  };
}

export function exportNotebookToMarkdown(notebook: StudyNotebook): string {
  const header = [
    `# ${notebook.title}`,
    `Área: ${notebook.subject} · Modo: ${notebook.mode}`,
    `Atualizado em: ${new Date(notebook.updatedAt).toLocaleString('pt-BR')}`,
    '',
    '---',
    '',
  ];

  const body = notebook.messages.map((m) => {
    const who = m.role === 'user' ? '### Você' : '### Mentor Eleva';
    const files = m.attachments?.length
      ? `\n_Anexos: ${m.attachments.map((a) => a.name).join(', ')}_\n`
      : '';
    const cards = m.flashcards?.length
      ? `\n\n#### Flashcards (${m.flashcards.length})\n` +
        m.flashcards.map((c) => `- **${c.front}**: ${c.back}`).join('\n')
      : '';
    return `${who}${files}\n\n${m.content}${cards}\n`;
  });

  const notes = notebook.notes.trim()
    ? ['---', '', '### Minhas Anotações', '', notebook.notes]
    : [];

  return [...header, ...body, ...notes].join('\n');
}
