export type LearningModeId =
  | 'mentor'
  | 'socratic'
  | 'conversation'
  | 'feynman'
  | 'code'
  | 'practice'
  | 'summary';

export type ResponseDepth = 'essencial' | 'equilibrado' | 'aprofundado';

export type GenderStyle = 'masculino' | 'feminino' | 'neutro';

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  genderStyle: GenderStyle;
  themePreference: 'light' | 'dark';
  onboardingQuizCompleted: boolean;
  studyGoal?: string;
  preferredFormat?: string;
  learningPace?: string;
  termsAccepted: boolean;
  termsAcceptedAt?: string;
}

export type AttachmentKind =
  | 'pdf'
  | 'image'
  | 'audio'
  | 'video'
  | 'code'
  | 'text'
  | 'spreadsheet'
  | 'other';

export interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  previewUrl?: string;
  textSnippet?: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
}

export interface ReferenceImageItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  sourceUrl: string;
  attribution: string;
}

export interface VerifiedSource {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
}

export interface CodeArtifact {
  id: string;
  language: string;
  title: string;
  code: string;
  isPreviewable: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type FlashcardRating = 'hard' | 'good' | 'easy';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
}

export interface StudyMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  mode?: LearningModeId;
  attachments?: AttachmentMeta[];
  videos?: YouTubeVideoItem[];
  images?: ReferenceImageItem[];
  sources?: VerifiedSource[];
  suggestions?: string[];
  quiz?: QuizQuestion[];
  quizAnswers?: Record<string, number>;
  flashcards?: FlashcardItem[];
  flashcardRatings?: Record<string, FlashcardRating>;
  isError?: boolean;
}

export interface StudyNotebook {
  id: string;
  title: string;
  subject: string;
  mode: LearningModeId;
  createdAt: number;
  updatedAt: number;
  messages: StudyMessage[];
  notes: string;
  watchedVideoIds: string[];
  completedQuizIds: string[];
  pinned?: boolean;
  focusMinutes?: number;
}

export type ActiveNavSection = 'estudar' | 'biblioteca' | 'cadernos' | 'progresso';

export type StudioDrawerTab = 'video' | 'sandbox' | 'notes' | 'flashcards';

export type { HighlightColorId, TextHighlight } from '../utils/highlightLogic';
