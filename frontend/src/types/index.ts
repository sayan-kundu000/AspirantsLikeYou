export type ThemeMode = 'dark' | 'light';
export type ResponseStyle = 'step-by-step' | 'concise' | 'socratic';
export type ChatCategory =
  | 'doubt-solver'
  | 'pyq-practice'
  | 'concept-deep-dive'
  | 'formula-sheet'
  | 'mock-strategy';

export interface UserPreferences {
  chatbotName: string;
  theme: ThemeMode;
  responseStyle: ResponseStyle;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'aspirant' | 'admin';
  targetExam: string;
  targetBranch: string;
  preferences: UserPreferences;
  bookmarkedPyqs: string[];
  solvedPyqs: string[];
}

export interface FreeResourceLink {
  title: string;
  url: string;
  type: string;
}

export interface ExamInfo {
  id: string;
  name: string;
  shortName: string;
  group: string;
  conductingBody: string;
  branches: string[];
  branchDetails?: Record<string, string>;
  hasSubjectSelection?: boolean;
  subjectsByBranch?: Record<string, Record<string, string[]>>;
  chaptersBySubject?: Record<string, string[]>;
  pattern: string;
  freePyqSources: FreeResourceLink[];
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  exam: string;
  branch: string;
  category: ChatCategory;
  createdAt: string;
  updatedAt: string;
}

export interface MessageReference {
  type: string;
  title: string;
  domain?: string;
  url?: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  cached?: boolean;
  references?: MessageReference[];
  rating?: number | null;
  feedbackComment?: string;
  createdAt: string;
}

export interface PyqItem {
  pyqId: string;
  exam: string;
  branch: string;
  subject: string;
  topic: string;
  year: number;
  shiftOrSet: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questionType: 'MCQ' | 'MSQ' | 'NAT' | 'Caselet';
  question: string;
  options: string[];
  correctAnswer: string;
  solution: string;
  source: string;
  sourceUrl?: string;
}

export interface AnalyticsData {
  dbMode: string;
  totals: {
    users: number;
    sessions: number;
    messages: number;
    pyqs: number;
    generatedQuestionSets?: number;
    generatedQuestionSetsLimit?: number;
    generatedNoteSets?: number;
    generatedNoteSetsLimit?: number;
  };
  aiPerformance: {
    assistantResponses: number;
    avgLatencyMs: number;
    avgRating: number | null;
    ratedCount: number;
    providerBreakdown: Record<string, number>;
  };
  pyqsByExam: Record<string, number>;
  recentFeedback: Array<{
    rating: number;
    comment: string;
    provider: string;
    createdAt: string;
  }>;
  cache: {
    entries: number;
    maxEntries: number;
  };
  users: User[];
}

export interface GeneratedQuestionItem {
  qIndex: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  questionType: string;
  patternTag: string;
  question: string;
  options: string[];
  correctAnswer: string;
  solution: string;
}

export interface PatternAnalysis {
  detectedTypes: Array<{ type: string; count: number }>;
  difficultyDistribution: Record<string, number>;
  recurringConcepts: string[];
  sourcePyqCount: number;
  summary: string;
}

export interface GeneratedQuestionSet {
  id?: string;
  userId?: string;
  exam: string;
  branch: string;
  subject?: string;
  chapter?: string;
  topic: string;
  title: string;
  questionCount: number;
  countOption: string;
  patternAnalysis: PatternAnalysis;
  questions: GeneratedQuestionItem[];
  provider: string;
  model: string;
  createdAt?: string;
}

export interface GeneratedNoteSet {
  id?: string;
  userId?: string;
  exam: string;
  branch: string;
  subject?: string;
  chapter?: string;
  topic: string;
  title: string;
  summary: string;
  content: string;
  sections?: Array<{ heading: string; body: string }>;
  references?: MessageReference[];
  provider: string;
  model: string;
  createdAt?: string;
}

export interface MarkingScheme {
  exam: string;
  name: string;
  label: string;
  defaultPositive: number;
  defaultNegative: number;
  minutesPerQuestion: number;
  variableMarks: boolean;
}

export interface MockTestQuestion {
  qIndex: number;
  question: string;
  options: string[];
  correctAnswer: string;
  solution: string;
  difficulty: string;
  questionType: string;
  branch: string;
  topic: string;
  sourceOrigin: string;
  sourceDetail?: string;
  positiveMarks: number;
  negativeMarks: number;
}

export interface MockTestAnalysis {
  scorecard: {
    obtainedMarks: number;
    maxMarks: number;
    percentage: number;
    accuracy: number;
    attemptRate: number;
    totalQuestions: number;
    attemptedCount: number;
    correctCount: number;
    incorrectCount: number;
    unattemptedCount: number;
    positiveScore: number;
    negativePenalty: number;
    timeTakenSeconds: number;
    avgTimePerQuestionSec: number;
    verdict: string;
  };
  markingScheme: MarkingScheme;
  topicBreakdown: Array<{
    topic: string;
    total: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    marksObtained: number;
    maxMarks: number;
    accuracy: number;
  }>;
  strongTopics: string[];
  weakTopics: string[];
  difficultyBreakdown: Array<{
    difficulty: string;
    total: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    marks: number;
  }>;
  sourceBreakdown: Array<{
    source: string;
    total: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    marks: number;
  }>;
  recommendations: string[];
  questionReview: Array<{
    qIndex: number;
    question: string;
    options: string[];
    userAnswer: string | null;
    correctAnswer: string;
    status: 'correct' | 'incorrect' | 'unattempted';
    awardedMarks: number;
    positiveMarks: number;
    negativeMarks: number;
    solution: string;
    topic: string;
    branch: string;
    difficulty: string;
    sourceOrigin: string;
  }>;
}

export interface MockTest {
  id: string;
  title: string;
  exam: string;
  branch: string;
  topic: string;
  sourceMode: 'both' | 'pyqs_only' | 'generated_sets_only';
  questionCount: number;
  countOption: string;
  durationMinutes: number;
  markingScheme: MarkingScheme;
  maxMarks: number;
  sourceSummary: {
    pyqCount: number;
    generatedSetCount: number;
    patternFillCount: number;
  };
  questions?: MockTestQuestion[];
  status: 'in_progress' | 'submitted';
  answers?: Record<string, string>;
  timeTakenSeconds?: number;
  analysis?: MockTestAnalysis | null;
  createdAt?: string;
  submittedAt?: string | null;
}
