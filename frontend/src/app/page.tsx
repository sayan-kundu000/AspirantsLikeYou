'use client';

import React, { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Bot,
  ClipboardCheck,
  ExternalLink,
  Layers,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Send,
  Settings,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { api, API_URL } from '@/lib/api';
import { getSubjectsForBranch } from '@/lib/syllabus';
import type { ChatCategory, ChatMessage, ChatSession, ExamInfo, PyqItem, User } from '@/types';
import { AuthPanel } from '@/components/AuthPanel';
import { MathText } from '@/components/MathText';
import { PyqExplorer } from '@/components/PyqExplorer';
import { PatternSetsStudio } from '@/components/PatternSetsStudio';
import { NotesStudio } from '@/components/NotesStudio';
import { MockTestStudio } from '@/components/MockTestStudio';
import { AdminDashboard } from '@/components/AdminDashboard';
import { SettingsModal } from '@/components/SettingsModal';

const CATEGORIES: Array<{ id: ChatCategory; label: string }> = [
  { id: 'doubt-solver', label: 'Doubt Solver' },
  { id: 'pyq-practice', label: 'PYQ Walkthrough' },
  { id: 'concept-deep-dive', label: 'Concept Deep-Dive' },
  { id: 'formula-sheet', label: 'Formula Sheet' },
  { id: 'mock-strategy', label: 'Exam Strategy' },
];

const STARTER_PROMPTS: Record<string, string[]> = {
  JEE_MAIN: [
    'Derive capacitor energy change with dielectric constant K=4 when battery stays connected',
    'Explain King property for definite integration with a JEE Main PYQ',
    'Why is XeF4 square planar? Explain hybridisation',
  ],
  JEE_ADV: [
    'Calculate rotational kinetic energy fraction for a rolling solid sphere',
    'Explain how to solve complex locus problems in JEE Advanced',
  ],
  NEET: [
    'Compare C3 and C4 pathways (PEPcase vs RuBisCO) for NEET Biology',
    'Explain neuronal depolarization and Na+ influx',
  ],
  GATE: [
    'Solve T(n) = 2T(n/2) + n log n using Master Theorem (GATE CS)',
    'Explain PCA eigenvectors & covariance matrix for GATE DA',
    'Calculate Otto cycle thermal efficiency for r=8, gamma=1.4 (GATE ME)',
    'Explain Routh-Hurwitz stability criterion (GATE EE)',
  ],
  CAT: [
    'Explain harmonic mean shortcut for average speed problems in CAT QA',
    'How to structure 3-set Venn diagrams in CAT DILR?',
  ],
  MAT: ['Explain successive percentage change shortcut for MAT Quantitative'],
  XAT: ['How should I approach ethical stakeholder dilemmas in XAT Decision Making?'],
};

export default function HomePage() {
  const [exams, setExams] = useState<ExamInfo[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  const [activeTab, setActiveTab] = useState<'chat' | 'pyqs' | 'sets' | 'notes' | 'mocks' | 'admin'>('chat');
  const [studioTopic, setStudioTopic] = useState('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [selectedExam, setSelectedExam] = useState('JEE_MAIN');
  const [selectedBranch, setSelectedBranch] = useState('Physics');
  const [selectedChatSubject, setSelectedChatSubject] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState<ChatCategory>('doubt-solver');
  const [isTyping, setIsTyping] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [providersInfo, setProvidersInfo] = useState<
    Array<{ id: string; name: string; configured: boolean; model: string }>
  >([]);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Load exam catalog, URL tab, & restore session
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam && ['chat', 'pyqs', 'sets', 'notes', 'mocks', 'admin'].includes(tabParam)) {
        setActiveTab(tabParam as 'chat' | 'pyqs' | 'sets' | 'notes' | 'mocks' | 'admin');
      }
    }

    api.getExams().then((res) => setExams(res.exams)).catch(() => {});
    api.getProviders().then((res) => setProvidersInfo(res.providers)).catch(() => {});

    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('aly_token') : null;
    if (!savedToken) {
      setBooting(false);
      return;
    }
    api
      .me(savedToken)
      .then((res) => {
        setToken(savedToken);
        setUser(res.user);
        setSelectedExam(res.user.targetExam || 'JEE_MAIN');
        setSelectedBranch(res.user.targetBranch || 'Physics');
      })
      .catch(() => {
        localStorage.removeItem('aly_token');
      })
      .finally(() => setBooting(false));
  }, []);

  // Connect Socket.io & fetch sessions when authenticated
  useEffect(() => {
    if (!token || !user) return;

    api
      .listSessions(token)
      .then((res) => {
        setSessions(res.sessions);
        if (res.sessions.length > 0 && !activeSessionId) {
          setActiveSessionId(res.sessions[0].id);
        }
      })
      .catch(() => {});

    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('chat:typing', (payload: { sessionId: string; isTyping: boolean }) => {
      setIsTyping(payload.isTyping);
    });
    socket.on('chat:user_message', (payload: { session: ChatSession; message: ChatMessage }) => {
      setMessages((prev) =>
        prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
      );
      setSessions((prev) => {
        const exists = prev.some((s) => s.id === payload.session.id);
        return exists
          ? prev.map((s) => (s.id === payload.session.id ? payload.session : s))
          : [payload.session, ...prev];
      });
      setActiveSessionId(payload.session.id);
    });
    socket.on('chat:assistant_message', (payload: { session: ChatSession; message: ChatMessage }) => {
      setIsTyping(false);
      setMessages((prev) =>
        prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
      );
      setSessions((prev) => prev.map((s) => (s.id === payload.session.id ? payload.session : s)));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id]);

  // Fetch messages when active session changes
  useEffect(() => {
    if (!token || !activeSessionId) {
      setMessages([]);
      return;
    }
    socketRef.current?.emit('session:join', { sessionId: activeSessionId });
    api
      .getMessages(token, activeSessionId)
      .then((res) => {
        setMessages(res.messages);
        if (res.session) {
          setSelectedExam(res.session.exam);
          setSelectedBranch(res.session.branch);
          setSelectedCategory(res.session.category);
        }
      })
      .catch(() => {});
  }, [token, activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (activeTab === 'chat') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', activeTab);
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeTab]);

  function handleAuthenticated(nextToken: string, nextUser: User) {
    localStorage.setItem('aly_token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setSelectedExam(nextUser.targetExam || 'JEE_MAIN');
    setSelectedBranch(nextUser.targetBranch || 'Physics');
  }

  function handleLogout() {
    localStorage.removeItem('aly_token');
    socketRef.current?.disconnect();
    setToken(null);
    setUser(null);
    setSessions([]);
    setMessages([]);
    setActiveSessionId(null);
  }

  async function handleNewChat() {
    if (!token) return;
    const res = await api.createSession(token, {
      title: `${selectedExam} (${selectedBranch}) Session`,
      exam: selectedExam,
      branch: selectedBranch,
      category: selectedCategory,
    });
    setSessions((prev) => [res.session, ...prev]);
    setActiveSessionId(res.session.id);
    setMessages([]);
    setActiveTab('chat');
  }

  async function handleDeleteSession(id: string) {
    if (!token) return;
    await api.deleteSession(token, id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setMessages([]);
    }
  }

  async function sendPrompt(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || !token || isTyping) return;
    setInputText('');

    if (socketRef.current && socketConnected) {
      setIsTyping(true);
      socketRef.current.emit(
        'chat:send',
        {
          sessionId: activeSessionId || undefined,
          message: clean,
          exam: selectedExam,
          branch: selectedBranch,
          subject: selectedExam === 'GATE' && selectedChatSubject !== 'ALL' ? selectedChatSubject : '',
          category: selectedCategory,
        },
        (ack: { error?: string; session?: ChatSession }) => {
          if (ack?.error) {
            setIsTyping(false);
          } else if (ack?.session) {
            setActiveSessionId(ack.session.id);
          }
        }
      );
      return;
    }

    // REST fallback if socket is reconnecting
    setIsTyping(true);
    try {
      const res = await api.sendMessage(token, {
        sessionId: activeSessionId || undefined,
        message: clean,
        exam: selectedExam,
        branch: selectedBranch,
        subject: selectedExam === 'GATE' && selectedChatSubject !== 'ALL' ? selectedChatSubject : '',
        category: selectedCategory,
      });
      setActiveSessionId(res.session.id);
      setSessions((prev) => {
        const exists = prev.some((s) => s.id === res.session.id);
        return exists
          ? prev.map((s) => (s.id === res.session.id ? res.session : s))
          : [res.session, ...prev];
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } finally {
      setIsTyping(false);
    }
  }

  async function handleRateMessage(messageId: string, rating: number) {
    if (!token) return;
    const res = await api.rateMessage(token, messageId, rating);
    setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
  }

  async function handleToggleTheme() {
    if (!token || !user) return;
    const nextTheme = user.preferences?.theme === 'dark' ? 'light' : 'dark';
    const res = await api.updatePreferences(token, { theme: nextTheme });
    setUser(res.user);
  }

  function handleAskAiAboutPyq(pyq: PyqItem) {
    setSelectedExam(pyq.exam);
    setSelectedBranch(pyq.branch);
    setSelectedCategory('pyq-practice');
    setActiveTab('chat');
    const prompt = `Explain this ${pyq.exam} (${pyq.year}, ${pyq.branch} — ${pyq.topic}) PYQ step-by-step and highlight common traps:\n\n${pyq.question}\n\nOptions: ${pyq.options.join(' | ')}`;
    sendPrompt(prompt);
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Initializing AspirantsLikeYou...
      </div>
    );
  }

  if (!token || !user) {
    return <AuthPanel exams={exams} onAuthenticated={handleAuthenticated} />;
  }

  const theme = user.preferences?.theme || 'dark';
  const isDark = theme === 'dark';
  const selectedExamObj = exams.find((e) => e.id === selectedExam);
  const chatbotName = user.preferences?.chatbotName || 'Acharya AI';
  const configuredLlm = providersInfo.find((p) => p.configured && p.id !== 'local');

  const shellBg = isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
  const sidebarBg = isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white';
  const panelBorder = isDark ? 'border-slate-800' : 'border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className={`flex h-screen flex-col md:flex-row ${shellBg}`}>
      {/* Sidebar */}
      <aside className={`flex w-full shrink-0 flex-col border-b md:w-72 md:border-b-0 md:border-r ${sidebarBg}`}>
        <div className={`flex items-center justify-between border-b p-4 ${panelBorder}`}>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight">AspirantsLikeYou</h1>
              <p className={`text-[11px] ${mutedText}`}>{chatbotName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleTheme}
            title="Toggle theme"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/15"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className={`grid grid-cols-2 gap-1 border-b p-2 ${panelBorder}`}>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              activeTab === 'chat'
                ? 'bg-indigo-600 text-white'
                : `${mutedText} hover:bg-slate-500/10`
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            AI Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pyqs')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              activeTab === 'pyqs'
                ? 'bg-indigo-600 text-white'
                : `${mutedText} hover:bg-slate-500/10`
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            PYQ Hub
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sets')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              activeTab === 'sets'
                ? 'bg-indigo-600 text-white'
                : `${mutedText} hover:bg-slate-500/10`
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Pattern Sets
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              activeTab === 'notes'
                ? 'bg-emerald-600 text-white'
                : `${mutedText} hover:bg-slate-500/10`
            }`}
          >
            <BookMarked className="h-3.5 w-3.5" />
            Simple Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mocks')}
            className={`col-span-2 flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              activeTab === 'mocks'
                ? 'bg-amber-600 text-white'
                : `${mutedText} hover:bg-slate-500/10`
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Mock Tests & Analysis
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`col-span-2 flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                activeTab === 'admin'
                  ? 'bg-indigo-600 text-white'
                  : `${mutedText} hover:bg-slate-500/10`
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Admin Analytics
            </button>
          )}
        </div>

        {/* New Chat + History */}
        <div className="flex-1 overflow-y-auto p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New Study Chat
          </button>

          <p className={`mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
            Chat History ({sessions.length})
          </p>
          <div className="space-y-1">
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`group flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                  activeSessionId === s.id && activeTab === 'chat'
                    ? 'bg-indigo-600/20 text-indigo-400'
                    : 'hover:bg-slate-500/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveSessionId(s.id);
                    setActiveTab('chat');
                  }}
                  className="flex-1 truncate text-left"
                >
                  <p className="truncate font-medium">{s.title}</p>
                  <p className={`text-[10px] ${mutedText}`}>
                    {s.exam} • {s.branch}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(s.id)}
                  className="ml-2 opacity-0 transition group-hover:opacity-100 hover:text-rose-400"
                  title="Delete chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* User Footer */}
        <div className={`border-t p-3 text-xs ${panelBorder}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="truncate">
              <p className="truncate font-semibold">{user.name}</p>
              <p className={`truncate text-[11px] ${mutedText}`}>
                {user.targetExam} • {user.solvedPyqs.length} solved
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="rounded-lg p-1.5 hover:bg-slate-500/15"
                title="Personalize AI Tutor"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px]">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3 text-amber-400" />}
              {socketConnected ? 'Socket.io Live' : 'REST Mode'}
            </span>
            <span className={mutedText}>
              AI: {configuredLlm ? configuredLlm.id.toUpperCase() : 'Local Tutor'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {activeTab === 'pyqs' && (
          <div className="flex-1 overflow-y-auto">
            <PyqExplorer
              exams={exams}
              token={token}
              user={user}
              onUserUpdate={setUser}
              onAskAiAboutPyq={handleAskAiAboutPyq}
              theme={theme}
            />
          </div>
        )}

        {activeTab === 'sets' && (
          <div className="flex-1 overflow-y-auto">
            <PatternSetsStudio
              exams={exams}
              token={token}
              user={user}
              theme={theme}
              initialTopic={studioTopic}
            />
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="flex-1 overflow-y-auto">
            <NotesStudio
              exams={exams}
              token={token}
              user={user}
              theme={theme}
              onJumpToQuestionSets={(t) => {
                setStudioTopic(t);
                setActiveTab('sets');
              }}
            />
          </div>
        )}

        {activeTab === 'mocks' && (
          <div className="flex-1 overflow-y-auto">
            <MockTestStudio
              exams={exams}
              token={token}
              user={user}
              theme={theme}
              onAskAiAboutQuestion={handleAskAiAboutPyq}
            />
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="flex-1 overflow-y-auto">
            <AdminDashboard token={token} theme={theme} />
          </div>
        )}

        {activeTab === 'chat' && (
          <>
            {/* Top Context Selectors */}
            <header className={`flex flex-wrap items-center gap-2 border-b px-4 py-3 ${panelBorder}`}>
              <select
                value={selectedExam}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedExam(next);
                  setSelectedChatSubject('ALL');
                  const found = exams.find((x) => x.id === next);
                  if (found && found.branches.length > 0) setSelectedBranch(found.branches[0]);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                }`}
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  setSelectedChatSubject('ALL');
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                }`}
              >
                {(selectedExamObj?.branches || ['General']).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              {selectedExam === 'GATE' && (
                <select
                  value={selectedChatSubject}
                  onChange={(e) => setSelectedChatSubject(e.target.value)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                  }`}
                >
                  <option value="ALL">All {selectedBranch} Subjects</option>
                  {getSubjectsForBranch(selectedExamObj, selectedBranch).map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as ChatCategory)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                }`}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setActiveTab('pyqs')}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-400 hover:bg-indigo-500/20"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Browse {selectedExamObj?.shortName || selectedExam} PYQs
              </button>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6">
              {messages.length === 0 ? (
                <div className="mx-auto max-w-2xl py-10 text-center">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h2 className="text-xl font-bold">
                    Ask {chatbotName} ({selectedExamObj?.shortName || selectedExam} • {selectedBranch})
                  </h2>
                  <p className={`mt-2 text-xs ${mutedText}`}>
                    Real-time WebSocket doubt solving with automatic PYQ, Wikipedia & PubChem context.
                  </p>
                  <div className="mt-6 grid gap-2 text-left">
                    {(STARTER_PROMPTS[selectedExam] || STARTER_PROMPTS.JEE_MAIN).map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => sendPrompt(sample)}
                        className={`rounded-xl border px-4 py-3 text-xs transition hover:border-indigo-500 ${
                          isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
                        }`}
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-3xl space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                          msg.role === 'user'
                            ? 'bg-indigo-600 text-white'
                            : isDark
                            ? 'border border-slate-800 bg-slate-900 text-slate-100'
                            : 'border border-slate-200 bg-white text-slate-900 shadow-sm'
                        }`}
                      >
                        <MathText text={msg.content} />

                        {msg.role === 'assistant' && msg.references && msg.references.length > 0 && (
                          <div className="mt-3 border-t border-slate-500/20 pt-2.5">
                            <p className={`mb-1.5 text-[10px] font-semibold uppercase tracking-wider ${mutedText}`}>
                              Sources ({msg.references.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.references.map((ref, rIdx) => (
                                <a
                                  key={rIdx}
                                  href={ref.url || '#'}
                                  target={ref.url ? '_blank' : undefined}
                                  rel="noreferrer"
                                  title={ref.snippet || ref.title}
                                  className="inline-flex max-w-[260px] items-center gap-1 rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2 py-1 text-[11px] text-indigo-300 hover:border-indigo-400"
                                >
                                  <span className="font-bold text-indigo-400">[{rIdx + 1}]</span>
                                  {ref.domain && (
                                    <span className="rounded bg-slate-500/20 px-1 text-[10px] text-slate-300">
                                      {ref.domain}
                                    </span>
                                  )}
                                  <span className="truncate">{ref.title}</span>
                                  {ref.url && <ExternalLink className="h-2.5 w-2.5 shrink-0" />}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.role === 'assistant' && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-500/20 pt-2 text-[11px]">
                            <span className={mutedText}>
                              {msg.provider || 'local'} • {msg.latencyMs || 0}ms
                              {msg.cached ? ' • cached' : ''}
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => handleRateMessage(msg.id, star)}
                                  className={`${
                                    (msg.rating || 0) >= star ? 'text-yellow-400' : 'text-slate-500'
                                  } hover:text-yellow-300`}
                                  title={`Rate ${star}/5`}
                                >
                                  <Star className="h-3.5 w-3.5 fill-current" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className={`text-xs italic ${mutedText}`}>
                      {chatbotName} is thinking & checking free PYQ/concept sources...
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(inputText);
              }}
              className={`border-t p-3 md:p-4 ${panelBorder}`}
            >
              <div className="mx-auto flex max-w-3xl gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`Ask ${chatbotName} any ${selectedExamObj?.shortName || selectedExam} (${selectedBranch}) doubt or formula...`}
                  className={`flex-1 rounded-xl border px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none ${
                    isDark
                      ? 'border-slate-700 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isTyping}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </div>
            </form>
          </>
        )}
      </main>

      {showSettings && (
        <SettingsModal
          user={user}
          token={token}
          exams={exams}
          onClose={() => setShowSettings(false)}
          onSaved={(updated) => setUser(updated)}
        />
      )}
    </div>
  );
}
