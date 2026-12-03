import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileText,
  Highlighter,
  Image as ImageIcon,
  Pencil,
  Pin,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttachmentMeta,
  LearningModeId,
  ReferenceImageItem,
  StudyNotebook,
  TextHighlight,
  YouTubeVideoItem,
} from '../types/study';
import {
  LEARNING_MODES,
  computeStudyStats,
  formatFileSize,
} from '../utils/studyLogic';
import { getHighlightColorConfig } from '../utils/highlightLogic';

interface BibliotecaViewProps {
  notebooks: StudyNotebook[];
  highlightsByMessage?: Record<string, TextHighlight[]>;
  onOpenNotebook: (id: string) => void;
  onWatchVideo: (video: YouTubeVideoItem, notebookId: string) => void;
}

type LibraryFilter = 'all' | 'videos' | 'files' | 'images' | 'highlights';

function SafeLibraryThumb({
  src,
  alt,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 px-3 text-center text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
        <ImageIcon className="mb-1 h-5 w-5 opacity-70" />
        <span className="line-clamp-2 text-[11px] font-medium">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
      loading="lazy"
    />
  );
}

export const BibliotecaView: React.FC<BibliotecaViewProps> = ({
  notebooks,
  highlightsByMessage = {},
  onOpenNotebook,
  onWatchVideo,
}) => {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>('all');

  const { files, videos, images, highlights } = useMemo(() => {
    const fileItems: Array<{ file: AttachmentMeta; notebookId: string; notebookTitle: string }> = [];
    const videoItems: Array<{ video: YouTubeVideoItem; notebookId: string; notebookTitle: string }> = [];
    const imageItems: Array<{ image: ReferenceImageItem; notebookId: string }> = [];
    const highlightItems: Array<{
      highlight: TextHighlight;
      notebookId: string;
      notebookTitle: string;
    }> = [];
    const seenVideoIds = new Set<string>();

    for (const nb of notebooks) {
      for (const msg of nb.messages) {
        if (msg.attachments) {
          for (const f of msg.attachments) {
            fileItems.push({ file: f, notebookId: nb.id, notebookTitle: nb.title });
          }
        }
        if (msg.videos) {
          for (const v of msg.videos) {
            if (!seenVideoIds.has(v.id)) {
              seenVideoIds.add(v.id);
              videoItems.push({ video: v, notebookId: nb.id, notebookTitle: nb.title });
            }
          }
        }
        if (msg.images) {
          for (const img of msg.images) {
            imageItems.push({ image: img, notebookId: nb.id });
          }
        }
        const msgHls = highlightsByMessage[msg.id];
        if (msgHls && msgHls.length > 0) {
          for (const hl of msgHls) {
            highlightItems.push({
              highlight: hl,
              notebookId: nb.id,
              notebookTitle: nb.title,
            });
          }
        }
      }
    }

    const q = query.trim().toLowerCase();
    return {
      files: fileItems.filter(
        (x) =>
          !q ||
          x.file.name.toLowerCase().includes(q) ||
          x.notebookTitle.toLowerCase().includes(q)
      ),
      videos: videoItems.filter(
        (x) =>
          !q ||
          x.video.title.toLowerCase().includes(q) ||
          x.video.channel.toLowerCase().includes(q)
      ),
      images: imageItems.filter((x) => !q || x.image.title.toLowerCase().includes(q)),
      highlights: highlightItems.filter(
        (x) =>
          !q ||
          x.highlight.text.toLowerCase().includes(q) ||
          x.notebookTitle.toLowerCase().includes(q)
      ),
    };
  }, [notebooks, highlightsByMessage, query]);

  const filterTabs: Array<{ id: LibraryFilter; label: string; count?: number }> = [
    { id: 'all', label: 'Tudo' },
    { id: 'videos', label: 'Vídeos', count: videos.length },
    { id: 'files', label: 'Arquivos', count: files.length },
    { id: 'images', label: 'Imagens', count: images.length },
    { id: 'highlights', label: 'Grifos', count: highlights.length },
  ];

  const showVideos = activeFilter === 'all' || activeFilter === 'videos';
  const showFiles = activeFilter === 'all' || activeFilter === 'files';
  const showImages = activeFilter === 'all' || activeFilter === 'images';
  const showHighlights = activeFilter === 'all' || activeFilter === 'highlights';

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Biblioteca de Materiais
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Vídeos, arquivos, referências visuais e trechos grifados de todos os seus estudos.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar arquivos, vídeos ou grifos..."
            aria-label="Buscar na biblioteca"
            className="w-full rounded-full border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1 sm:inline-flex dark:bg-slate-900">
        {filterTabs.map((tab) => {
          const active = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="tabular-nums opacity-70"> · {tab.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Videos Section with Real Thumbnails */}
      {showVideos && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Vídeos Recomendados (<span className="tabular-nums">{videos.length}</span>)
          </h2>
          {videos.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum vídeo salvo ainda. Faça uma pergunta no espaço de estudos para o mentor buscar aulas explicativas em tempo real.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map(({ video, notebookId, notebookTitle }) => (
                <div
                  key={video.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-[20px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => onWatchVideo(video, notebookId)}
                    className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                    aria-label={`Assistir ${video.title}`}
                  >
                    <SafeLibraryThumb
                      src={video.thumbnailUrl}
                      alt={video.title}
                      fallbackTitle={video.title}
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 transition-opacity group-hover:bg-slate-950/35">
                      <span className="accent-bg flex h-9 w-9 items-center justify-center rounded-full shadow-sm">
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </span>
                    </div>
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {video.channel} · <span className="tabular-nums">{video.duration}</span>
                      </p>
                      <h3 className="mt-1 line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {video.title}
                      </h3>
                      <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        Caderno: {notebookTitle}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onWatchVideo(video, notebookId)}
                        className="accent-text inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Assistir no estúdio</span>
                      </button>
                      <a
                        href={video.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Highlighted Excerpts Central */}
      {showHighlights && (highlights.length > 0 || activeFilter === 'highlights') && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Central de Grifos (<span className="tabular-nums">{highlights.length}</span>)
          </h2>
          {highlights.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum trecho destacado ainda. Selecione qualquer frase nas respostas do mentor e escolha uma cor no Marca-texto.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {highlights.map(({ highlight, notebookId, notebookTitle }) => {
                const cfg = getHighlightColorConfig(highlight.color);
                return (
                  <div
                    key={highlight.id}
                    className="flex flex-col justify-between rounded-[20px] border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <Highlighter className="h-3 w-3 shrink-0" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {cfg.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{cfg.meaning}</span>
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                        <span className={cfg.markClass}>{highlight.text}</span>
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {notebookTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenNotebook(notebookId)}
                        className="accent-text shrink-0 text-xs font-semibold hover:underline whitespace-nowrap"
                      >
                        Abrir caderno
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Uploaded Files Section */}
      {showFiles && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Arquivos Enviados (<span className="tabular-nums">{files.length}</span>)
          </h2>
          {files.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum arquivo enviado ainda. Arraste PDFs, imagens ou códigos no compositor para analisá-los sem limites.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {files.map(({ file, notebookId, notebookTitle }) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onOpenNotebook(notebookId)}
                  className="flex items-center gap-3 rounded-[20px] border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {file.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">{formatFileSize(file.size)}</span> · {notebookTitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Reference Images Section */}
      {showImages && (images.length > 0 || activeFilter === 'images') && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Referências Visuais (<span className="tabular-nums">{images.length}</span>)
          </h2>
          {images.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhuma imagem educativa salva ainda.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map(({ image, notebookId }, idx) => (
                <button
                  key={`${image.id}-${idx}`}
                  type="button"
                  onClick={() => onOpenNotebook(notebookId)}
                  className="group overflow-hidden rounded-[18px] border border-slate-200 bg-white text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <SafeLibraryThumb
                      src={image.imageUrl}
                      alt={image.title}
                      fallbackTitle={image.title}
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="line-clamp-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {image.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

interface CadernosViewProps {
  notebooks: StudyNotebook[];
  activeNotebookId: string;
  onOpenNotebook: (id: string) => void;
  onCreateNotebook: () => void;
  onDeleteNotebook: (id: string) => void;
  onExportNotebook: (notebook: StudyNotebook) => void;
  onTogglePinNotebook?: (id: string) => void;
  onUpdateNotebookMeta?: (id: string, title: string, subject: string) => void;
}

export const CadernosView: React.FC<CadernosViewProps> = ({
  notebooks,
  activeNotebookId,
  onOpenNotebook,
  onCreateNotebook,
  onDeleteNotebook,
  onExportNotebook,
  onTogglePinNotebook,
  onUpdateNotebookMeta,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | LearningModeId>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubject, setDraftSubject] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notebooks
      .filter((nb) => {
        const matchesMode = filterMode === 'all' || nb.mode === filterMode;
        const matchesSearch =
          !q ||
          nb.title.toLowerCase().includes(q) ||
          nb.subject.toLowerCase().includes(q);
        return matchesMode && matchesSearch;
      })
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;
        return b.updatedAt - a.updatedAt;
      });
  }, [notebooks, filterMode, search]);

  const startEdit = (nb: StudyNotebook) => {
    setEditingId(nb.id);
    setDraftTitle(nb.title);
    setDraftSubject(nb.subject);
  };

  const commitEdit = (id: string) => {
    if (onUpdateNotebookMeta) {
      onUpdateNotebookMeta(id, draftTitle, draftSubject);
    }
    setEditingId(null);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Meus Cadernos de Estudo
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Fixe favoritos, edite títulos e matérias, ou exporte seus estudos em Markdown.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNotebook}
          className="accent-bg inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Criar caderno</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Todos
          </button>
          {LEARNING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setFilterMode(m.id)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterMode === m.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {m.shortLabel}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar cadernos..."
            aria-label="Filtrar cadernos"
            className="w-full rounded-full border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((nb) => {
          const modeInfo = LEARNING_MODES.find((m) => m.id === nb.mode);
          const isCurrent = nb.id === activeNotebookId;
          const isEditing = editingId === nb.id;

          return (
            <div
              key={nb.id}
              className={`flex flex-col justify-between rounded-[22px] border bg-white p-4 transition-colors dark:bg-slate-900 ${
                isCurrent
                  ? 'accent-border'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {nb.pinned ? 'Fixado · ' : ''}
                    {nb.subject} · {modeInfo?.shortLabel ?? 'Mentor'} ·{' '}
                    <span className="tabular-nums">{nb.messages.length} msgs</span>
                    {(nb.focusMinutes ?? 0) > 0 && (
                      <span className="tabular-nums"> · {nb.focusMinutes} min</span>
                    )}
                  </p>
                  {onTogglePinNotebook && (
                    <button
                      type="button"
                      onClick={() => onTogglePinNotebook(nb.id)}
                      aria-label={nb.pinned ? `Desafixar ${nb.title}` : `Fixar ${nb.title}`}
                      className={`rounded-full p-1 transition-colors shrink-0 ${
                        nb.pinned
                          ? 'accent-text bg-slate-100 dark:bg-slate-800'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      aria-label="Título do caderno"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      aria-label="Área ou matéria"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => commitEdit(nb.id)}
                        className="accent-bg inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Check className="h-3 w-3" />
                        <span>Salvar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3 w-3" />
                        <span>Cancelar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="mt-2 line-clamp-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {nb.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {nb.notes.trim()
                        ? nb.notes
                        : nb.messages[0]?.content ||
                          'Caderno pronto para iniciar uma nova jornada de aprendizado.'}
                    </p>
                  </>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenNotebook(nb.id)}
                  className="accent-text inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap"
                >
                  <span>Abrir estudo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <div className="flex items-center gap-1">
                  {onUpdateNotebookMeta && !isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(nb)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      aria-label={`Renomear caderno ${nb.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportNotebook(nb)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    aria-label={`Exportar caderno ${nb.title}`}
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  {notebooks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteNotebook(nb.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      aria-label={`Excluir caderno ${nb.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ProgressoViewProps {
  notebooks: StudyNotebook[];
  onOpenNotebook: (id: string) => void;
}

export const ProgressoView: React.FC<ProgressoViewProps> = ({
  notebooks,
  onOpenNotebook,
}) => {
  const stats = useMemo(() => computeStudyStats(notebooks), [notebooks]);
  const maxDaily = useMemo(
    () => Math.max(1, ...stats.dailyActivity.map((d) => d.interactions)),
    [stats.dailyActivity]
  );

  const metrics = [
    {
      label: 'Cadernos Ativos',
      value: String(stats.totalNotebooks),
      detail: `${stats.totalQuestions} ${stats.totalQuestions === 1 ? 'pergunta enviada' : 'perguntas enviadas'}`,
    },
    {
      label: 'Precisão nos Quizzes',
      value: stats.quizAnsweredCount > 0 ? `${stats.quizAccuracyPercent}%` : '—',
      detail:
        stats.quizAnsweredCount > 0
          ? `${stats.quizCorrectCount}/${stats.quizAnsweredCount} ${stats.quizCorrectCount === 1 ? 'acerto' : 'acertos'}`
          : 'Responda um quiz para medir',
    },
    {
      label: 'Flashcards Dominados',
      value: `${stats.masteredFlashcards}/${stats.totalFlashcards}`,
      detail: 'Cards avaliados como Bom/Fácil',
    },
    {
      label: 'Tempo de Foco',
      value: `${stats.totalFocusMinutes} min`,
      detail: `${stats.totalMaterials} ${stats.totalMaterials === 1 ? 'anexo' : 'anexos'} · ${stats.totalVideosWatched} ${stats.totalVideosWatched === 1 ? 'vídeo' : 'vídeos'}`,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Seu Progresso nos Estudos
        </h1>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          Métricas reais da sua consistência semanal, domínio em quizzes e tempo de foco.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-[22px] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {m.label}
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {m.value}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {m.detail}
            </p>
          </div>
        ))}
      </div>

      {/* 7-Day Consistency Chart + Mode Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Consistência nos Últimos 7 Dias
            </h2>
            <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              Total:{' '}
              {stats.dailyActivity.reduce((acc, d) => acc + d.interactions, 0)}{' '}
              interações
            </span>
          </div>
          <div
            className="mt-5 grid h-36 grid-cols-7 items-end gap-2"
            aria-label="Gráfico de interações dos últimos 7 dias"
          >
            {stats.dailyActivity.map((day) => {
              const heightPct =
                day.interactions > 0
                  ? Math.max(14, Math.round((day.interactions / maxDaily) * 100))
                  : 6;
              return (
                <div
                  key={day.dateKey}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <span className="tabular-nums text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                    {day.interactions}
                  </span>
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-[28px] rounded-t-lg transition-all duration-300 ${
                        day.interactions > 0
                          ? 'accent-bg'
                          : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Distribuição por Estilo de Aprendizado
          </h2>
          <div className="mt-4 space-y-3">
            {LEARNING_MODES.map((mode) => {
              const count = stats.modeBreakdown[mode.id] || 0;
              const pct =
                stats.totalNotebooks > 0
                  ? Math.round((count / stats.totalNotebooks) * 100)
                  : 0;
              return (
                <div key={mode.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {mode.label}
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {count} {count === 1 ? 'caderno' : 'cadernos'} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="accent-bg h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Histórico Recente
        </h2>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {notebooks.slice(0, 6).map((nb) => (
            <div key={nb.id} className="flex items-center justify-between gap-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <BookOpen className="accent-text h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {nb.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {nb.subject} · {new Date(nb.updatedAt).toLocaleDateString('pt-BR')} ·{' '}
                    <span className="tabular-nums">
                      {nb.messages.length}{' '}
                      {nb.messages.length === 1 ? 'interação' : 'interações'}
                    </span>
                    {(nb.focusMinutes ?? 0) > 0 && (
                      <span className="tabular-nums"> · {nb.focusMinutes} min</span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenNotebook(nb.id)}
                className="accent-text shrink-0 text-xs font-semibold hover:underline whitespace-nowrap"
              >
                Continuar
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
