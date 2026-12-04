import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  FileCode2,
  FileText,
  Film,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  ListChecks,
  MessageCircle,
  Mic,
  MicOff,
  Music,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Square,
  Upload,
  X,
} from 'lucide-react';
import type { AttachmentMeta, LearningModeId, ResponseDepth } from '../types/study';
import {
  LEARNING_MODES,
  RESPONSE_DEPTHS,
  classifyAttachment,
  cycleResponseDepth,
  formatFileSize,
} from '../utils/studyLogic';
import { computeComposerMetrics } from '../utils/highlightLogic';

export interface PendingFileItem {
  meta: AttachmentMeta;
  file: File;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
}

interface StudyComposerProps {
  mode: LearningModeId;
  responseDepth: ResponseDepth;
  prompt: string;
  pendingFiles: PendingFileItem[];
  isStreaming: boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onModeChange: (mode: LearningModeId) => void;
  onResponseDepthChange: (depth: ResponseDepth) => void;
  onPromptChange: (val: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveFile: (id: string) => void;
  onSubmit: () => void;
  onStopStreaming: () => void;
}

function AttachmentIcon({ kind }: { kind: AttachmentMeta['kind'] }) {
  switch (kind) {
    case 'image':
      return <ImageIcon className="accent-text h-3.5 w-3.5" />;
    case 'code':
      return <FileCode2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
    case 'audio':
      return <Music className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
    case 'video':
      return <Film className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />;
    default:
      return <FileText className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />;
  }
}

function ModeIcon({ modeId }: { modeId: LearningModeId }) {
  switch (modeId) {
    case 'conversation':
      return <MessageCircle className="accent-text h-3.5 w-3.5 shrink-0" />;
    case 'feynman':
      return <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
    case 'code':
      return <Code2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case 'practice':
      return <ListChecks className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />;
    case 'summary':
      return <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />;
    default:
      return <GraduationCap className="accent-text h-3.5 w-3.5 shrink-0" />;
  }
}

export const StudyComposer: React.FC<StudyComposerProps> = ({
  mode,
  responseDepth,
  prompt,
  pendingFiles,
  isStreaming,
  isCollapsed,
  onToggleCollapse,
  onModeChange,
  onResponseDepthChange,
  onPromptChange,
  onAddFiles,
  onRemoveFile,
  onSubmit,
  onStopStreaming,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const speechRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const promptRef = useRef(prompt);
  promptRef.current = prompt;

  const [isDragging, setIsDragging] = useState(false);
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const activeModeConfig =
    LEARNING_MODES.find((m) => m.id === mode) ?? LEARNING_MODES[0];
  const activeDepthConfig =
    RESPONSE_DEPTHS.find((d) => d.id === responseDepth) ?? RESPONSE_DEPTHS[1];

  const metrics = useMemo(() => computeComposerMetrics(prompt), [prompt]);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as SpeechWindow;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Auto-grow textarea smoothly following every typed line
  useLayoutEffect(() => {
    if (isCollapsed) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 48), 200);
    el.style.height = `${nextHeight}px`;
    if (el.scrollHeight > 200) {
      el.scrollTop = el.scrollHeight;
    }
  }, [prompt, isCollapsed]);

  // Escape handler for any open popup modal
  useEffect(() => {
    if (!uploadMenuOpen && !modeModalOpen && !cameraModalOpen && !linkModalOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUploadMenuOpen(false);
        setModeModalOpen(false);
        setLinkModalOpen(false);
        setCameraModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [uploadMenuOpen, modeModalOpen, cameraModalOpen, linkModalOpen]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      try {
        speechRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, []);

  // Camera stream lifecycle
  useEffect(() => {
    if (!cameraModalOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Câmera ao vivo indisponível neste navegador. Use o botão abaixo para tirar ou enviar uma foto.'
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            'Não foi possível abrir a câmera agora. Você pode escolher uma foto do aparelho abaixo.'
          );
        }
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraModalOpen]);

  const handleToggleVoice = () => {
    if (!speechSupported) {
      setVoiceNotice('Ditado por voz não suportado neste navegador.');
      setTimeout(() => setVoiceNotice(null), 2600);
      return;
    }

    if (isListening) {
      try {
        speechRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const w = window as SpeechWindow;
      const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!Ctor) return;
      const recognition = new Ctor();
      recognition.lang = 'pt-BR';
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (result?.isFinal && result[0]?.transcript) {
            chunks.push(result[0].transcript.trim());
          }
        }
        if (chunks.length > 0) {
          const base = promptRef.current.trim();
          const appended = chunks.join(' ');
          onPromptChange(base ? `${base} ${appended}` : appended);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setVoiceNotice('Não foi possível acessar o microfone.');
        setTimeout(() => setVoiceNotice(null), 2600);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      speechRef.current = recognition;
      recognition.start();
      setIsListening(true);
      setVoiceNotice(null);
    } catch {
      setIsListening(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const rawFile = item.getAsFile();
        if (rawFile) {
          const ext = rawFile.type.split('/')[1] || 'png';
          const named = new File([rawFile], `captura-${Date.now()}.${ext}`, {
            type: rawFile.type,
          });
          pastedImages.push(named);
        }
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      onAddFiles(pastedImages);
    }
  };

  const handleCaptureCameraPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const photoFile = new File([blob], `foto-estudo-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        onAddFiles([photoFile]);
        setCameraModalOpen(false);
      },
      'image/jpeg',
      0.9
    );
  };

  const handleInsertLink = () => {
    const trimmed = linkDraft.trim();
    if (!trimmed) {
      setLinkError('Cole um endereço completo começando com https:// ou http://');
      return;
    }
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLinkError('Apenas links públicos http:// ou https:// são permitidos.');
        return;
      }
      const nextPrompt = prompt.trim()
        ? `${prompt.trim()}\n${parsed.toString()}`
        : `Analise e me explique este conteúdo: ${parsed.toString()}`;
      onPromptChange(nextPrompt);
      setLinkDraft('');
      setLinkError(null);
      setLinkModalOpen(false);
      textareaRef.current?.focus();
    } catch {
      setLinkError('Link inválido. Verifique se o endereço está completo.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && (prompt.trim() || pendingFiles.length > 0)) {
        onSubmit();
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const canSend = !isStreaming && (prompt.trim().length > 0 || pendingFiles.length > 0);

  if (isCollapsed) {
    return (
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            onToggleCollapse();
            setTimeout(() => textareaRef.current?.focus(), 60);
          }}
          aria-expanded={false}
          aria-label="Abrir chat para escrever"
          className="inline-flex h-10 max-w-full items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 text-xs font-semibold text-slate-800 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors hover:border-slate-300 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100 dark:shadow-black/50 dark:ring-white/10 dark:hover:bg-slate-900"
        >
          <MessageCircle className="accent-text h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {metrics.isTyping
              ? `Continuar escrevendo (${metrics.lineCount} ${metrics.lineCount === 1 ? 'linha' : 'linhas'})`
              : pendingFiles.length > 0
                ? `Abrir chat (${pendingFiles.length} anexo${pendingFiles.length > 1 ? 's' : ''})`
                : 'Abrir chat'}
          </span>
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative rounded-[24px] border bg-white/95 p-2.5 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 backdrop-blur-xl transition-colors sm:px-3.5 sm:py-3 dark:bg-slate-900/95 dark:shadow-black/50 dark:ring-white/10 ${
        isDragging
          ? 'accent-border ring-2 ring-blue-500/20'
          : 'border-slate-200/90 focus-within:border-slate-300 dark:border-slate-700/80 dark:focus-within:border-slate-600'
      }`}
    >
      {/* Hidden multi-format file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
            e.target.value = '';
          }
        }}
        aria-label="Anexar arquivos de qualquer formato"
      />

      {/* Compact Top Strip: Live Typing Status + Shortcut Cue + Abaixar */}
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {isListening ? (
            <span className="accent-text font-semibold truncate">
              Ouvindo ditado em português...
            </span>
          ) : voiceNotice ? (
            <span className="text-amber-600 dark:text-amber-400 truncate">
              {voiceNotice}
            </span>
          ) : metrics.isTyping ? (
            <>
              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" />
                <span
                  className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full"
                  style={{ animationDelay: '0.16s' }}
                />
                <span
                  className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full"
                  style={{ animationDelay: '0.32s' }}
                />
              </span>
              <span className="accent-text font-semibold">Escrevendo</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums truncate">
                Linha {metrics.lineCount} · {metrics.charCount} chars
              </span>
            </>
          ) : (
            <span className="truncate text-slate-500 dark:text-slate-400">
              {activeModeConfig.shortLabel} · {activeDepthConfig.label}
              <span className="hidden md:inline text-slate-400 dark:text-slate-500">
                {' '}· Enter envia · Shift+Enter quebra linha
              </span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={true}
          aria-label="Abaixar chat para ler conteúdo"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
        >
          <ChevronDown className="h-3 w-3" />
          <span>Abaixar</span>
        </button>
      </div>

      {/* Queued Multi-Format Attachments */}
      {pendingFiles.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
          {pendingFiles.map(({ meta, file }) => {
            const kind = classifyAttachment(file.type, file.name);
            return (
              <div
                key={meta.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/80"
              >
                {meta.previewUrl ? (
                  <img
                    src={meta.previewUrl}
                    alt={meta.name}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <AttachmentIcon kind={kind} />
                )}
                <div className="max-w-[140px]">
                  <p className="truncate text-[11px] font-medium text-slate-800 dark:text-slate-100">
                    {meta.name}
                  </p>
                  <p className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                    {formatFileSize(meta.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(meta.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  aria-label={`Remover arquivo ${meta.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="study-prompt-input" className="sr-only">
          Sua dúvida ou material de estudo
        </label>
        <textarea
          id="study-prompt-input"
          ref={textareaRef}
          rows={1}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            isDragging
              ? 'Solte seus PDFs, imagens, áudios ou códigos aqui...'
              : activeModeConfig.placeholder
          }
          className="min-h-[48px] max-h-[200px] w-full resize-none overflow-y-auto bg-transparent px-1.5 py-1.5 text-sm leading-snug text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
        />

        {/* Elevated Floating Hotbar (clear of bottom edge & Netlify badge) */}
        <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200/85 bg-slate-50/90 p-1.5 shadow-sm dark:border-slate-700/80 dark:bg-slate-800/80">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {/* Unified Upload / Camera / Link Trigger */}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={uploadMenuOpen}
              aria-label="Adicionar arquivos, foto ou link"
              onClick={() => setUploadMenuOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Adicionar</span>
            </button>

            {/* Mode + Response Depth Picker Trigger */}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={modeModalOpen}
              aria-label={`Modo ativo: ${activeModeConfig.label}, profundidade ${activeDepthConfig.label}. Clique para personalizar.`}
              onClick={() => setModeModalOpen(true)}
              className="inline-flex h-9 min-w-0 max-w-full items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <ModeIcon modeId={activeModeConfig.id} />
              <span className="truncate">{activeModeConfig.label}</span>
              <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
            </button>

            {/* Quick 1-Tap Depth Switcher */}
            <button
              type="button"
              onClick={() => onResponseDepthChange(cycleResponseDepth(responseDepth))}
              title={`Profundidade: ${activeDepthConfig.label} — toque para alternar`}
              aria-label={`Alternar profundidade da resposta (atual: ${activeDepthConfig.label})`}
              className="hidden h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>{activeDepthConfig.label}</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {speechSupported && !isStreaming && (
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-pressed={isListening}
                aria-label={isListening ? 'Parar ditado por voz' : 'Ditar dúvida por voz'}
                title="Ditar em português"
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-colors ${
                  isListening
                    ? 'accent-bg accent-border'
                    : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              </button>
            )}

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Parar resposta"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white whitespace-nowrap"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Parar</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSend}
                onClick={onSubmit}
                aria-label="Enviar mensagem"
                className="accent-bg inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:gap-1.5 sm:px-3.5 whitespace-nowrap"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span className="hidden text-xs font-semibold sm:inline">Enviar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Unified Uploads / Camera / Link Choice Popup */}
      {uploadMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Escolher tipo de envio: arquivo, foto ou link"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
            onClick={() => setUploadMenuOpen(false)}
          >
            <div
              className="w-full max-w-sm overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Adicionar material de estudo
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Escolha como deseja enviar seu conteúdo (ou cole imagens direto)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadMenuOpen(false)}
                  aria-label="Fechar opções de envio"
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setUploadMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-3 rounded-[18px] border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                >
                  <span className="accent-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
                    <Upload className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Enviar Arquivo (Uploads)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      PDFs, imagens, códigos, áudios ou textos sem limites
                    </p>
                  </div>
                  <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUploadMenuOpen(false);
                    setCameraModalOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-[18px] border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                >
                  <span className="accent-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
                    <Camera className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Tirar Foto (Câmera)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Fotografe uma questão, caderno ou quadro na hora
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUploadMenuOpen(false);
                    setLinkError(null);
                    setLinkModalOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-[18px] border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                >
                  <span className="accent-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
                    <Link2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Colar Link (Site ou Artigo)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cole qualquer URL pública para o Eleva ler e explicar
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Centered Learning Style + Response Depth Popup */}
      {modeModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Selecionar estilo de ensino e profundidade da resposta"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
            onClick={() => setModeModalOpen(false)}
          >
            <div
              className="w-full max-w-md overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Estilo de estudo e profundidade
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeModeConfig.label} · {activeDepthConfig.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModeModalOpen(false)}
                  aria-label="Fechar seleção de estilo"
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[72vh] space-y-3 overflow-y-auto p-3.5">
                {/* Response Depth Segmented Selector */}
                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Profundidade da explicação
                  </p>
                  <div
                    role="group"
                    aria-label="Profundidade da explicação"
                    className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"
                  >
                    {RESPONSE_DEPTHS.map((d) => {
                      const active = responseDepth === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onResponseDepthChange(d.id)}
                          className={`rounded-xl px-2 py-1.5 text-center text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="px-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {activeDepthConfig.description}
                  </p>
                </div>

                {/* Learning Modes List */}
                <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <p className="px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Modo pedagógico
                  </p>
                  {LEARNING_MODES.map((m) => {
                    const isSelected = m.id === mode;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onModeChange(m.id);
                          setModeModalOpen(false);
                        }}
                        className={`flex w-full items-start gap-3 rounded-[18px] border p-2.5 text-left transition-colors ${
                          isSelected
                            ? 'accent-bg-soft accent-border'
                            : 'border-transparent bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          <ModeIcon modeId={m.id} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold">{m.label}</span>
                          <span className="mt-0.5 block text-[11px] leading-snug opacity-80">
                            {m.description}
                          </span>
                        </span>
                        {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Camera Photo Capture Popup */}
      {cameraModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tirar foto para estudar"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onClick={() => setCameraModalOpen(false)}
          >
            <div
              className="w-full max-w-md overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Tirar foto de questão ou anotação
                </h2>
                <button
                  type="button"
                  onClick={() => setCameraModalOpen(false)}
                  aria-label="Fechar câmera"
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-4">
                {cameraError ? (
                  <div className="rounded-[18px] border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    {cameraError}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-[18px] bg-slate-950">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="aspect-video w-full object-cover"
                    />
                  </div>
                )}

                <input
                  ref={cameraFallbackInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onAddFiles(e.target.files);
                      e.target.value = '';
                      setCameraModalOpen(false);
                    }
                  }}
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => cameraFallbackInputRef.current?.click()}
                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Escolher foto / Câmera do celular
                  </button>
                  {!cameraError && (
                    <button
                      type="button"
                      onClick={handleCaptureCameraPhoto}
                      className="accent-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Capturar agora</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Paste Link Popup */}
      {linkModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Colar link para estudar"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={() => setLinkModalOpen(false)}
          >
            <div
              className="w-full max-w-md overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Colar link de artigo ou página
                </h2>
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(false)}
                  aria-label="Fechar janela de link"
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cole qualquer URL pública (artigo, Wikipédia, documentação, notícia) e o Eleva lê e explica tudo para você.
                </p>
                <input
                  type="url"
                  value={linkDraft}
                  onChange={(e) => {
                    setLinkDraft(e.target.value);
                    setLinkError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertLink();
                    }
                  }}
                  placeholder="https://pt.wikipedia.org/wiki/..."
                  aria-label="Endereço do link"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {linkError && (
                  <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {linkError}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setLinkModalOpen(false)}
                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleInsertLink}
                    className="accent-bg inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Adicionar link</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
