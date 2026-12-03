'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '@/lib/api';
import type { ExamInfo, ResponseStyle, ThemeMode, User } from '@/types';

interface SettingsModalProps {
  user: User;
  token: string;
  exams: ExamInfo[];
  onClose: () => void;
  onSaved: (updated: User) => void;
}

export function SettingsModal({ user, token, exams, onClose, onSaved }: SettingsModalProps) {
  const [chatbotName, setChatbotName] = useState(user.preferences?.chatbotName || 'Acharya AI');
  const [theme, setTheme] = useState<ThemeMode>(user.preferences?.theme || 'dark');
  const [responseStyle, setResponseStyle] = useState<ResponseStyle>(
    user.preferences?.responseStyle || 'step-by-step'
  );
  const [targetExam, setTargetExam] = useState(user.targetExam || 'JEE_MAIN');
  const [targetBranch, setTargetBranch] = useState(user.targetBranch || 'Physics');
  const [saving, setSaving] = useState(false);

  const selectedExamObj = exams.find((e) => e.id === targetExam) || exams[0];

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updatePreferences(token, {
        chatbotName,
        theme,
        responseStyle,
        targetExam,
        targetBranch,
      });
      onSaved(res.user);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold">Personalize Your AI Tutor</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Chatbot Name</label>
            <input
              type="text"
              value={chatbotName}
              onChange={(e) => setChatbotName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Theme Mode</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
              >
                <option value="dark">Dark Mode</option>
                <option value="light">Light Mode</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Tutor Style</label>
              <select
                value={responseStyle}
                onChange={(e) => setResponseStyle(e.target.value as ResponseStyle)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
              >
                <option value="step-by-step">Step-by-Step</option>
                <option value="concise">Concise Formula-First</option>
                <option value="socratic">Socratic Hints</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Default Exam</label>
              <select
                value={targetExam}
                onChange={(e) => {
                  const next = e.target.value;
                  setTargetExam(next);
                  const found = exams.find((x) => x.id === next);
                  if (found && found.branches.length > 0) setTargetBranch(found.branches[0]);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Branch / Subject</label>
              <select
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
              >
                {(selectedExamObj?.branches || ['General']).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
