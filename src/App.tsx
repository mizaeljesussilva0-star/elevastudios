import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowDown,
  BarChart3,
  BookOpen,
  BookmarkPlus,
  Check,
  Copy,
  CornerUpLeft,
  Download,
  FileText,
  FolderKanban,
  Highlighter,
  Library,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  NotebookPen,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Pin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveNavSection,
  AttachmentMeta,
  CodeArtifact,
  FlashcardItem,
  FlashcardRating,
  GenderStyle,
  LearningModeId,
  QuizQuestion,
  ReferenceImageItem,
  ResponseDepth,
  StudioDrawerTab,
  StudyMessage,
  StudyNotebook,
  VerifiedSource,
  YouTubeVideoItem,
} from './types/study';
import {
  LEARNING_MODES,
  buildContextWindow,
  classifyAttachment,
  deriveNotebookTitle,
  exportNotebookToMarkdown,
  extractCodeArtifacts,
  formatFileSize,
  formatMessageTime,
  inferNotebookSubject,
  shouldShowScrollToBottom,
} from './utils/studyLogic';
import {
  STARTER_TRACKS,
  createEmptyNotebook,
  createInitialNotebooks,
} from './data/seedNotebooks';
import {
  auth,
  deleteNotebookFromFirestore,
  loadUserNotebooksFromFirestore,
  loadUserProfile,
  saveMessageToFirestore,
  saveNotebookToFirestore,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { MediaReferenceDeck } from './components/MediaReferenceDeck';
import {
  StudyComposer,
  type PendingFileItem,
} from './components/StudyComposer';
import {
  StudioDrawer,
  type StudioFlashcardEntry,
} from './components/StudioDrawer';
import {
  BibliotecaView,
  CadernosView,
  ProgressoView,
} from './components/SecondaryViews';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  PersonalizationQuizModal,
  type PersonalizationResult,
} from './components/PersonalizationQuizModal';
import { TermsAndCreditsModal } from './components/TermsAndCreditsModal';
import { MessageHighlightBar } from './components/MessageHighlightBar';
import type { HighlightColorId, TextHighlight } from './types/study';
import {
  addHighlightItem,
  computeComposerMetrics,
  getHighlightColorConfig,
  normalizeHighlightText,
  removeHighlightItem,
} from './utils/highlightLogic';

const STORAGE_NOTEBOOKS_KEY = 'eleva_notebooks_v1';
const STORAGE_ACTIVE_ID_KEY = 'eleva_active_notebook_v1';
const STORAGE_THEME_KEY = 'eleva_theme_v1';
const STORAGE_GENDER_STYLE_KEY = 'eleva_gender_style_v1';
const STORAGE_DEPTH_KEY = 'eleva_response_depth_v1';
const STORAGE_QUIZ_DONE_KEY = 'eleva_quiz_completed_v1';
const STORAGE_PREFS_KEY = 'eleva_profile_prefs_v1';
const STORAGE_TERMS_KEY = 'eleva_terms_accepted_v1';
const STORAGE_HIGHLIGHTS_KEY = 'eleva_highlights_v1';

function loadInitialNotebooks(): StudyNotebook[] {
  try {
    const raw = localStorage.getItem(STORAGE_NOTEBOOKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyNotebook[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to starter notebooks
  }
  return createInitialNotebooks();
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function loadInitialGenderStyle(): GenderStyle {
  try {
    const saved = localStorage.getItem(STORAGE_GENDER_STYLE_KEY);
    if (saved === 'masculino' || saved === 'feminino' || saved === 'neutro') {
      return saved;
    }
  } catch {
    // Ignore
  }
  return 'neutro';
}

function loadInitialResponseDepth(): ResponseDepth {
  try {
    const saved = localStorage.getItem(STORAGE_DEPTH_KEY);
    if (saved === 'essencial' || saved === 'equilibrado' || saved === 'aprofundado') {
      return saved;
    }
  } catch {
    // Ignore
  }
  return 'equilibrado';
}

function loadInitialPrefs(): {
  studyGoal: string;
  preferredFormat: string;
  learningPace: string;
} {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      return {
        studyGoal: parsed.studyGoal || 'Aprender de tudo e crescer na vida',
        preferredFormat:
          parsed.preferredFormat || 'Analogias simples e exemplos do cotidiano',
        learningPace:
          parsed.learningPace || 'Equilibrado: intuição rápida + profundidade',
      };
    }
  } catch {
    // Ignore
  }
  return {
    studyGoal: 'Aprender de tudo e crescer na vida',
    preferredFormat: 'Analogias simples e exemplos do cotidiano',
    learningPace: 'Equilibrado: intuição rápida + profundidade',
  };
}

function loadBooleanFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function loadInitialHighlights(): Record<string, TextHighlight[]> {
  try {
    const raw = localStorage.getItem(STORAGE_HIGHLIGHTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, TextHighlight[]>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage parse error
  }
  return {};
}

function StudioImageWithFallback({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-6 text-center text-slate-600 dark:from-slate-800 dark:to-slate-900 dark:text-slate-300 ${className ?? ''}`}
      >
        <BookOpen className="accent-text mb-2 h-8 w-8" />
        <span className="text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function App() {
  const [notebooks, setNotebooks] = useState<StudyNotebook[]>(loadInitialNotebooks);
  const [activeNotebookId, setActiveNotebookId] = useState<string>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
      if (savedId) return savedId;
    } catch {
      // Ignore
    }
    return '';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [genderStyle, setGenderStyle] = useState<GenderStyle>(loadInitialGenderStyle);
  const [responseDepth, setResponseDepth] = useState<ResponseDepth>(
    loadInitialResponseDepth
  );
  const [profilePrefs, setProfilePrefs] = useState(loadInitialPrefs);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() =>
    loadBooleanFlag(STORAGE_TERMS_KEY)
  );
  const [quizCompleted, setQuizCompleted] = useState<boolean>(() =>
    loadBooleanFlag(STORAGE_QUIZ_DONE_KEY)
  );

  const [termsModalOpen, setTermsModalOpen] = useState<boolean>(
    () => !loadBooleanFlag(STORAGE_TERMS_KEY)
  );
  const [quizModalOpen, setQuizModalOpen] = useState<boolean>(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<ActiveNavSection>('estudar');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');

  const [prompt, setPrompt] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingFileItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [generatingQuizMsgId, setGeneratingQuizMsgId] = useState<string | null>(null);
  const [generatingFlashcardsMsgId, setGeneratingFlashcardsMsgId] = useState<
    string | null
  >(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [noteSavedMsgId, setNoteSavedMsgId] = useState<string | null>(null);
  const [composerCollapsed, setComposerCollapsed] = useState(false);

  const [highlightsByMessage, setHighlightsByMessage] = useState<
    Record<string, TextHighlight[]>
  >(loadInitialHighlights);
  const [activeHighlightColor, setActiveHighlightColor] =
    useState<HighlightColorId>('amarelo');
  const [openHighlighterMsgId, setOpenHighlighterMsgId] = useState<string | null>(null);
  const [selectionTarget, setSelectionTarget] = useState<{
    messageId: string;
    text: string;
  } | null>(null);

  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioDrawerTab>('video');
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoItem | null>(null);
  const [activeArtifact, setActiveArtifact] = useState<CodeArtifact | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevTypingStateRef = useRef<{ isTyping: boolean; lineCount: number }>({
    isTyping: false,
    lineCount: 1,
  });

  const composerMetrics = useMemo(() => computeComposerMetrics(prompt), [prompt]);

  // Ensure activeNotebookId points to a valid notebook
  const activeNotebook = useMemo(() => {
    const found = notebooks.find((n) => n.id === activeNotebookId);
    return found ?? notebooks[0];
  }, [notebooks, activeNotebookId]);

  useEffect(() => {
    if (activeNotebook && activeNotebook.id !== activeNotebookId) {
      setActiveNotebookId(activeNotebook.id);
    }
  }, [activeNotebook, activeNotebookId]);

  // Sync dark mode class and Masculino/Feminino/Neutro attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-style', genderStyle);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
      localStorage.setItem(STORAGE_GENDER_STYLE_KEY, genderStyle);
    } catch {
      // Ignore storage errors
    }
  }, [theme, genderStyle]);

  // Remove Netlify badge / watermark if injected
  useEffect(() => {
    const removeNetlifyBadge = () => {
      const selectors = [
        'iframe#netlify-badge',
        'a[href*="netlify.com"]',
        'div[id*="netlify"]',
        'aside[class*="netlify"]',
        'div[class*="netlify-deploy"]',
      ];
      selectors.forEach((sel) => {
        document.querySelectorAll(sel).forEach((el) => {
          el.remove();
        });
      });
      document.querySelectorAll('*').forEach((el) => {
        if (el.childNodes.length === 1 && el.textContent?.toLowerCase().includes('powered by netlify')) {
          el.remove();
        }
      });
    };

    removeNetlifyBadge();
    const interval = setInterval(removeNetlifyBadge, 800);
    const observer = new MutationObserver(() => {
      removeNetlifyBadge();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      clearInterval(interval);
      observer.disconnect();
    };
  }, []);

  // Persist profile preferences & flags locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(profilePrefs));
      localStorage.setItem(STORAGE_TERMS_KEY, termsAccepted ? 'true' : 'false');
      localStorage.setItem(STORAGE_QUIZ_DONE_KEY, quizCompleted ? 'true' : 'false');
      localStorage.setItem(STORAGE_DEPTH_KEY, responseDepth);
      localStorage.setItem(
        STORAGE_HIGHLIGHTS_KEY,
        JSON.stringify(highlightsByMessage)
      );
    } catch {
      // Ignore
    }
  }, [profilePrefs, termsAccepted, quizCompleted, responseDepth, highlightsByMessage]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Smoothly follow lines as the user writes in the chat
  useEffect(() => {
    const prev = prevTypingStateRef.current;
    const grewLine = composerMetrics.lineCount > prev.lineCount;
    const startedTyping = composerMetrics.isTyping && !prev.isTyping;
    prevTypingStateRef.current = {
      isTyping: composerMetrics.isTyping,
      lineCount: composerMetrics.lineCount,
    };
    if ((startedTyping || grewLine) && activeNav === 'estudar' && !composerCollapsed) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [composerMetrics.isTyping, composerMetrics.lineCount, activeNav, composerCollapsed]);

  // Persist notebooks cleanly locally without ephemeral blob URLs
  useEffect(() => {
    try {
      const serializable = notebooks.map((nb) => ({
        ...nb,
        messages: nb.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            ...a,
            previewUrl: a.previewUrl?.startsWith('blob:') ? undefined : a.previewUrl,
          })),
        })),
      }));
      localStorage.setItem(STORAGE_NOTEBOOKS_KEY, JSON.stringify(serializable));
      if (activeNotebook) {
        localStorage.setItem(STORAGE_ACTIVE_ID_KEY, activeNotebook.id);
      }
    } catch {
      // Ignore quota exceeded
    }
  }, [notebooks, activeNotebook]);

  // Firebase Auth listener: hydrate cloud profile & user notebooks
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) return;

      const remoteProfile = await loadUserProfile(user.uid);
      if (remoteProfile) {
        setGenderStyle(remoteProfile.genderStyle);
        setTheme(remoteProfile.themePreference);
        setQuizCompleted(remoteProfile.onboardingQuizCompleted);
        if (remoteProfile.termsAccepted) {
          setTermsAccepted(true);
          setTermsModalOpen(false);
        }
        setProfilePrefs({
          studyGoal:
            remoteProfile.studyGoal || 'Aprender de tudo e crescer na vida',
          preferredFormat:
            remoteProfile.preferredFormat ||
            'Analogias simples e exemplos do cotidiano',
          learningPace:
            remoteProfile.learningPace ||
            'Equilibrado: intuição rápida + profundidade',
        });
      } else {
        await saveUserProfile({
          uid: user.uid,
          displayName: user.displayName || 'Estudante Eleva',
          email: user.email || '',
          photoURL: user.photoURL || undefined,
          genderStyle,
          themePreference: theme,
          onboardingQuizCompleted: quizCompleted,
          studyGoal: profilePrefs.studyGoal,
          preferredFormat: profilePrefs.preferredFormat,
          learningPace: profilePrefs.learningPace,
          termsAccepted,
          termsAcceptedAt: termsAccepted ? new Date().toISOString() : undefined,
        });
      }

      const cloudNotebooks = await loadUserNotebooksFromFirestore(user.uid);
      if (cloudNotebooks.length > 0) {
        setNotebooks(cloudNotebooks);
        setActiveNotebookId(cloudNotebooks[0].id);
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncProfileToCloud = async (overrides?: {
    genderStyle?: GenderStyle;
    themePreference?: 'light' | 'dark';
    onboardingQuizCompleted?: boolean;
    termsAccepted?: boolean;
    termsAcceptedAt?: string;
    studyGoal?: string;
    preferredFormat?: string;
    learningPace?: string;
  }) => {
    if (!firebaseUser) return;
    await saveUserProfile({
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || 'Estudante Eleva',
      email: firebaseUser.email || '',
      photoURL: firebaseUser.photoURL || undefined,
      genderStyle: overrides?.genderStyle ?? genderStyle,
      themePreference: overrides?.themePreference ?? theme,
      onboardingQuizCompleted:
        overrides?.onboardingQuizCompleted ?? quizCompleted,
      studyGoal: overrides?.studyGoal ?? profilePrefs.studyGoal,
      preferredFormat: overrides?.preferredFormat ?? profilePrefs.preferredFormat,
      learningPace: overrides?.learningPace ?? profilePrefs.learningPace,
      termsAccepted: overrides?.termsAccepted ?? termsAccepted,
      termsAcceptedAt: overrides?.termsAcceptedAt,
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível entrar com Google.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Login cancelado.');
      } else if (msg.includes('unauthorized-domain')) {
        setAuthError(
          'Domínio ainda não autorizado no Firebase Authentication. Adicione este domínio em Authorized Domains no Firebase Console.'
        );
      } else {
        setAuthError('Falha ao conectar com Google. Tente novamente.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAcceptTerms = () => {
    setTermsAccepted(true);
    setTermsModalOpen(false);
    const nowIso = new Date().toISOString();
    void syncProfileToCloud({
      termsAccepted: true,
      termsAcceptedAt: nowIso,
    });
    if (!quizCompleted) {
      setQuizModalOpen(true);
    }
  };

  const handleCompletePersonalization = (result: PersonalizationResult) => {
    setGenderStyle(result.genderStyle);
    setTheme(result.themePreference);
    setProfilePrefs({
      studyGoal: result.studyGoal,
      preferredFormat: result.preferredFormat,
      learningPace: result.learningPace,
    });
    setQuizCompleted(true);
    setQuizModalOpen(false);
    void syncProfileToCloud({
      genderStyle: result.genderStyle,
      themePreference: result.themePreference,
      onboardingQuizCompleted: true,
      studyGoal: result.studyGoal,
      preferredFormat: result.preferredFormat,
      learningPace: result.learningPace,
    });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setShowScrollToBottom(false);
  };

  const handleConversationScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setShowScrollToBottom(
      shouldShowScrollToBottom(el.scrollHeight, el.scrollTop, el.clientHeight, 160)
    );
  };

  const handleReusePrompt = (text: string) => {
    setPrompt(text);
    setComposerCollapsed(false);
    setTimeout(() => {
      const inputEl = document.getElementById('study-prompt-input') as HTMLTextAreaElement | null;
      inputEl?.focus();
    }, 40);
  };

  // Re-evaluate scroll-to-bottom visibility when switching notebooks or completing turns
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      setShowScrollToBottom(false);
      return;
    }
    setShowScrollToBottom(
      shouldShowScrollToBottom(el.scrollHeight, el.scrollTop, el.clientHeight, 160)
    );
  }, [activeNotebook?.id, activeNotebook?.messages.length]);

  const handleCaptureSelection = (messageId: string) => {
    if (typeof window === 'undefined') return;
    const raw = window.getSelection()?.toString() ?? '';
    const cleaned = normalizeHighlightText(raw);
    if (cleaned) {
      setSelectionTarget({ messageId, text: cleaned });
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const cleaned = normalizeHighlightText(sel.toString());
      if (!cleaned) return;
      const anchorEl =
        sel.anchorNode instanceof Element
          ? sel.anchorNode
          : sel.anchorNode?.parentElement;
      const article = anchorEl?.closest('[data-assistant-msg-id]');
      const msgId = article?.getAttribute('data-assistant-msg-id');
      if (msgId) {
        setSelectionTarget({ messageId: msgId, text: cleaned });
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  const handleApplyHighlight = (messageId: string, color: HighlightColorId) => {
    const targetText =
      selectionTarget?.messageId === messageId ? selectionTarget.text : '';
    if (!targetText) return;

    setHighlightsByMessage((prev) => ({
      ...prev,
      [messageId]: addHighlightItem(prev[messageId] ?? [], targetText, color),
    }));
    setSelectionTarget(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleRemoveHighlight = (messageId: string, highlightId: string) => {
    setHighlightsByMessage((prev) => ({
      ...prev,
      [messageId]: removeHighlightItem(prev[messageId] ?? [], highlightId),
    }));
  };

  const handleClearMessageHighlights = (messageId: string) => {
    setHighlightsByMessage((prev) => {
      const next = { ...prev };
      delete next[messageId];
      return next;
    });
  };

  const handleAppendHighlightsToNotes = (messageId: string) => {
    if (!activeNotebook) return;
    const items = highlightsByMessage[messageId] ?? [];
    if (items.length === 0) return;

    const formatted = items
      .map((hl) => {
        const cfg = getHighlightColorConfig(hl.color);
        return `- **${cfg.meaning} (${cfg.label}):** ${hl.text}`;
      })
      .join('\n');

    updateNotebook(activeNotebook.id, (nb) => {
      const base = nb.notes.trimEnd();
      const nextNotes = base
        ? `${base}\n\n### Trechos Grifados\n${formatted}`
        : `### Trechos Grifados\n${formatted}`;
      const updated = { ...nb, notes: nextNotes, updatedAt: Date.now() };
      if (firebaseUser) {
        void saveNotebookToFirestore(firebaseUser.uid, updated);
      }
      return updated;
    });
  };

  const updateNotebook = (
    notebookId: string,
    updater: (prev: StudyNotebook) => StudyNotebook
  ) => {
    setNotebooks((prev) =>
      prev.map((nb) => (nb.id === notebookId ? updater(nb) : nb))
    );
  };

  const handleNewStudy = (initialMode?: LearningModeId) => {
    const nb = createEmptyNotebook(initialMode ?? activeNotebook?.mode ?? 'mentor');
    setNotebooks((prev) => [nb, ...prev]);
    setActiveNotebookId(nb.id);
    setActiveNav('estudar');
    setMobileMenuOpen(false);
    setPrompt('');
    setPendingFiles([]);
    if (firebaseUser) {
      void saveNotebookToFirestore(firebaseUser.uid, nb);
    }
  };

  const handleDeleteNotebook = (id: string) => {
    if (firebaseUser) {
      void deleteNotebookFromFirestore(firebaseUser.uid, id);
    }
    setNotebooks((prev) => {
      const remaining = prev.filter((n) => n.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyNotebook('mentor');
        setActiveNotebookId(fresh.id);
        return [fresh];
      }
      if (activeNotebookId === id) {
        setActiveNotebookId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleTogglePinNotebook = (id: string) => {
    updateNotebook(id, (nb) => {
      const updated = { ...nb, pinned: !nb.pinned };
      if (firebaseUser) {
        void saveNotebookToFirestore(firebaseUser.uid, updated);
      }
      return updated;
    });
  };

  const handleUpdateNotebookMeta = (id: string, title: string, subject: string) => {
    const cleanTitle = title.trim();
    const cleanSubject = subject.trim();
    if (!cleanTitle && !cleanSubject) return;
    updateNotebook(id, (nb) => {
      const updated = {
        ...nb,
        title: cleanTitle || nb.title,
        subject: cleanSubject || nb.subject,
        updatedAt: Date.now(),
      };
      if (firebaseUser) {
        void saveNotebookToFirestore(firebaseUser.uid, updated);
      }
      return updated;
    });
  };

  const handleCompleteFocusMinutes = (minutes: number) => {
    if (!activeNotebook || minutes <= 0) return;
    updateNotebook(activeNotebook.id, (nb) => {
      const updated = {
        ...nb,
        focusMinutes: (nb.focusMinutes ?? 0) + minutes,
        updatedAt: Date.now(),
      };
      if (firebaseUser) {
        void saveNotebookToFirestore(firebaseUser.uid, updated);
      }
      return updated;
    });
  };

  const handleAddFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const items: PendingFileItem[] = incoming.map((file) => {
      const kind = classifyAttachment(file.type, file.name);
      const previewUrl =
        kind === 'image' ? URL.createObjectURL(file) : undefined;
      const meta: AttachmentMeta = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        kind,
        previewUrl,
      };
      return { meta, file };
    });
    setPendingFiles((prev) => [...prev, ...items]);
  };

  const handleRemoveFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.meta.id === id);
      if (target?.meta.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.meta.previewUrl);
      }
      return prev.filter((p) => p.meta.id !== id);
    });
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const sendMessage = async (
    overridePrompt?: string,
    overrideMode?: LearningModeId
  ) => {
    if (isStreaming || !activeNotebook) return;

    const textToSend = (overridePrompt ?? prompt).trim();
    const filesToSend = overridePrompt ? [] : pendingFiles;
    const modeToUse = overrideMode ?? activeNotebook.mode;

    if (!textToSend && filesToSend.length === 0) return;

    const targetNotebookId = activeNotebook.id;
    const now = Date.now();

    const userMsg: StudyMessage = {
      id: `msg-u-${now}`,
      role: 'user',
      content:
        textToSend ||
        `Analise ${filesToSend.length === 1 ? 'este arquivo' : 'estes arquivos'} e me ensine os pontos principais.`,
      createdAt: now,
      mode: modeToUse,
      attachments: filesToSend.map((f) => f.meta),
    };

    const assistantMsgId = `msg-a-${now + 1}`;
    const placeholderAssistant: StudyMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      mode: modeToUse,
    };

    const priorHistory = buildContextWindow(
      activeNotebook.messages,
      16,
      activeNotebook.notes
    );
    const inferredSubject =
      activeNotebook.messages.length === 0 &&
      (activeNotebook.subject === 'Estudo Geral' || !activeNotebook.subject)
        ? inferNotebookSubject(userMsg.content, modeToUse, activeNotebook.subject)
        : activeNotebook.subject;

    const updatedNotebookForCloud: StudyNotebook = {
      ...activeNotebook,
      mode: modeToUse,
      subject: inferredSubject,
      title:
        activeNotebook.messages.length === 0
          ? deriveNotebookTitle(userMsg.content, userMsg.attachments)
          : activeNotebook.title,
      updatedAt: now,
      messages: [...activeNotebook.messages, userMsg, placeholderAssistant],
    };

    updateNotebook(targetNotebookId, () => updatedNotebookForCloud);

    if (firebaseUser) {
      void saveMessageToFirestore(firebaseUser.uid, updatedNotebookForCloud, userMsg);
    }

    if (!overridePrompt) {
      setPrompt('');
      setPendingFiles([]);
    }

    setIsStreaming(true);
    setTimeout(scrollToBottom, 60);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let finalAssistantMsg: StudyMessage = placeholderAssistant;

    try {
      const fetchInit: RequestInit =
        filesToSend.length > 0
          ? (() => {
              const formData = new FormData();
              formData.append('prompt', userMsg.content);
              formData.append('mode', modeToUse);
              formData.append('history', JSON.stringify(priorHistory));
              formData.append(
                'profileContext',
                JSON.stringify({
                  genderStyle,
                  responseDepth,
                  studyGoal: profilePrefs.studyGoal,
                  preferredFormat: profilePrefs.preferredFormat,
                  learningPace: profilePrefs.learningPace,
                })
              );
              for (const item of filesToSend) {
                formData.append('files', item.file);
              }
              return {
                method: 'POST',
                body: formData,
                signal: controller.signal,
              };
            })()
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: userMsg.content,
                mode: modeToUse,
                history: priorHistory,
                profileContext: {
                  genderStyle,
                  responseDepth,
                  studyGoal: profilePrefs.studyGoal,
                  preferredFormat: profilePrefs.preferredFormat,
                  learningPace: profilePrefs.learningPace,
                },
              }),
              signal: controller.signal,
            };

      const response = await fetch('/api/chat/stream', fetchInit);

      if (!response.ok || !response.body) {
        if (response.status === 413) {
          throw new Error(
            'Os anexos ultrapassaram o limite de tamanho por envio (tente arquivos de até 4,5 MB).'
          );
        }
        const errBody = await response.text().catch(() => '');
        let parsedErr = '';
        if (errBody) {
          try {
            const jsonErr = JSON.parse(errBody) as { error?: string };
            if (typeof jsonErr?.error === 'string') parsedErr = jsonErr.error;
          } catch {
            // Non-JSON error body
          }
        }
        throw new Error(
          parsedErr ||
            `Não foi possível conectar ao servidor do mentor (HTTP ${response.status}).`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const line = rawEvent
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;

          try {
            const payload = JSON.parse(line.slice(6)) as {
              type: 'chunk' | 'done' | 'error';
              fullText?: string;
              videos?: YouTubeVideoItem[];
              images?: ReferenceImageItem[];
              sources?: VerifiedSource[];
              suggestions?: string[];
              error?: string;
            };

            if (payload.type === 'chunk' && typeof payload.fullText === 'string') {
              finalAssistantMsg = {
                ...finalAssistantMsg,
                content: payload.fullText,
              };
              updateNotebook(targetNotebookId, (nb) => ({
                ...nb,
                updatedAt: Date.now(),
                messages: nb.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: payload.fullText! }
                    : m
                ),
              }));
            } else if (payload.type === 'done') {
              finalAssistantMsg = {
                ...finalAssistantMsg,
                content: payload.fullText ?? finalAssistantMsg.content,
                videos: payload.videos ?? [],
                images: payload.images ?? [],
                sources: payload.sources ?? [],
                suggestions: payload.suggestions ?? [],
              };
              updateNotebook(targetNotebookId, (nb) => ({
                ...nb,
                updatedAt: Date.now(),
                messages: nb.messages.map((m) =>
                  m.id === assistantMsgId ? finalAssistantMsg : m
                ),
              }));
            } else if (payload.type === 'error') {
              finalAssistantMsg = {
                ...finalAssistantMsg,
                content:
                  payload.error ||
                  'Não consegui completar esta resposta agora.',
                isError: true,
              };
              updateNotebook(targetNotebookId, (nb) => ({
                ...nb,
                messages: nb.messages.map((m) =>
                  m.id === assistantMsgId ? finalAssistantMsg : m
                ),
              }));
            }
          } catch {
            // Ignore partial JSON frames
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const message =
          err instanceof Error
            ? err.message
            : 'Erro de conexão com o servidor.';
        finalAssistantMsg = {
          ...finalAssistantMsg,
          content: finalAssistantMsg.content || message,
          isError: !finalAssistantMsg.content,
        };
        updateNotebook(targetNotebookId, (nb) => ({
          ...nb,
          messages: nb.messages.map((m) =>
            m.id === assistantMsgId ? finalAssistantMsg : m
          ),
        }));
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
      if (firebaseUser && finalAssistantMsg.content.trim()) {
        void saveMessageToFirestore(
          firebaseUser.uid,
          updatedNotebookForCloud,
          finalAssistantMsg
        );
      }
    }
  };

  const handleGenerateQuiz = async (
    msg: StudyMessage,
    difficulty: 'padrao' | 'desafio' = 'padrao'
  ) => {
    if (!activeNotebook || generatingQuizMsgId) return;
    setGeneratingQuizMsgId(msg.id);

    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: msg.content, difficulty }),
      });
      if (!res.ok) throw new Error('Falha ao criar questões.');
      const data = (await res.json()) as { questions?: QuizQuestion[] };
      if (data.questions && data.questions.length > 0) {
        const updatedMsg: StudyMessage = {
          ...msg,
          quiz: data.questions,
          quizAnswers: {},
        };
        updateNotebook(activeNotebook.id, (nb) => ({
          ...nb,
          messages: nb.messages.map((m) => (m.id === msg.id ? updatedMsg : m)),
        }));
        if (firebaseUser) {
          void saveMessageToFirestore(firebaseUser.uid, activeNotebook, updatedMsg);
        }
      }
    } catch {
      // Non-blocking error; button becomes clickable again
    } finally {
      setGeneratingQuizMsgId(null);
    }
  };

  const handleGenerateFlashcards = async (msg: StudyMessage) => {
    if (!activeNotebook || generatingFlashcardsMsgId) return;
    setGeneratingFlashcardsMsgId(msg.id);

    try {
      const res = await fetch('/api/flashcards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: msg.content }),
      });
      if (!res.ok) throw new Error('Falha ao gerar flashcards.');
      const data = (await res.json()) as { flashcards?: FlashcardItem[] };
      if (data.flashcards && data.flashcards.length > 0) {
        const updatedMsg: StudyMessage = {
          ...msg,
          flashcards: data.flashcards,
          flashcardRatings: {},
        };
        updateNotebook(activeNotebook.id, (nb) => ({
          ...nb,
          messages: nb.messages.map((m) => (m.id === msg.id ? updatedMsg : m)),
        }));
        if (firebaseUser) {
          void saveMessageToFirestore(firebaseUser.uid, activeNotebook, updatedMsg);
        }
      }
    } catch {
      // Non-blocking error; user can retry
    } finally {
      setGeneratingFlashcardsMsgId(null);
    }
  };

  const handleRateFlashcard = (
    messageId: string,
    cardId: string,
    rating: FlashcardRating
  ) => {
    if (!activeNotebook) return;
    let updatedNb: StudyNotebook | null = null;
    let updatedMsg: StudyMessage | null = null;

    updateNotebook(activeNotebook.id, (nb) => {
      updatedNb = {
        ...nb,
        updatedAt: Date.now(),
        messages: nb.messages.map((m) => {
          if (m.id !== messageId) return m;
          updatedMsg = {
            ...m,
            flashcardRatings: {
              ...(m.flashcardRatings ?? {}),
              [cardId]: rating,
            },
          };
          return updatedMsg;
        }),
      };
      return updatedNb;
    });

    if (firebaseUser && updatedNb && updatedMsg) {
      void saveMessageToFirestore(firebaseUser.uid, updatedNb, updatedMsg);
    }
  };

  const handleAnswerQuiz = (
    messageId: string,
    questionId: string,
    optionIndex: number
  ) => {
    if (!activeNotebook) return;
    let updatedNb: StudyNotebook | null = null;
    let updatedMsg: StudyMessage | null = null;

    updateNotebook(activeNotebook.id, (nb) => {
      const updatedQuizIds = nb.completedQuizIds.includes(questionId)
        ? nb.completedQuizIds
        : [...nb.completedQuizIds, questionId];
      updatedNb = {
        ...nb,
        completedQuizIds: updatedQuizIds,
        messages: nb.messages.map((m) => {
          if (m.id !== messageId) return m;
          updatedMsg = {
            ...m,
            quizAnswers: {
              ...(m.quizAnswers ?? {}),
              [questionId]: optionIndex,
            },
          };
          return updatedMsg;
        }),
      };
      return updatedNb;
    });

    if (firebaseUser && updatedNb && updatedMsg) {
      void saveMessageToFirestore(firebaseUser.uid, updatedNb, updatedMsg);
    }
  };

  const handleCopyMessageText = async (msg: StudyMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleToggleSpeakMessage = (msg: StudyMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = msg.content
      .replace(/```[\s\S]*?```/g, ' bloco de código ')
      .replace(/[#*_`>$]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3200);
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.03;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleSaveResponseToNotes = (msg: StudyMessage) => {
    if (!activeNotebook) return;
    const excerpt = msg.content.trim().slice(0, 900);
    if (!excerpt) return;
    updateNotebook(activeNotebook.id, (nb) => {
      const base = nb.notes.trimEnd();
      const nextNotes = base
        ? `${base}\n\n---\n\n${excerpt}`
        : excerpt;
      const updated = { ...nb, notes: nextNotes, updatedAt: Date.now() };
      if (firebaseUser) {
        void saveNotebookToFirestore(firebaseUser.uid, updated);
      }
      return updated;
    });
    setNoteSavedMsgId(msg.id);
    setTimeout(() => setNoteSavedMsgId((curr) => (curr === msg.id ? null : curr)), 1800);
  };

  const handleWatchVideo = (video: YouTubeVideoItem, notebookId?: string) => {
    if (notebookId && notebookId !== activeNotebook?.id) {
      setActiveNotebookId(notebookId);
      setActiveNav('estudar');
    }
    const targetId = notebookId ?? activeNotebook?.id;
    if (targetId) {
      updateNotebook(targetId, (nb) => {
        const updated = {
          ...nb,
          watchedVideoIds: nb.watchedVideoIds.includes(video.id)
            ? nb.watchedVideoIds
            : [...nb.watchedVideoIds, video.id],
        };
        if (firebaseUser) {
          void saveNotebookToFirestore(firebaseUser.uid, updated);
        }
        return updated;
      });
    }
    setActiveVideo(video);
    setStudioTab('video');
    setStudioOpen(true);
  };

  const handleOpenArtifact = (artifact: CodeArtifact) => {
    setActiveArtifact(artifact);
    setStudioTab('sandbox');
    setStudioOpen(true);
  };

  const handleExportMarkdown = (notebook: StudyNotebook) => {
    const md = exportNotebookToMarkdown(notebook);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${notebook.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'estudo'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const filteredSidebarNotebooks = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return notebooks
      .filter(
        (nb) =>
          !q ||
          nb.title.toLowerCase().includes(q) ||
          nb.subject.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [notebooks, sidebarSearch]);

  const allNotebookVideos = useMemo(() => {
    if (!activeNotebook) return [] as YouTubeVideoItem[];
    const seen = new Set<string>();
    const list: YouTubeVideoItem[] = [];
    for (const msg of activeNotebook.messages) {
      if (!msg.videos) continue;
      for (const v of msg.videos) {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          list.push(v);
        }
      }
    }
    return list;
  }, [activeNotebook]);

  const allNotebookArtifacts = useMemo(() => {
    if (!activeNotebook) return [] as CodeArtifact[];
    const list: CodeArtifact[] = [];
    for (const msg of activeNotebook.messages) {
      if (msg.role !== 'assistant' || !msg.content) continue;
      const items = extractCodeArtifacts(msg.content, msg.id).filter(
        (a) => a.isPreviewable
      );
      list.push(...items);
    }
    return list;
  }, [activeNotebook]);

  const allNotebookFlashcards = useMemo(() => {
    if (!activeNotebook) return [] as StudioFlashcardEntry[];
    const list: StudioFlashcardEntry[] = [];
    for (const msg of activeNotebook.messages) {
      if (!msg.flashcards || msg.flashcards.length === 0) continue;
      for (const card of msg.flashcards) {
        list.push({
          messageId: msg.id,
          card,
          rating: msg.flashcardRatings?.[card.id],
        });
      }
    }
    return list;
  }, [activeNotebook]);

  const latestAssistantMessage = useMemo(() => {
    if (!activeNotebook) return null;
    for (let i = activeNotebook.messages.length - 1; i >= 0; i -= 1) {
      const m = activeNotebook.messages[i];
      if (m.role === 'assistant' && !m.isError && m.content.trim()) return m;
    }
    return null;
  }, [activeNotebook]);

  const navItems: Array<{
    id: ActiveNavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'estudar', label: 'Estudar', icon: MessageSquare },
    { id: 'biblioteca', label: 'Biblioteca', icon: Library },
    { id: 'cadernos', label: 'Cadernos', icon: FolderKanban },
    { id: 'progresso', label: 'Progresso', icon: BarChart3 },
  ];

  const styleBadgeLabel =
    genderStyle === 'masculino'
      ? 'Masculino'
      : genderStyle === 'feminino'
        ? 'Feminino'
        : 'Neutro';

  const renderSidebarContent = (isMobileDrawer = false) => (
    <>
      {/* Top Dashboard Navigation: Estudar, Biblioteca, Cadernos, Progresso */}
      <nav aria-label="Navegação do painel" className="space-y-0.5 p-2.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                if (isMobileDrawer) setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'accent-bg shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Hairline Divider + Saved Conversation History Below */}
      <div className="border-t border-slate-100 px-3 pt-2.5 pb-2 dark:border-slate-800">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Histórico de conversas
          </span>
          <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
            {notebooks.length}
          </span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder="Buscar conversas..."
            aria-label={
              isMobileDrawer
                ? 'Buscar conversas no menu móvel'
                : 'Buscar conversas na barra lateral'
            }
            className="w-full rounded-full border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-2.5">
        {filteredSidebarNotebooks.length === 0 ? (
          <p className="px-2 py-4 text-center text-[11px] text-slate-400 dark:text-slate-500">
            Nenhuma conversa encontrada.
          </p>
        ) : (
          filteredSidebarNotebooks.map((nb) => {
            const isActive = activeNav === 'estudar' && nb.id === activeNotebook?.id;
            return (
              <div
                key={nb.id}
                className={`group flex items-center justify-between gap-1.5 rounded-[18px] px-3 py-2 transition-colors ${
                  isActive
                    ? 'accent-bg-soft'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveNotebookId(nb.id);
                    setActiveNav('estudar');
                    if (isMobileDrawer) setMobileMenuOpen(false);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-xs font-semibold">{nb.title}</p>
                  <p className="mt-0.5 truncate text-[10.5px] opacity-75">
                    {nb.pinned ? 'Fixado · ' : ''}
                    <span className="tabular-nums">{nb.messages.length} msgs</span> ·{' '}
                    {new Date(nb.updatedAt).toLocaleDateString('pt-BR')}
                  </p>
                </button>
                {notebooks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteNotebook(nb.id)}
                    className="rounded-full p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    aria-label={`Excluir conversa ${nb.title}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Account, Personalization & Credits Footer */}
      <div className="space-y-2 border-t border-slate-100 p-2.5 dark:border-slate-800">
        {firebaseUser ? (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            {firebaseUser.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={firebaseUser.displayName || 'Usuário'}
                referrerPolicy="no-referrer"
                className="h-7 w-7 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="accent-bg flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                {(firebaseUser.displayName || 'E').slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                {firebaseUser.displayName || 'Estudante'}
              </p>
              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                Sincronizado · {styleBadgeLabel}
              </p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignOut}
              aria-label="Sair da conta Google"
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>{authBusy ? 'Conectando...' : 'Entrar com Google'}</span>
          </button>
        )}

        {authError && (
          <p className="px-1 text-[10.5px] leading-snug text-rose-600 dark:text-rose-400">
            {authError}
          </p>
        )}

        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              setQuizModalOpen(true);
              if (isMobileDrawer) setMobileMenuOpen(false);
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Palette className="accent-text h-3 w-3" />
            <span>{styleBadgeLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTermsModalOpen(true);
              if (isMobileDrawer) setMobileMenuOpen(false);
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ShieldCheck className="h-3 w-3" />
            <span>Termos</span>
          </button>
        </div>

        <p className="pt-0.5 text-center text-[10.5px] font-semibold tracking-tight text-slate-500 dark:text-slate-400">
          Created by @MIZAELEKAUANY
        </p>
      </div>
    </>
  );

  return (
    <div className="eleva-canvas-bg flex h-screen flex-col overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Compact iPhone-Inspired Single Top Bar (no phone icon) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-3 backdrop-blur-xl sm:px-4 dark:border-slate-800/80 dark:bg-slate-900/85">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Abrir painel e conversas"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="hidden h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 lg:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={sidebarOpen ? 'Recolher painel lateral' : 'Mostrar painel lateral'}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <a
            href="#estudar"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('estudar');
            }}
            className="font-cyborg text-lg font-bold tracking-wide text-slate-900 whitespace-nowrap shrink-0 dark:text-white inline-flex items-center gap-1.5"
          >
            <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400 text-xs font-black">KM</span>
            <span>Eleva</span>
          </a>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setQuizModalOpen(true)}
            aria-label="Personalizar estilo masculino ou feminino"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Palette className="accent-text h-3.5 w-3.5" />
            <span className="hidden sm:inline">{styleBadgeLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextTheme = theme === 'light' ? 'dark' : 'light';
              setTheme(nextTheme);
              void syncProfileToCloud({ themePreference: nextTheme });
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            aria-label={
              theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'
            }
          >
            {theme === 'light' ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {theme === 'light' ? 'Escuro' : 'Claro'}
            </span>
          </button>

          {activeNav === 'estudar' && (
            <button
              type="button"
              onClick={() => setStudioOpen((v) => !v)}
              aria-label="Alternar painel Estúdio"
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                studioOpen
                  ? 'accent-bg-soft accent-border'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <PanelRight className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Estúdio</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNewStudy()}
            className="accent-bg inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo</span>
          </button>
        </div>
      </header>

      {/* Main Dashboard Shell: Persistent Sidebar + Active View */}
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Dashboard Sidebar (Nav on top, Conversations below, Google + Credits footer) */}
        {sidebarOpen && (
          <aside
            aria-label="Painel e histórico de conversas"
            className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white lg:flex dark:border-slate-800/80 dark:bg-slate-900"
          >
            {renderSidebarContent(false)}
          </aside>
        )}

        {/* Mobile Dashboard Drawer */}
        {mobileMenuOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Painel de estudos e conversas"
            className="fixed inset-0 z-50 flex bg-slate-950/55 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="flex h-full w-72 max-w-[85vw] flex-col rounded-r-[28px] bg-white shadow-2xl dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <span className="font-cyborg text-base font-bold tracking-wide text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400 text-xs font-black">KM</span>
                  <span>Eleva</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Fechar painel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebarContent(true)}
            </div>
          </div>
        )}

        {activeNav === 'biblioteca' && (
          <main className="flex-1 overflow-y-auto">
            <BibliotecaView
              notebooks={notebooks}
              highlightsByMessage={highlightsByMessage}
              onOpenNotebook={(id) => {
                setActiveNotebookId(id);
                setActiveNav('estudar');
              }}
              onWatchVideo={(video, nbId) => handleWatchVideo(video, nbId)}
            />
          </main>
        )}

        {activeNav === 'cadernos' && (
          <main className="flex-1 overflow-y-auto">
            <CadernosView
              notebooks={notebooks}
              activeNotebookId={activeNotebook?.id ?? ''}
              onOpenNotebook={(id) => {
                setActiveNotebookId(id);
                setActiveNav('estudar');
              }}
              onCreateNotebook={() => handleNewStudy()}
              onDeleteNotebook={handleDeleteNotebook}
              onExportNotebook={handleExportMarkdown}
              onTogglePinNotebook={handleTogglePinNotebook}
              onUpdateNotebookMeta={handleUpdateNotebookMeta}
            />
          </main>
        )}

        {activeNav === 'progresso' && (
          <main className="flex-1 overflow-y-auto">
            <ProgressoView
              notebooks={notebooks}
              onOpenNotebook={(id) => {
                setActiveNotebookId(id);
                setActiveNav('estudar');
              }}
            />
          </main>
        )}

        {activeNav === 'estudar' && activeNotebook && (
          <>
            {/* Center Study Stage */}
            <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
              {/* Sleek Conversation Context Header when inside an active thread */}
              {activeNotebook.messages.length > 0 && (
                <div className="shrink-0 border-b border-slate-200/75 bg-white/75 px-3 py-2 backdrop-blur-md sm:px-5 dark:border-slate-800/80 dark:bg-slate-900/70">
                  <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h1 className="truncate font-display text-xs font-semibold text-slate-900 sm:text-[13.5px] dark:text-slate-100">
                          {activeNotebook.title}
                        </h1>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {activeNotebook.subject} ·{' '}
                        <span className="tabular-nums">
                          {activeNotebook.messages.length}{' '}
                          {activeNotebook.messages.length === 1 ? 'mensagem' : 'mensagens'}
                        </span>{' '}
                        ·{' '}
                        {LEARNING_MODES.find((m) => m.id === activeNotebook.mode)?.shortLabel ??
                          'Mentor'}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePinNotebook(activeNotebook.id)}
                        aria-label={
                          activeNotebook.pinned ? 'Desafixar conversa' : 'Fixar conversa'
                        }
                        title={
                          activeNotebook.pinned ? 'Desafixar conversa' : 'Fixar conversa'
                        }
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                          activeNotebook.pinned
                            ? 'accent-bg-soft'
                            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStudioTab('notes');
                          setStudioOpen(true);
                        }}
                        aria-label="Abrir anotações deste caderno"
                        title="Anotações e Pomodoro no Estúdio"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11.5px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <NotebookPen className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden sm:inline">Notas</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportMarkdown(activeNotebook)}
                        aria-label="Exportar conversa em Markdown"
                        title="Exportar conversa (.md)"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11.5px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden sm:inline">Exportar</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Scrollable Conversation Stage */}
              <div
                ref={scrollContainerRef}
                onScroll={handleConversationScroll}
                className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 sm:px-6 sm:py-5"
              >
                {activeNotebook.messages.length === 0 ? (
                  <div className="mx-auto w-full max-w-3xl space-y-5">
                    {/* Balanced Hero Split */}
                    <section className="grid grid-cols-1 items-stretch gap-4 rounded-[24px] border border-slate-200/90 bg-white p-4 sm:p-6 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                        <div>
                          <p className="accent-text text-[11px] font-semibold">
                            Mentor Pessoal · Vídeos PT-BR · Fotos & Links
                          </p>
                          <h1 className="mt-1.5 font-display text-xl font-bold leading-snug tracking-tight text-slate-900 text-balance sm:text-2xl dark:text-white">
                            Aprenda qualquer assunto, de um jeito impossível de não entender.
                          </h1>
                          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                            Tire fotos de questões, cole links, envie PDFs ou converse naturalmente. O Eleva busca vídeos brasileiros no YouTube, imagens educativas e fontes reais.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Vídeos em Português</span>
                          <span aria-hidden="true">·</span>
                          <span>Fotos & Links</span>
                          <span aria-hidden="true">·</span>
                          <span>Modo Conversa</span>
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-slate-100 lg:col-span-5 dark:border-slate-800 dark:bg-slate-800">
                        <StudioImageWithFallback
                          src="/src/assets/images/hero_study_desk_1795257290251.jpg"
                          alt="Mesa de estudos moderna organizada com caderno geométrico e livros"
                          className="h-36 w-full object-cover lg:h-full lg:max-h-[184px]"
                        />
                      </div>
                    </section>

                    {/* Starter Study Tracks */}
                    <section aria-label="Trilhas rápidas de estudo" className="space-y-2.5">
                      <h2 className="font-display text-xs font-semibold text-slate-700 sm:text-[13px] dark:text-slate-300">
                        Comece por uma trilha ou escreva livremente abaixo
                      </h2>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {STARTER_TRACKS.map((track) => (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() => sendMessage(track.prompt, track.mode)}
                            className="group flex flex-col overflow-hidden rounded-[22px] border border-slate-200/90 bg-white text-left transition-colors hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
                          >
                            {track.imageUrl && (
                              <div className="h-24 w-full overflow-hidden border-b border-slate-100 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
                                <StudioImageWithFallback
                                  src={track.imageUrl}
                                  alt={track.title}
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                />
                              </div>
                            )}
                            <div className="p-3.5">
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {track.subject} ·{' '}
                                {LEARNING_MODES.find((m) => m.id === track.mode)?.shortLabel}
                              </p>
                              <h3 className="mt-0.5 font-display text-xs font-semibold text-slate-900 group-hover:underline sm:text-[13.5px] dark:text-slate-100">
                                {track.title}
                              </h3>
                              <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                                {track.description}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* Live User Typing Indicator Preview on Empty Start */}
                    {composerMetrics.isTyping && !isStreaming && (
                      <div className="eleva-msg-enter flex justify-end">
                        <div className="accent-bg-soft accent-border w-full max-w-[88%] rounded-[20px] rounded-br-[6px] border px-4 py-3 text-sm shadow-xs sm:max-w-[78%]">
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold">
                            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" />
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" style={{ animationDelay: '0.16s' }} />
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" style={{ animationDelay: '0.32s' }} />
                            </span>
                            <span>Você está escrevendo · Linha {composerMetrics.lineCount}</span>
                          </div>
                          <p className="break-words whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100">
                            {prompt}
                          </p>
                        </div>
                      </div>
                    )}
                    <div
                      className={composerCollapsed ? 'h-24 sm:h-28' : 'h-48 sm:h-52'}
                      aria-hidden="true"
                    />
                    <div ref={messagesEndRef} />
                  </div>
                ) : (
                  <div
                    className={`mx-auto w-full max-w-3xl space-y-4 ${
                      composerCollapsed ? 'pb-28 sm:pb-32' : 'pb-48 sm:pb-52'
                    }`}
                  >
                    {activeNotebook.messages.map((msg, idx) => {
                      const isLast = idx === activeNotebook.messages.length - 1;
                      const timeLabel = formatMessageTime(msg.createdAt);

                      if (msg.role === 'user') {
                        const imageAtts = (msg.attachments ?? []).filter((a) => a.previewUrl);
                        const otherAtts = (msg.attachments ?? []).filter((a) => !a.previewUrl);
                        return (
                          <div key={msg.id} className="eleva-msg-enter group flex flex-col items-end">
                            <div className="accent-bg min-w-0 max-w-[90%] overflow-hidden rounded-[20px] rounded-br-[6px] px-4 py-3 text-sm shadow-xs sm:max-w-[78%]">
                              {imageAtts.length > 0 && (
                                <div className="mb-2.5 flex flex-wrap gap-2">
                                  {imageAtts.map((att) => (
                                    <div
                                      key={att.id}
                                      className="overflow-hidden rounded-xl border border-white/20 bg-black/10"
                                    >
                                      <img
                                        src={att.previewUrl}
                                        alt={att.name}
                                        className="max-h-48 max-w-[240px] object-cover"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                              {otherAtts.length > 0 && (
                                <div className="mb-2 flex flex-wrap gap-1.5">
                                  {otherAtts.map((att) => (
                                    <div
                                      key={att.id}
                                      className="flex max-w-full items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-1 text-[11.5px] text-white"
                                    >
                                      <FileText className="h-3.5 w-3.5 shrink-0 text-white/90" />
                                      <span className="max-w-[160px] truncate font-medium">
                                        {att.name}
                                      </span>
                                      <span className="tabular-nums text-[10.5px] text-white/80">
                                        {formatFileSize(att.size)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <p className="break-words whitespace-pre-wrap leading-relaxed">
                                {msg.content}
                              </p>
                            </div>

                            <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-slate-400 dark:text-slate-500">
                              {timeLabel && <span className="tabular-nums">{timeLabel}</span>}
                              <button
                                type="button"
                                onClick={() => handleCopyMessageText(msg)}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 opacity-75 transition-opacity hover:bg-slate-200/60 hover:text-slate-800 hover:opacity-100 group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                aria-label="Copiar pergunta"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedMsgId === msg.id ? 'Copiado' : 'Copiar'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReusePrompt(msg.content)}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 opacity-75 transition-opacity hover:bg-slate-200/60 hover:text-slate-800 hover:opacity-100 group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                aria-label="Editar ou reutilizar pergunta"
                              >
                                <CornerUpLeft className="h-3 w-3" />
                                <span>Reutilizar</span>
                              </button>
                            </div>
                          </div>
                        );
                      }

                      const isWaitingFirstChunk =
                        isStreaming && isLast && !msg.content.trim();
                      const isLiveStreamingBody =
                        isStreaming && isLast && Boolean(msg.content.trim());
                      const msgHighlights = highlightsByMessage[msg.id] ?? [];
                      const msgSelectionText =
                        selectionTarget?.messageId === msg.id ? selectionTarget.text : '';
                      const isHighlighterExpanded =
                        openHighlighterMsgId === msg.id ||
                        msgSelectionText.trim().length >= 2;

                      return (
                        <article
                          key={msg.id}
                          data-assistant-msg-id={msg.id}
                          onMouseUp={() => handleCaptureSelection(msg.id)}
                          onTouchEnd={() => setTimeout(() => handleCaptureSelection(msg.id), 40)}
                          onKeyUp={() => handleCaptureSelection(msg.id)}
                          className="eleva-msg-enter w-full min-w-0 max-w-full overflow-hidden rounded-[22px] border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800/90 dark:bg-slate-900"
                        >
                          {/* Clean Assistant Message Header with Integrated Highlighter Toggle */}
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="accent-bg flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-bold"
                              >
                                E
                              </span>
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                                  Mentor Eleva
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate text-[11.5px]">
                                  {LEARNING_MODES.find((m) => m.id === msg.mode)?.label ??
                                    'Mentor Completo'}
                                </span>
                                {timeLabel && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                                      {timeLabel}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            {!isWaitingFirstChunk && !msg.isError && !(isStreaming && isLast) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenHighlighterMsgId((curr) =>
                                    curr === msg.id ? null : msg.id
                                  )
                                }
                                aria-expanded={isHighlighterExpanded}
                                aria-label="Marca-texto: destacar informações com cores"
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isHighlighterExpanded
                                    ? 'accent-bg-soft accent-border'
                                    : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Highlighter className="h-3 w-3 shrink-0" />
                                <span>Marca-texto</span>
                                {msgHighlights.length > 0 && (
                                  <span className="tabular-nums opacity-75">
                                    · {msgHighlights.length}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>

                          {!isWaitingFirstChunk && !msg.isError && !(isStreaming && isLast) && isHighlighterExpanded && (
                            <div className="mb-3">
                              <MessageHighlightBar
                                hideTrigger
                                isOpen={openHighlighterMsgId === msg.id}
                                activeColor={activeHighlightColor}
                                selectedText={msgSelectionText}
                                highlights={msgHighlights}
                                onToggleOpen={() =>
                                  setOpenHighlighterMsgId((curr) =>
                                    curr === msg.id ? null : msg.id
                                  )
                                }
                                onSelectColor={setActiveHighlightColor}
                                onApplyHighlight={(color) =>
                                  handleApplyHighlight(msg.id, color)
                                }
                                onRemoveHighlight={(hlId) =>
                                  handleRemoveHighlight(msg.id, hlId)
                                }
                                onClearAllHighlights={() =>
                                  handleClearMessageHighlights(msg.id)
                                }
                                onAppendHighlightsToNotes={() =>
                                  handleAppendHighlightsToNotes(msg.id)
                                }
                              />
                            </div>
                          )}

                          {isWaitingFirstChunk ? (
                            <div className="space-y-2.5 py-1">
                              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                Analisando seu pedido, verificando fatos e buscando vídeos em português...
                              </p>
                              <div className="eleva-shimmer h-3 w-11/12 rounded-md" />
                              <div className="eleva-shimmer h-3 w-4/5 rounded-md" />
                              <div className="eleva-shimmer h-3 w-3/5 rounded-md" />
                            </div>
                          ) : msg.isError ? (
                            <div className="space-y-3 rounded-[18px] border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                              <p className="break-words leading-relaxed">{msg.content}</p>
                              {idx > 0 && activeNotebook.messages[idx - 1]?.role === 'user' && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      sendMessage(
                                        activeNotebook.messages[idx - 1].content,
                                        msg.mode
                                      )
                                    }
                                    className="rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200 dark:hover:bg-rose-900/40"
                                  >
                                    Tentar novamente
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleReusePrompt(activeNotebook.messages[idx - 1].content)
                                    }
                                    className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-900/40"
                                  >
                                    Editar pergunta
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <>
                              <MarkdownRenderer
                                content={msg.content}
                                messageId={msg.id}
                                highlights={msgHighlights}
                                onRemoveHighlight={(hlId) =>
                                  handleRemoveHighlight(msg.id, hlId)
                                }
                                onOpenArtifact={handleOpenArtifact}
                              />

                              {isLiveStreamingBody && (
                                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-[11.5px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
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
                                  <span>Escrevendo explicação e buscando referências...</span>
                                </div>
                              )}

                              {/* Assistant Response Action Toolbar */}
                              {!(isStreaming && isLast) && (
                                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyMessageText(msg)}
                                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                    >
                                      {copiedMsgId === msg.id ? (
                                        <Check className="h-3 w-3 text-emerald-500" />
                                      ) : (
                                        <Copy className="h-3 w-3" />
                                      )}
                                      <span>{copiedMsgId === msg.id ? 'Copiado' : 'Copiar'}</span>
                                    </button>

                                    {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                                      <button
                                        type="button"
                                        onClick={() => handleToggleSpeakMessage(msg)}
                                        className={`inline-flex h-7.5 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                          speakingMsgId === msg.id
                                            ? 'accent-bg-soft accent-border'
                                            : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'
                                        }`}
                                      >
                                        {speakingMsgId === msg.id ? (
                                          <VolumeX className="h-3 w-3" />
                                        ) : (
                                          <Volume2 className="h-3 w-3" />
                                        )}
                                        <span>{speakingMsgId === msg.id ? 'Parar áudio' : 'Ouvir'}</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => handleSaveResponseToNotes(msg)}
                                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                    >
                                      {noteSavedMsgId === msg.id ? (
                                        <Check className="h-3 w-3 text-emerald-500" />
                                      ) : (
                                        <BookmarkPlus className="h-3 w-3" />
                                      )}
                                      <span>{noteSavedMsgId === msg.id ? 'Salvo nas notas' : 'Salvar nas notas'}</span>
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isStreaming}
                                      onClick={() =>
                                        sendMessage(
                                          'Explique essa mesma resposta de um jeito ainda mais simples e visual, usando o método Feynman.',
                                          'feynman'
                                        )
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                    >
                                      <Sparkles className="accent-text h-3 w-3" />
                                      <span>Simplificar</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isStreaming}
                                      onClick={() =>
                                        sendMessage(
                                          'Aprofunde os detalhes técnicos, fórmulas e casos práticos da resposta anterior.',
                                          activeNotebook.mode
                                        )
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                    >
                                      <span>Aprofundar</span>
                                    </button>

                                    {idx > 0 && activeNotebook.messages[idx - 1]?.role === 'user' && (
                                      <button
                                        type="button"
                                        disabled={isStreaming}
                                        onClick={() =>
                                          sendMessage(
                                            activeNotebook.messages[idx - 1].content,
                                            msg.mode
                                          )
                                        }
                                        className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                                      >
                                        <RefreshCw className="h-3 w-3" />
                                        <span>Nova abordagem</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {!(isStreaming && isLast) && (
                                <MediaReferenceDeck
                                  messageId={msg.id}
                                  videos={msg.videos}
                                  images={msg.images}
                                  sources={msg.sources}
                                  suggestions={msg.suggestions}
                                  quiz={msg.quiz}
                                  quizAnswers={msg.quizAnswers}
                                  flashcards={msg.flashcards}
                                  flashcardRatings={msg.flashcardRatings}
                                  isGeneratingQuiz={generatingQuizMsgId === msg.id}
                                  isGeneratingFlashcards={
                                    generatingFlashcardsMsgId === msg.id
                                  }
                                  onWatchVideo={(v) => handleWatchVideo(v)}
                                  onSelectSuggestion={(sug) => sendMessage(sug)}
                                  onGenerateQuiz={() => handleGenerateQuiz(msg, 'padrao')}
                                  onGenerateQuizChallenge={(diff) =>
                                    handleGenerateQuiz(msg, diff)
                                  }
                                  onAnswerQuiz={(qId, optIdx) =>
                                    handleAnswerQuiz(msg.id, qId, optIdx)
                                  }
                                  onGenerateFlashcards={() =>
                                    handleGenerateFlashcards(msg)
                                  }
                                  onRateFlashcard={(cardId, rating) =>
                                    handleRateFlashcard(msg.id, cardId, rating)
                                  }
                                  onOpenFlashcardsInStudio={() => {
                                    setStudioTab('flashcards');
                                    setStudioOpen(true);
                                  }}
                                />
                              )}
                            </>
                          )}
                        </article>
                      );
                    })}

                    {/* Live User Typing Preview Bubble (tracks each typed line) */}
                    {composerMetrics.isTyping && !isStreaming && (
                      <div className="eleva-msg-enter flex justify-end" aria-live="polite">
                        <div className="accent-bg-soft accent-border min-w-0 max-w-[90%] overflow-hidden rounded-[20px] rounded-br-[6px] border px-4 py-3 text-sm shadow-xs sm:max-w-[78%]">
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold">
                            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" />
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" style={{ animationDelay: '0.16s' }} />
                              <span className="accent-bg eleva-typing-dot h-1.5 w-1.5 rounded-full" style={{ animationDelay: '0.32s' }} />
                            </span>
                            <span>Você está escrevendo · Linha {composerMetrics.lineCount}</span>
                          </div>
                          <p className="break-words whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100">
                            {prompt}
                          </p>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Floating Composer Dock elevated cleanly above Netlify bottom logo/badge zone */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-[calc(3.75rem+env(safe-area-inset-bottom))]">
                {showScrollToBottom && activeNotebook.messages.length > 0 && (
                  <div className="mb-2.5 flex justify-center">
                    <button
                      type="button"
                      onClick={scrollToBottom}
                      aria-label="Ir para o final da conversa"
                      className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 text-xs font-medium text-slate-700 shadow-lg ring-1 ring-slate-900/5 backdrop-blur-md transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:ring-white/10 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      <span>Ir para o final</span>
                    </button>
                  </div>
                )}

                <div className="pointer-events-auto mx-auto w-full max-w-3xl">
                  <StudyComposer
                    mode={activeNotebook.mode}
                    responseDepth={responseDepth}
                    prompt={prompt}
                    pendingFiles={pendingFiles}
                    isStreaming={isStreaming}
                    isCollapsed={composerCollapsed}
                    onToggleCollapse={() => setComposerCollapsed((c) => !c)}
                    onModeChange={(newMode) =>
                      updateNotebook(activeNotebook.id, (nb) => ({
                        ...nb,
                        mode: newMode,
                      }))
                    }
                    onResponseDepthChange={setResponseDepth}
                    onPromptChange={setPrompt}
                    onAddFiles={handleAddFiles}
                    onRemoveFile={handleRemoveFile}
                    onSubmit={() => sendMessage()}
                    onStopStreaming={handleStopStreaming}
                  />
                </div>
              </div>
            </main>

            {/* Right Studio Drawer */}
            <StudioDrawer
              isOpen={studioOpen}
              activeTab={studioTab}
              activeVideo={activeVideo ?? allNotebookVideos[0] ?? null}
              availableVideos={allNotebookVideos}
              activeArtifact={activeArtifact ?? allNotebookArtifacts[0] ?? null}
              availableArtifacts={allNotebookArtifacts}
              flashcards={allNotebookFlashcards}
              isGeneratingFlashcards={Boolean(generatingFlashcardsMsgId)}
              notes={activeNotebook.notes}
              notebookTitle={activeNotebook.title}
              notebookFocusMinutes={activeNotebook.focusMinutes ?? 0}
              onClose={() => setStudioOpen(false)}
              onSelectTab={setStudioTab}
              onSelectVideo={setActiveVideo}
              onSelectArtifact={setActiveArtifact}
              onNotesChange={(val) =>
                updateNotebook(activeNotebook.id, (nb) => {
                  const updated = {
                    ...nb,
                    notes: val,
                    updatedAt: Date.now(),
                  };
                  if (firebaseUser) {
                    void saveNotebookToFirestore(firebaseUser.uid, updated);
                  }
                  return updated;
                })
              }
              onExportMarkdown={() => handleExportMarkdown(activeNotebook)}
              onAskAboutVideo={(video) =>
                sendMessage(
                  `Com base no tema do vídeo "${video.title}" (${video.channel}), resuma os conceitos-chave que eu preciso dominar e me dê um exemplo prático.`
                )
              }
              onRateFlashcard={handleRateFlashcard}
              onGenerateFlashcardsFromLatest={
                latestAssistantMessage
                  ? () => handleGenerateFlashcards(latestAssistantMessage)
                  : undefined
              }
              onCompleteFocusMinutes={handleCompleteFocusMinutes}
            />
          </>
        )}
      </div>

      <OfflineIndicator />

      {/* Terms of Use & Credits Modal (Required first time, accessible anytime) */}
      <TermsAndCreditsModal
        isOpen={termsModalOpen}
        mustAccept={!termsAccepted}
        onAccept={handleAcceptTerms}
        onClose={() => setTermsModalOpen(false)}
      />

      {/* 5-Question Personalization Quiz Modal (Masculino / Feminino / Neutro) */}
      <PersonalizationQuizModal
        isOpen={quizModalOpen && termsAccepted}
        initialValues={{
          genderStyle,
          studyGoal: profilePrefs.studyGoal,
          preferredFormat: profilePrefs.preferredFormat,
          learningPace: profilePrefs.learningPace,
          themePreference: theme,
        }}
        onPreviewStyle={(style, previewTheme) => {
          setGenderStyle(style);
          setTheme(previewTheme);
        }}
        onComplete={handleCompletePersonalization}
        onSkip={() => {
          setQuizCompleted(true);
          setQuizModalOpen(false);
          void syncProfileToCloud({ onboardingQuizCompleted: true });
        }}
      />
    </div>
  );
}
