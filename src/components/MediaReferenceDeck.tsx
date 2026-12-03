import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  FlashcardItem,
  FlashcardRating,
  QuizQuestion,
  ReferenceImageItem,
  VerifiedSource,
  YouTubeVideoItem,
} from '../types/study';

interface MediaReferenceDeckProps {
  messageId: string;
  videos?: YouTubeVideoItem[];
  images?: ReferenceImageItem[];
  sources?: VerifiedSource[];
  suggestions?: string[];
  quiz?: QuizQuestion[];
  quizAnswers?: Record<string, number>;
  flashcards?: FlashcardItem[];
  flashcardRatings?: Record<string, FlashcardRating>;
  isGeneratingQuiz?: boolean;
  isGeneratingFlashcards?: boolean;
  onWatchVideo: (video: YouTubeVideoItem) => void;
  onSelectSuggestion: (prompt: string) => void;
  onGenerateQuiz: () => void;
  onGenerateQuizChallenge?: (difficulty: 'padrao' | 'desafio') => void;
  onAnswerQuiz: (questionId: string, optionIndex: number) => void;
  onGenerateFlashcards?: () => void;
  onRateFlashcard?: (cardId: string, rating: FlashcardRating) => void;
  onOpenFlashcardsInStudio?: () => void;
}

type DeckTab = 'videos' | 'images' | 'sources';

function SafeThumbnail({
  src,
  alt,
  fallbackLabel,
}: {
  src: string;
  alt: string;
  fallbackLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 px-2 text-center text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
        <ImageIcon className="mb-1 h-5 w-5 opacity-70" />
        <span className="line-clamp-2 text-[11px] font-medium">{fallbackLabel}</span>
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

const RATING_LABEL: Record<FlashcardRating, string> = {
  hard: 'Rever',
  good: 'Bom',
  easy: 'Fácil',
};

export const MediaReferenceDeck: React.FC<MediaReferenceDeckProps> = ({
  videos = [],
  images = [],
  sources = [],
  suggestions = [],
  quiz,
  quizAnswers = {},
  flashcards = [],
  flashcardRatings = {},
  isGeneratingQuiz = false,
  isGeneratingFlashcards = false,
  onWatchVideo,
  onSelectSuggestion,
  onGenerateQuiz,
  onGenerateQuizChallenge,
  onAnswerQuiz,
  onGenerateFlashcards,
  onRateFlashcard,
  onOpenFlashcardsInStudio,
}) => {
  const availableTabs = useMemo(() => {
    const tabs: Array<{ id: DeckTab; label: string; count: number }> = [];
    if (videos.length > 0) tabs.push({ id: 'videos', label: 'Vídeos', count: videos.length });
    if (images.length > 0) tabs.push({ id: 'images', label: 'Imagens', count: images.length });
    if (sources.length > 0) tabs.push({ id: 'sources', label: 'Fontes', count: sources.length });
    return tabs;
  }, [videos.length, images.length, sources.length]);

  const [selectedTab, setSelectedTab] = useState<DeckTab>('videos');
  const [zoomedImageIndex, setZoomedImageIndex] = useState<number | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const activeTab = useMemo<DeckTab | null>(() => {
    if (availableTabs.length === 0) return null;
    if (availableTabs.some((t) => t.id === selectedTab)) return selectedTab;
    return availableTabs[0].id;
  }, [availableTabs, selectedTab]);

  const zoomedImage =
    zoomedImageIndex !== null && images[zoomedImageIndex]
      ? images[zoomedImageIndex]
      : null;

  useEffect(() => {
    if (zoomedImageIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomedImageIndex(null);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setZoomedImageIndex((prev) =>
          prev === null ? null : (prev + 1) % images.length
        );
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setZoomedImageIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [zoomedImageIndex, images.length]);

  const safeCardIndex =
    flashcards.length > 0 ? Math.min(cardIndex, flashcards.length - 1) : 0;
  const currentCard = flashcards[safeCardIndex];

  const quizStats = useMemo(() => {
    if (!quiz || quiz.length === 0) return null;
    const answered = quiz.filter((q) => typeof quizAnswers[q.id] === 'number').length;
    const correct = quiz.filter(
      (q) => quizAnswers[q.id] === q.correctIndex
    ).length;
    const pct = answered > 0 ? Math.round((correct / quiz.length) * 100) : 0;
    return {
      total: quiz.length,
      answered,
      correct,
      pct,
      isComplete: answered === quiz.length,
    };
  }, [quiz, quizAnswers]);

  const hasAnyDeck =
    availableTabs.length > 0 ||
    (quiz && quiz.length > 0) ||
    flashcards.length > 0 ||
    suggestions.length > 0 ||
    Boolean(onGenerateFlashcards);

  if (!hasAnyDeck) return null;

  return (
    <div className="mt-3.5 w-full min-w-0 max-w-full space-y-3 overflow-hidden border-t border-slate-100 pt-3 dark:border-slate-800/80">
      {/* Compact Centered Tabbed Media Switcher */}
      {availableTabs.length > 0 && activeTab && (
        <div className="w-full min-w-0">
          <div className="mb-2.5 flex items-center justify-center">
            <div
              role="tablist"
              aria-label="Recursos de apoio da resposta"
              className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800"
            >
              {availableTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedTab(tab.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label} · <span className="tabular-nums">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeTab === 'videos' && videos.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {videos.map((video) => (
                <div
                  key={video.id}
                  className="group flex w-full min-w-0 max-w-[300px] flex-col overflow-hidden rounded-[18px] border border-slate-200/90 bg-slate-50/70 transition-colors hover:border-slate-400 sm:w-[calc(50%-0.375rem)] md:w-[calc(33.333%-0.45rem)] dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-600"
                >
                  <button
                    type="button"
                    onClick={() => onWatchVideo(video)}
                    className="relative aspect-video w-full overflow-hidden bg-slate-100 text-left dark:bg-slate-800"
                    aria-label={`Assistir vídeo ${video.title}`}
                  >
                    <SafeThumbnail
                      src={video.thumbnailUrl}
                      alt={video.title}
                      fallbackLabel={video.title}
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 transition-opacity group-hover:bg-slate-950/35">
                      <span className="accent-bg flex h-8 w-8 items-center justify-center rounded-full shadow-sm">
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      </span>
                    </div>
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <div>
                      <button
                        type="button"
                        onClick={() => onWatchVideo(video)}
                        className="line-clamp-2 text-left text-[11.5px] font-semibold leading-snug text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {video.title}
                      </button>
                      <p className="mt-1 flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">{video.channel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">{video.duration}</span>
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-1.5 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => onWatchVideo(video)}
                        className="accent-text text-[11px] font-semibold hover:underline whitespace-nowrap shrink-0"
                      >
                        Assistir
                      </button>
                      <a
                        href={video.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'images' && images.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="group flex w-full min-w-0 max-w-[280px] flex-col overflow-hidden rounded-[18px] border border-slate-200/90 bg-slate-50/70 sm:w-[calc(50%-0.375rem)] md:w-[calc(33.333%-0.45rem)] dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <button
                    type="button"
                    onClick={() => setZoomedImageIndex(idx)}
                    className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                    aria-label={`Ampliar imagem ${img.title}`}
                  >
                    <SafeThumbnail
                      src={img.imageUrl}
                      alt={img.title}
                      fallbackLabel={img.title}
                    />
                  </button>
                  <div className="p-2">
                    <p className="line-clamp-1 text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {img.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                      {img.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'sources' && sources.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {sources.map((src, idx) => (
                <a
                  key={`${src.url}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-[11.5px] text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
                >
                  <BookOpen className="accent-text h-3 w-3 shrink-0" />
                  <span className="shrink-0 font-semibold">{src.domain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="min-w-0 truncate">{src.title}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-70" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Interactive Active Recall Quiz */}
      {quiz && quiz.length > 0 && (
        <section
          aria-label="Quiz de fixação ativa"
          className="rounded-[20px] border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h4 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
              Fixação Ativa — Teste seu Entendimento
            </h4>
            <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {quizStats?.answered ?? 0}/{quiz.length} respondidas
            </span>
          </div>
          <div className="space-y-3">
            {quiz.map((q, qIdx) => {
              const selected = quizAnswers[q.id];
              const isAnswered = selected !== undefined;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = selected === optIdx;
                      const isRight = q.correctIndex === optIdx;

                      let btnStyle =
                        'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-slate-500';
                      if (isAnswered) {
                        if (isRight) {
                          btnStyle =
                            'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200';
                        } else if (isPicked && !isRight) {
                          btnStyle =
                            'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-200';
                        } else {
                          btnStyle =
                            'border-slate-200 bg-white text-slate-400 opacity-70 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => onAnswerQuiz(q.id, optIdx)}
                          className={`flex items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-[11.5px] leading-snug transition-colors ${btnStyle}`}
                        >
                          <span className="mt-0.5 shrink-0 font-mono font-semibold">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="flex-1">{opt}</span>
                          {isAnswered && isRight && (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                          {isAnswered && isPicked && !isRight && (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        Por quê:{' '}
                      </span>
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {quizStats?.isComplete && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs">
                <Trophy className="accent-text h-4 w-4 shrink-0" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Desempenho: <span className="tabular-nums">{quizStats.correct}/{quizStats.total}</span> ({quizStats.pct}%)
                </span>
              </div>
              {onGenerateQuizChallenge && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isGeneratingQuiz}
                    onClick={() => onGenerateQuizChallenge('padrao')}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isGeneratingQuiz ? 'Gerando...' : 'Novas questões'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isGeneratingQuiz}
                    onClick={() => onGenerateQuizChallenge('desafio')}
                    className="accent-bg inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Modo desafio</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Interactive Flashcards Spaced Repetition Preview */}
      {flashcards.length > 0 && currentCard && (
        <section
          aria-label="Flashcards de revisão espaçada"
          className="rounded-[20px] border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Layers className="accent-text h-3.5 w-3.5 shrink-0" />
              <h4 className="font-display font-semibold text-slate-900 dark:text-slate-100">
                Flashcards Ativos
              </h4>
              <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {safeCardIndex + 1}/{flashcards.length}
              </span>
            </div>
            {onOpenFlashcardsInStudio && (
              <button
                type="button"
                onClick={onOpenFlashcardsInStudio}
                className="accent-text text-[11px] font-semibold hover:underline whitespace-nowrap shrink-0"
              >
                Estudar no Estúdio
              </button>
            )}
          </div>

          <div className="eleva-flip-scene">
            <button
              type="button"
              onClick={() => setCardFlipped((v) => !v)}
              aria-label={cardFlipped ? 'Ver pergunta do flashcard' : 'Virar flashcard para ver resposta'}
              className={`eleva-flip-card min-h-[124px] w-full text-left ${cardFlipped ? 'is-flipped' : ''}`}
            >
              <div className="eleva-flip-face flex min-h-[124px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Frente · Toque para virar
                </span>
                <p className="my-2 text-xs font-semibold leading-relaxed text-slate-900 sm:text-[13px] dark:text-slate-100">
                  {currentCard.front}
                </p>
                {currentCard.hint && showHint ? (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Dica: {currentCard.hint}
                  </p>
                ) : (
                  <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                    {flashcardRatings[currentCard.id]
                      ? `Marcado: ${RATING_LABEL[flashcardRatings[currentCard.id]]}`
                      : 'Tente lembrar antes de revelar'}
                  </span>
                )}
              </div>

              <div className="eleva-flip-face eleva-flip-back accent-bg-soft accent-border absolute inset-0 flex min-h-[124px] flex-col justify-between rounded-2xl border p-3.5">
                <span className="text-[11px] font-semibold opacity-80">
                  Resposta · Toque para voltar
                </span>
                <p className="my-2 text-xs font-medium leading-relaxed text-slate-900 sm:text-[13px] dark:text-slate-100">
                  {currentCard.back}
                </p>
                <span className="text-[10.5px] opacity-75">
                  Avalie seu domínio abaixo
                </span>
              </div>
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCardFlipped(false);
                  setShowHint(false);
                  setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
                }}
                aria-label="Flashcard anterior"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCardFlipped(false);
                  setShowHint(false);
                  setCardIndex((prev) => (prev + 1) % flashcards.length);
                }}
                aria-label="Próximo flashcard"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              {currentCard.hint && !cardFlipped && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-3 w-3" />
                  <span>{showHint ? 'Ocultar dica' : 'Dica'}</span>
                </button>
              )}
            </div>

            {onRateFlashcard && (
              <div className="flex items-center gap-1">
                {(['hard', 'good', 'easy'] as FlashcardRating[]).map((rating) => {
                  const isActive = flashcardRatings[currentCard.id] === rating;
                  return (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => {
                        onRateFlashcard(currentCard.id, rating);
                        if (safeCardIndex < flashcards.length - 1) {
                          setTimeout(() => {
                            setCardFlipped(false);
                            setShowHint(false);
                            setCardIndex((prev) => (prev + 1) % flashcards.length);
                          }, 220);
                        }
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'accent-bg accent-border'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {RATING_LABEL[rating]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Next Steps, Quiz & Flashcards Actions */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {!quiz && (
          <button
            type="button"
            disabled={isGeneratingQuiz}
            onClick={onGenerateQuiz}
            className="accent-bg-soft accent-border inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3 w-3" />
            <span>{isGeneratingQuiz ? 'Gerando quiz...' : 'Testar entendimento'}</span>
          </button>
        )}
        {flashcards.length === 0 && onGenerateFlashcards && (
          <button
            type="button"
            disabled={isGeneratingFlashcards}
            onClick={onGenerateFlashcards}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Layers className="h-3 w-3" />
            <span>{isGeneratingFlashcards ? 'Criando cards...' : 'Gerar flashcards'}</span>
          </button>
        )}
        {suggestions.map((sug, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectSuggestion(sug)}
            className="max-w-full rounded-full border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-center text-[11.5px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Image Zoom Lightbox with Prev/Next Gallery */}
      {zoomedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={zoomedImage.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setZoomedImageIndex(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {zoomedImage.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fonte: {zoomedImage.attribution}
                  {images.length > 1 && zoomedImageIndex !== null && (
                    <span className="tabular-nums"> · {zoomedImageIndex + 1}/{images.length}</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImageIndex((prev) =>
                          prev === null ? 0 : (prev - 1 + images.length) % images.length
                        )
                      }
                      aria-label="Imagem anterior"
                      className="rounded-full border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImageIndex((prev) =>
                          prev === null ? 0 : (prev + 1) % images.length
                        )
                      }
                      aria-label="Próxima imagem"
                      className="rounded-full border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setZoomedImageIndex(null)}
                  className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Fechar
                </button>
              </div>
            </div>
            <div className="flex max-h-[65vh] items-center justify-center bg-slate-100 p-4 dark:bg-slate-950">
              <img
                src={zoomedImage.imageUrl}
                alt={zoomedImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] w-auto rounded-2xl object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
              <p>{zoomedImage.description}</p>
              <a
                href={zoomedImage.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="accent-text inline-flex shrink-0 items-center gap-1 font-medium hover:underline whitespace-nowrap"
              >
                <span>Ver original</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
