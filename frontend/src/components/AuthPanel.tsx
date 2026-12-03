'use client';

import React, { useState } from 'react';
import { BookOpen, GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import type { ExamInfo, User } from '@/types';

interface AuthPanelProps {
  exams: ExamInfo[];
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthPanel({ exams, onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetExam, setTargetExam] = useState('JEE_MAIN');
  const [targetBranch, setTargetBranch] = useState('Physics');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedExamObj = exams.find((e) => e.id === targetExam) || exams[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ name, email, password, targetExam, targetBranch });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoEmail: string, demoPass: string) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login(demoEmail, demoPass);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl md:grid-cols-2">
        {/* Left Hero */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-8">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Real-Time AI Exam Mentor & Free PYQ Hub
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">AspirantsLikeYou</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Built for <span className="font-semibold text-white">JEE Mains & Advanced</span>,{' '}
              <span className="font-semibold text-white">NEET UG</span>,{' '}
              <span className="font-semibold text-white">GATE (CS, DA, ME, CE, EE, EC, CH)</span>, and{' '}
              <span className="font-semibold text-white">CAT, MAT, XAT</span>.
            </p>
            <div className="mt-6 space-y-3 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <span>
                  Live sync with open datasets: Hugging Face NalandaBench & MedMCQA, GATEOverflow GO-PDFs,
                  Wikipedia, PubChem, and arXiv APIs.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Multi-provider Free AI Tutor (Gemini / Groq / OpenRouter + Local Smart Tutor fallback)
                  over Socket.io with full LaTeX rendering.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Persistent chat history, PYQ practice & bookmarks, personalization, and admin analytics.
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Instant Demo Accounts
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('aspirant@aspirantslikeyou.in', 'Aspirant@123')}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Demo Aspirant Login
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('admin@aspirantslikeyou.in', 'Admin@123')}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                Demo Admin Login
              </button>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8">
          <div className="mb-6 flex gap-2 rounded-lg bg-slate-800/70 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Target Exam</label>
                  <select
                    value={targetExam}
                    onChange={(e) => {
                      const nextExam = e.target.value;
                      setTargetExam(nextExam);
                      const found = exams.find((x) => x.id === nextExam);
                      if (found && found.branches.length > 0) {
                        setTargetBranch(found.branches[0]);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Branch / Subject</label>
                  <select
                    value={targetBranch}
                    onChange={(e) => setTargetBranch(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {(selectedExamObj?.branches || ['General']).map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Aspirant Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
