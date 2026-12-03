import type {
  AnalyticsData,
  ChatMessage,
  ChatSession,
  ExamInfo,
  GeneratedNoteSet,
  GeneratedQuestionSet,
  MarkingScheme,
  MockTest,
  MockTestAnalysis,
  PatternAnalysis,
  PyqItem,
  User,
} from '@/types';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string; dbMode: string; pyqsCount: number }>('/api/health'),
  getExams: () => request<{ exams: ExamInfo[] }>('/api/pyqs/exams'),
  getProviders: () =>
    request<{
      activeMode: string;
      providers: Array<{ id: string; name: string; configured: boolean; model: string }>;
    }>('/api/chat/providers'),

  // Auth
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    targetExam: string;
    targetBranch: string;
  }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: (token: string) => request<{ user: User }>('/api/auth/me', {}, token),

  // Chat
  listSessions: (token: string) => request<{ sessions: ChatSession[] }>('/api/chat/sessions', {}, token),
  createSession: (
    token: string,
    payload: { title?: string; exam: string; branch: string; category: string }
  ) =>
    request<{ session: ChatSession }>(
      '/api/chat/sessions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  deleteSession: (token: string, sessionId: string) =>
    request<{ deleted: boolean }>(`/api/chat/sessions/${sessionId}`, { method: 'DELETE' }, token),
  getMessages: (token: string, sessionId: string) =>
    request<{ session: ChatSession; messages: ChatMessage[] }>(
      `/api/chat/sessions/${sessionId}/messages`,
      {},
      token
    ),
  sendMessage: (
    token: string,
    payload: {
      sessionId?: string;
      message: string;
      exam: string;
      branch: string;
      subject?: string;
      category: string;
    }
  ) =>
    request<{ session: ChatSession; userMessage: ChatMessage; assistantMessage: ChatMessage }>(
      '/api/chat/message',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  rateMessage: (token: string, messageId: string, rating: number, feedbackComment = '') =>
    request<{ message: ChatMessage }>(
      `/api/chat/messages/${messageId}/rate`,
      { method: 'POST', body: JSON.stringify({ rating, feedbackComment }) },
      token
    ),

  // PYQs & Resources
  listPyqs: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ count: number; pyqs: PyqItem[] }>(`/api/pyqs${qs ? `?${qs}` : ''}`);
  },
  syncHuggingFacePyqs: (payload: { datasetKey: string; subject?: string; limit?: number; offset?: number }) =>
    request<{ dataset: string; fetched: number; newlyAdded: number; pyqs: PyqItem[] }>('/api/pyqs/sync-hf', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleBookmark: (token: string, pyqId: string) =>
    request<{ bookmarked: boolean; bookmarkedPyqs: string[] }>(
      `/api/pyqs/${encodeURIComponent(pyqId)}/bookmark`,
      { method: 'POST' },
      token
    ),
  markSolved: (token: string, pyqId: string) =>
    request<{ solvedPyqs: string[] }>(`/api/pyqs/${encodeURIComponent(pyqId)}/solve`, { method: 'POST' }, token),

  getGateOverflowReleases: (branch = '') =>
    request<{
      repo: string;
      repoUrl: string;
      assets: Array<{
        releaseTag: string;
        releaseName: string;
        fileName: string;
        sizeMb: number;
        downloadUrl: string;
      }>;
    }>(`/api/resources/gate-overflow${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`),

  lookupWikipedia: (q: string) =>
    request<{ title: string; extract: string; url: string }>(
      `/api/resources/wikipedia?q=${encodeURIComponent(q)}`
    ),
  lookupPubChem: (name: string) =>
    request<{ cid: number; formula: string; molecularWeight: string; iupacName: string; smiles: string; url: string }>(
      `/api/resources/pubchem?name=${encodeURIComponent(name)}`
    ),
  lookupArxiv: (q: string) =>
    request<{ count: number; entries: Array<{ title: string; url: string; summary: string }> }>(
      `/api/resources/arxiv?q=${encodeURIComponent(q)}`
    ),

  // Preferences & Admin
  updatePreferences: (token: string, payload: Record<string, unknown>) =>
    request<{ user: User }>('/api/preferences', { method: 'PUT', body: JSON.stringify(payload) }, token),
  getAnalytics: (token: string) => request<AnalyticsData>('/api/admin/analytics', {}, token),

  // Topic-Generated Question Sets (Limit: 35,000)
  listQuestionSets: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      count: number;
      totalInDatabase: number;
      limit: number;
      remaining: number;
      presetCounts: number[];
      sets: GeneratedQuestionSet[];
    }>(`/api/question-sets${qs ? `?${qs}` : ''}`);
  },
  analyzePatterns: (payload: {
    exam: string;
    branch: string;
    subject?: string;
    chapter?: string;
    topic: string;
  }) =>
    request<{ analysis: PatternAnalysis }>('/api/question-sets/analyze-patterns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateQuestionSet: (
    token: string,
    payload: {
      exam: string;
      branch: string;
      subject?: string;
      chapter?: string;
      topic: string;
      count: number;
      countOption: string;
      title?: string;
      saveToDb: boolean;
    }
  ) =>
    request<{
      saved: boolean;
      totalInDatabase?: number;
      limit?: number;
      remaining?: number;
      set: GeneratedQuestionSet;
    }>(
      '/api/question-sets/generate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  addQuestionSetToDb: (token: string, payload: GeneratedQuestionSet) =>
    request<{ saved: boolean; totalInDatabase: number; limit: number; set: GeneratedQuestionSet }>(
      '/api/question-sets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  removeQuestionSetFromDb: (token: string, id: string) =>
    request<{ removed: boolean; totalInDatabase: number; limit: number; remaining: number }>(
      `/api/question-sets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // Topic-Generated Simple Detailed Notes Sets (Limit: 35,000)
  listNoteSets: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{
      count: number;
      totalInDatabase: number;
      limit: number;
      remaining: number;
      notes: GeneratedNoteSet[];
    }>(`/api/note-sets${qs ? `?${qs}` : ''}`);
  },
  generateNoteSet: (
    token: string,
    payload: {
      exam: string;
      branch: string;
      subject?: string;
      chapter?: string;
      topic: string;
      title?: string;
      saveToDb: boolean;
    }
  ) =>
    request<{
      saved: boolean;
      totalInDatabase?: number;
      limit?: number;
      remaining?: number;
      note: GeneratedNoteSet;
    }>('/api/note-sets/generate', { method: 'POST', body: JSON.stringify(payload) }, token),
  addNoteSetToDb: (token: string, payload: GeneratedNoteSet) =>
    request<{ saved: boolean; totalInDatabase: number; limit: number; note: GeneratedNoteSet }>(
      '/api/note-sets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  removeNoteSetFromDb: (token: string, id: string) =>
    request<{ removed: boolean; totalInDatabase: number; limit: number; remaining: number }>(
      `/api/note-sets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // Mock Tests (Arranged from PYQs + Generated Sets, Exam-based Marking & Analysis)
  listMockTests: (token: string) =>
    request<{
      mockTests: MockTest[];
      presetCounts: number[];
      markingSchemes: Record<string, MarkingScheme>;
    }>('/api/mock-tests', {}, token),
  getMockTest: (token: string, id: string) =>
    request<{ mockTest: MockTest }>(`/api/mock-tests/${encodeURIComponent(id)}`, {}, token),
  arrangeMockTest: (
    token: string,
    payload: {
      exam: string;
      branch: string;
      subject?: string;
      chapter?: string;
      topic?: string;
      count: number;
      countOption: string;
      sourceMode: 'both' | 'pyqs_only' | 'generated_sets_only';
      selectedSetIds?: string[];
      title?: string;
    }
  ) =>
    request<{ mockTest: MockTest }>(
      '/api/mock-tests/arrange',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  submitMockTest: (
    token: string,
    id: string,
    payload: { answers: Record<string, string>; timeTakenSeconds: number }
  ) =>
    request<{ mockTest: MockTest; analysis: MockTestAnalysis }>(
      `/api/mock-tests/${encodeURIComponent(id)}/submit`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  deleteMockTest: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/api/mock-tests/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
};
