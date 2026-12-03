import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileEdit,
  HelpCircle,
  Layers,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import type {
  CodeArtifact,
  FlashcardItem,
  FlashcardRating,
  StudioDrawerTab,
  YouTubeVideoItem,
} from '../types/study';
import { formatPomodoroTime } from '../utils/studyLogic';
import { MarkdownRenderer } from './MarkdownRenderer';

export interface StudioFlashcardEntry {
  messageId: string;
  card: FlashcardItem;
  rating?: FlashcardRating;
}

interface StudioDrawerProps {
  isOpen: boolean;
  activeTab: StudioDrawerTab;
  activeVideo: YouTubeVideoItem | null;
  availableVideos?: YouTubeVideoItem[];
  activeArtifact: CodeArtifact | null;
  availableArtifacts?: CodeArtifact[];
  flashcards?: StudioFlashcardEntry[];
  isGeneratingFlashcards?: boolean;
  notes: string;
  notebookTitle: string;
  notebookFocusMinutes?: number;
  onClose: () => void;
  onSelectTab: (tab: StudioDrawerTab) => void;
  onSelectVideo?: (video: YouTubeVideoItem) => void;
  onSelectArtifact?: (artifact: CodeArtifact) => void;
  onNotesChange: (val: string) => void;
  onExportMarkdown: () => void;
  onAskAboutVideo: (video: YouTubeVideoItem) => void;
  onRateFlashcard?: (messageId: string, cardId: string, rating: FlashcardRating) => void;
  onGenerateFlashcardsFromLatest?: () => void;
  onCompleteFocusMinutes?: (minutes: number) => void;
}

function escapeHtmlSafe(str: string): string {
  return str
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

function buildSandboxHtml(artifact: CodeArtifact): string {
  const lang = artifact.language.toLowerCase();

  if (lang === 'svg' || artifact.code.trim().startsWith('<svg')) {
    const cleaned = artifact.code.replace(/<script[\s\S]*?<\/script>/gi, '');
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 20px;
    min-height: 100vh;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffffff;
    font-family: system-ui, sans-serif;
  }
  svg { max-width: 100%; height: auto; }
</style>
</head>
<body>${cleaned}</body>
</html>`;
  }

  if (lang === 'js' || lang === 'javascript') {
    const safeUserCode = JSON.stringify(artifact.code);
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body {
    margin: 0;
    padding: 14px;
    background: #0f172a;
    color: #e2e8f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12.5px;
    line-height: 1.55;
  }
  .header {
    font-size: 11px;
    color: #94a3b8;
    border-bottom: 1px solid #1e293b;
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .line {
    padding: 4px 0;
    border-bottom: 1px solid rgba(30,41,59,0.55);
    white-space: pre-wrap;
    word-break: break-word;
  }
  .err { color: #fda4af; }
  .warn { color: #fcd34d; }
  .empty { color: #94a3b8; font-style: italic; }
</style>
</head>
<body>
  <div class="header">Saída do console JavaScript</div>
  <div id="out"></div>
  <script>
    (function(){
      var out = document.getElementById('out');
      var count = 0;
      function append(cls, args) {
        count++;
        var div = document.createElement('div');
        div.className = 'line ' + (cls || '');
        div.textContent = args.map(function(v) {
          if (typeof v === 'object' && v !== null) {
            try { return JSON.stringify(v, null, 2); } catch(e) { return String(v); }
          }
          return String(v);
        }).join(' ');
        out.appendChild(div);
      }
      console.log = function() { append('', Array.prototype.slice.call(arguments)); };
      console.info = function() { append('', Array.prototype.slice.call(arguments)); };
      console.warn = function() { append('warn', Array.prototype.slice.call(arguments)); };
      console.error = function() { append('err', Array.prototype.slice.call(arguments)); };
      try {
        var result = (0, eval)(${safeUserCode});
        if (result !== undefined) {
          append('', ['↳ Retorno:', result]);
        }
        if (count === 0) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Código executado sem erros (nenhuma saída no console).';
          out.appendChild(empty);
        }
      } catch (err) {
        append('err', ['Erro:', err && err.message ? err.message : String(err)]);
      }
    })();
  </script>
</body>
</html>`;
  }

  if (artifact.code.toLowerCase().includes('<html')) {
    return artifact.code;
  }

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { margin: 16px; font-family: system-ui, sans-serif; color: #0f172a; }
</style>
</head>
<body>${escapeHtmlSafe(artifact.code).replace(/\\u003c/g, '<').replace(/\\u003e/g, '>')}</body>
</html>`;
}

const RATING_LABEL: Record<FlashcardRating, string> = {
  hard: 'Rever',
  good: 'Bom',
  easy: 'Fácil',
};

export const StudioDrawer: React.FC<StudioDrawerProps> = ({
  isOpen,
  activeTab,
  activeVideo,
  availableVideos = [],
  activeArtifact,
  availableArtifacts = [],
  flashcards = [],
  isGeneratingFlashcards = false,
  notes,
  notebookTitle,
  notebookFocusMinutes = 0,
  onClose,
  onSelectTab,
  onSelectVideo,
  onSelectArtifact,
  onNotesChange,
  onExportMarkdown,
  onAskAboutVideo,
  onRateFlashcard,
  onGenerateFlashcardsFromLatest,
  onCompleteFocusMinutes,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [notesMode, setNotesMode] = useState<'edit' | 'preview'>('edit');

  // Flashcards deck state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Pomodoro state
  const [focusPreset, setFocusPreset] = useState<25 | 50>(25);
  const [timerPhase, setTimerPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (timerPhase === 'focus') {
            onCompleteFocusMinutes?.(focusPreset);
            setTimerPhase('break');
            return (focusPreset === 25 ? 5 : 10) * 60;
          }
          setTimerPhase('focus');
          return focusPreset * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerPhase, focusPreset, onCompleteFocusMinutes]);

  const notesMetrics = useMemo(() => {
    const trimmed = notes.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return { words, chars: notes.length };
  }, [notes]);

  const masteredCount = useMemo(
    () =>
      flashcards.filter(
        (entry) => entry.rating === 'good' || entry.rating === 'easy'
      ).length,
    [flashcards]
  );

  if (!isOpen) return null;

  const safeCardIndex =
    flashcards.length > 0 ? Math.min(cardIndex, flashcards.length - 1) : 0;
  const currentEntry = flashcards[safeCardIndex];

  const handleCopyArtifact = async () => {
    if (!activeArtifact) return;
    try {
      await navigator.clipboard.writeText(activeArtifact.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleDownloadArtifact = () => {
    if (!activeArtifact) return;
    const ext =
      activeArtifact.language === 'svg'
        ? 'svg'
        : activeArtifact.language === 'js' || activeArtifact.language === 'javascript'
          ? 'js'
          : 'html';
    const blob = new Blob([activeArtifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eleva-sandbox.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const appendNoteSnippet = (snippet: string) => {
    const prefix = notes.trim().length > 0 ? `${notes.trimEnd()}\n\n` : '';
    onNotesChange(`${prefix}${snippet}`);
    setNotesMode('edit');
  };

  const selectFocusPreset = (mins: 25 | 50) => {
    setTimerRunning(false);
    setFocusPreset(mins);
    setTimerPhase('focus');
    setSecondsLeft(mins * 60);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs lg:static lg:z-auto lg:block lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
      onClick={onClose}
    >
      <aside
        aria-label="Estúdio interativo de aprendizado"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl lg:h-full lg:max-h-none lg:w-[400px] lg:max-w-none lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l lg:shadow-none xl:w-[430px] shrink-0 dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Drawer Header with 4 Compact Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <div
            role="tablist"
            aria-label="Abas do Estúdio"
            className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-full bg-slate-100 p-0.5 dark:bg-slate-800"
          >
            {(
              [
                { id: 'video', label: 'Vídeo', icon: PlayCircle },
                { id: 'sandbox', label: 'Sandbox', icon: Code2 },
                { id: 'notes', label: 'Notas', icon: FileEdit },
                { id: 'flashcards', label: 'Revisão', icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 shrink-0"
            aria-label="Fechar painel do estúdio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {activeTab === 'video' && (
            <div className="space-y-3.5">
              {activeVideo ? (
                <>
                  <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-slate-950 dark:border-slate-800">
                    <div className="aspect-video w-full">
                      <iframe
                        title={activeVideo.title}
                        src={activeVideo.embedUrl}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {activeVideo.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {activeVideo.channel} ·{' '}
                      <span className="tabular-nums">{activeVideo.duration}</span>
                      {activeVideo.views ? ` · ${activeVideo.views}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onAskAboutVideo(activeVideo)}
                      className="accent-bg rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Resumir pontos-chave
                    </button>
                    <a
                      href={activeVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <span>Abrir no YouTube</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </>
              ) : (
                <div className="rounded-[20px] border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
                  <PlayCircle className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Player de Vídeo Integrado
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Toque em "Assistir" em qualquer aula do YouTube recomendada pelo mentor para abrir aqui ao lado.
                  </p>
                </div>
              )}

              {availableVideos.length > 0 && onSelectVideo && (
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Vídeos deste caderno (<span className="tabular-nums">{availableVideos.length}</span>)
                  </p>
                  <div className="space-y-1.5">
                    {availableVideos.map((vid) => {
                      const isCurrent = activeVideo?.id === vid.id;
                      return (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => onSelectVideo(vid)}
                          className={`flex w-full items-center gap-2.5 rounded-2xl border p-2 text-left transition-colors ${
                            isCurrent
                              ? 'accent-bg-soft accent-border'
                              : 'border-slate-200/80 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                          }`}
                        >
                          <PlayCircle className="accent-text h-4 w-4 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11.5px] font-semibold text-slate-900 dark:text-slate-100">
                              {vid.title}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                              {vid.channel} · <span className="tabular-nums">{vid.duration}</span>
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'sandbox' && (
            <div className="flex h-full flex-col gap-3">
              {availableArtifacts.length > 1 && onSelectArtifact && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {availableArtifacts.map((art, idx) => {
                    const isCurrent = activeArtifact?.id === art.id;
                    return (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => onSelectArtifact(art)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          isCurrent
                            ? 'accent-bg accent-border'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {art.language.toUpperCase()} #{idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeArtifact ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {activeArtifact.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Execução isolada ao vivo · {activeArtifact.language.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyArtifact}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        {copiedCode ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadArtifact}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3 w-3" />
                        <span>Baixar</span>
                      </button>
                    </div>
                  </div>
                  <div className="min-h-[340px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800">
                    <iframe
                      title={activeArtifact.title}
                      sandbox="allow-scripts"
                      srcDoc={buildSandboxHtml(activeArtifact)}
                      className="h-full min-h-[340px] w-full bg-white"
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
                  <Code2 className="mx-auto mb-2.5 h-8 w-8 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Sandbox de Código e Diagramas
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Peça ao mentor simulações HTML, scripts JavaScript ou diagramas SVG e clique em "Executar" para testar ao vivo.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Caderno de Anotações
                  </h3>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {notebookTitle}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setNotesMode('edit')}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                        notesMode === 'edit'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <FileEdit className="h-3 w-3" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotesMode('preview')}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                        notesMode === 'preview'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      <span>Visualizar</span>
                    </button>
                  </div>
                </div>
              </div>

              {notesMode === 'edit' ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => appendNoteSnippet('- [ ] Ponto para revisar')}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                    >
                      + Checklist
                    </button>
                    <button
                      type="button"
                      onClick={() => appendNoteSnippet('$$E = mc^2$$')}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                    >
                      + Fórmula
                    </button>
                    <button
                      type="button"
                      onClick={() => appendNoteSnippet('> **Insight:** ')}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                    >
                      + Destaque
                    </button>
                  </div>

                  <label htmlFor="studio-notes-textarea" className="sr-only">
                    Suas anotações deste estudo
                  </label>
                  <textarea
                    id="studio-notes-textarea"
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                    placeholder="Escreva insights, fórmulas em LaTeX ($...$) e checklists em Markdown. Tudo fica salvo automaticamente."
                    className="min-h-[280px] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-400"
                  />
                </>
              ) : (
                <div className="min-h-[280px] flex-1 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  {notes.trim() ? (
                    <MarkdownRenderer content={notes} messageId="studio-notes-preview" />
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Nenhuma anotação escrita ainda. Alterne para "Editar" para começar.
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="tabular-nums">
                  {notesMetrics.words} {notesMetrics.words === 1 ? 'palavra' : 'palavras'} ·{' '}
                  {notesMetrics.chars} caracteres
                </span>
                <button
                  type="button"
                  onClick={onExportMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Exportar .md</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'flashcards' && (
            <div className="space-y-4">
              {/* Interactive Flashcards Section */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Flashcards de Revisão
                    </h3>
                    <p className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {flashcards.length > 0
                        ? `${masteredCount}/${flashcards.length} dominados neste caderno`
                        : 'Memorização ativa com repetição espaçada'}
                    </p>
                  </div>
                  {onGenerateFlashcardsFromLatest && (
                    <button
                      type="button"
                      disabled={isGeneratingFlashcards}
                      onClick={onGenerateFlashcardsFromLatest}
                      className="accent-bg-soft accent-border rounded-full border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {isGeneratingFlashcards ? 'Criando...' : '+ Novos cards'}
                    </button>
                  )}
                </div>

                {flashcards.length > 0 && currentEntry ? (
                  <>
                    <div className="eleva-flip-scene">
                      <button
                        type="button"
                        onClick={() => setCardFlipped((v) => !v)}
                        aria-label={cardFlipped ? 'Ver frente do card' : 'Virar card para ver resposta'}
                        className={`eleva-flip-card min-h-[156px] w-full text-left ${cardFlipped ? 'is-flipped' : ''}`}
                      >
                        <div className="eleva-flip-face flex min-h-[156px] flex-col justify-between rounded-[20px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Pergunta · Toque para virar</span>
                            <span className="tabular-nums">
                              {safeCardIndex + 1}/{flashcards.length}
                            </span>
                          </div>
                          <p className="my-2 text-xs font-semibold leading-relaxed text-slate-900 sm:text-sm dark:text-slate-100">
                            {currentEntry.card.front}
                          </p>
                          {currentEntry.card.hint && showHint ? (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              Dica: {currentEntry.card.hint}
                            </p>
                          ) : (
                            <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                              {currentEntry.rating
                                ? `Marcado: ${RATING_LABEL[currentEntry.rating]}`
                                : 'Tente responder mentalmente antes de virar'}
                            </span>
                          )}
                        </div>

                        <div className="eleva-flip-face eleva-flip-back accent-bg-soft accent-border absolute inset-0 flex min-h-[156px] flex-col justify-between rounded-[20px] border p-4">
                          <div className="flex items-center justify-between text-[11px] font-semibold opacity-80">
                            <span>Resposta</span>
                            <span className="tabular-nums">
                              {safeCardIndex + 1}/{flashcards.length}
                            </span>
                          </div>
                          <p className="my-2 text-xs font-medium leading-relaxed text-slate-900 sm:text-sm dark:text-slate-100">
                            {currentEntry.card.back}
                          </p>
                          <span className="text-[10.5px] opacity-80">
                            Qual foi seu nível de facilidade?
                          </span>
                        </div>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCardFlipped(false);
                            setShowHint(false);
                            setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                          }}
                          aria-label="Card anterior"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardFlipped(false);
                            setShowHint(false);
                            setCardIndex((prev) => (prev + 1) % flashcards.length);
                          }}
                          aria-label="Próximo card"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                        {currentEntry.card.hint && !cardFlipped && (
                          <button
                            type="button"
                            onClick={() => setShowHint((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                          >
                            <HelpCircle className="h-3 w-3" />
                            <span>Dica</span>
                          </button>
                        )}
                      </div>

                      {onRateFlashcard && (
                        <div className="flex items-center gap-1">
                          {(['hard', 'good', 'easy'] as FlashcardRating[]).map((rating) => {
                            const active = currentEntry.rating === rating;
                            return (
                              <button
                                key={rating}
                                type="button"
                                onClick={() => {
                                  onRateFlashcard(
                                    currentEntry.messageId,
                                    currentEntry.card.id,
                                    rating
                                  );
                                  if (safeCardIndex < flashcards.length - 1) {
                                    setTimeout(() => {
                                      setCardFlipped(false);
                                      setShowHint(false);
                                      setCardIndex((prev) => (prev + 1) % flashcards.length);
                                    }, 220);
                                  }
                                }}
                                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                  active
                                    ? 'accent-bg accent-border'
                                    : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                                }`}
                              >
                                {RATING_LABEL[rating]}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-center dark:border-slate-800">
                    <Layers className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Nenhum flashcard neste caderno ainda
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Gere cartões frente e verso a partir de qualquer explicação do mentor.
                    </p>
                  </div>
                )}
              </section>

              {/* Pomodoro Focus Timer Section */}
              <section className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Timer className="accent-text h-4 w-4 shrink-0" />
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Timer de Foco Pomodoro
                    </h3>
                  </div>
                  <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {notebookFocusMinutes} min neste caderno
                  </span>
                </div>

                <div className="rounded-[20px] border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="mb-2 flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectFocusPreset(25)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                        focusPreset === 25
                          ? 'accent-bg'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      25 / 5 min
                    </button>
                    <button
                      type="button"
                      onClick={() => selectFocusPreset(50)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                        focusPreset === 50
                          ? 'accent-bg'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      50 / 10 min
                    </button>
                  </div>

                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {timerPhase === 'focus' ? 'Sessão de Foco Profundo' : 'Pausa para Descanso'}
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {formatPomodoroTime(secondsLeft)}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((v) => !v)}
                      className="accent-bg inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{timerRunning ? 'Pausar' : 'Iniciar foco'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerPhase('focus');
                        setSecondsLeft(focusPreset * 60);
                      }}
                      aria-label="Reiniciar cronômetro"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Resetar</span>
                    </button>
                    {onCompleteFocusMinutes && (
                      <button
                        type="button"
                        onClick={() => onCompleteFocusMinutes(5)}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        +5 min
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
