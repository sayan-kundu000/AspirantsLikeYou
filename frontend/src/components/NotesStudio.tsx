'use client';

import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  Database,
  ExternalLink,
  Layers,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getChaptersForSelection, getSubjectsForBranch } from '@/lib/syllabus';
import type { ExamInfo, GeneratedNoteSet, User } from '@/types';
import { MathText } from './MathText';

interface NotesStudioProps {
  exams: ExamInfo[];
  token: string;
  user: User;
  theme: 'dark' | 'light';
  onJumpToQuestionSets?: (topic: string) => void;
}

export function NotesStudio({
  exams,
  token,
  user,
  theme,
  onJumpToQuestionSets,
}: NotesStudioProps) {
  const [selectedExam, setSelectedExam] = useState(user.targetExam || 'JEE_MAIN');
  const [selectedBranch, setSelectedBranch] = useState(user.targetBranch || 'Physics');
  const [selectedSubject, setSelectedSubject] = useState('Physics');
  const [selectedChapter, setSelectedChapter] = useState('Electrostatics & Gauss Law');
  const [topic, setTopic] = useState('Electrostatics & Gauss Law');
  const [customTitle, setCustomTitle] = useState('');

  const [activeNote, setActiveNote] = useState<GeneratedNoteSet | null>(null);
  const [savedNotes, setSavedNotes] = useState<GeneratedNoteSet[]>([]);
  const [totalInDb, setTotalInDb] = useState(0);
  const [dbLimit, setDbLimit] = useState(35000);
  const [filterTopic, setFilterTopic] = useState('');

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isDark = theme === 'dark';
  const cardBg = isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white';
  const inputBg = isDark
    ? 'border-slate-700 bg-slate-950 text-slate-100'
    : 'border-slate-300 bg-slate-50 text-slate-900';
  const subText = isDark ? 'text-slate-400' : 'text-slate-600';

  const selectedExamObj = exams.find((e) => e.id === selectedExam);
  const availableSubjects = getSubjectsForBranch(selectedExamObj, selectedBranch);
  const effectiveSubject =
    selectedExam === 'GATE'
      ? availableSubjects.includes(selectedSubject)
        ? selectedSubject
        : availableSubjects[0] || selectedBranch
      : selectedBranch;
  const availableChapters = getChaptersForSelection(selectedExamObj, selectedBranch, effectiveSubject);

  async function refreshSavedNotes() {
    try {
      const params: Record<string, string> = {};
      if (filterTopic.trim()) params.search = filterTopic.trim();
      const res = await api.listNoteSets(params);
      setSavedNotes(res.notes);
      setTotalInDb(res.totalInDatabase);
      setDbLimit(res.limit);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    refreshSavedNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleGenerate(saveToDb: boolean) {
    const resolvedTopic =
      topic.trim() || (selectedChapter !== 'All Chapters' ? selectedChapter : effectiveSubject);
    if (!resolvedTopic) {
      setErrorMsg('Please select a chapter or enter a topic name to generate simple, detailed notes.');
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    setLoading(true);
    try {
      const res = await api.generateNoteSet(token, {
        exam: selectedExam,
        branch: selectedBranch,
        subject: effectiveSubject,
        chapter: selectedChapter,
        topic: resolvedTopic,
        title: customTitle.trim(),
        saveToDb,
      });
      setActiveNote(res.note);
      if (res.saved) {
        setStatusMsg(
          `Generated super-simple complete notes and added to Topic Notes Sets DB (${res.totalInDatabase} / ${res.limit}).`
        );
        await refreshSavedNotes();
      } else {
        setStatusMsg('Preview ready. Click "Add Notes Set to DB" to save.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate notes');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCurrentNoteToDb() {
    if (!activeNote) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.addNoteSetToDb(token, activeNote);
      setActiveNote(res.note);
      setStatusMsg(
        `Added "${res.note.title}" to Topic Notes Sets DB (${res.totalInDatabase} / ${res.limit}).`
      );
      await refreshSavedNotes();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save notes set');
    }
  }

  async function handleRemoveNote(id: string) {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.removeNoteSetFromDb(token, id);
      if (activeNote?.id === id) setActiveNote(null);
      setStatusMsg(`Removed note set from Topic Notes Sets DB (${res.totalInDatabase} / ${res.limit}).`);
      await refreshSavedNotes();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove note set');
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Generator Card */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <BookMarked className="h-5 w-5 text-emerald-400" />
              Super-Simple & Complete Topic Notes Model
            </h2>
            <p className={`mt-0.5 text-xs ${subText}`}>
              Turns any complex exam topic into crystal-clear intuition, complete formulas, worked PYQs, traps, and revision checklist.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <Database className="h-3.5 w-3.5" />
            Topic Notes Sets DB: {totalInDb.toLocaleString()} / {dbLimit.toLocaleString()}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Exam</label>
            <select
              value={selectedExam}
              onChange={(e) => {
                const nextExam = e.target.value;
                setSelectedExam(nextExam);
                const found = exams.find((x) => x.id === nextExam);
                const nextBranch = found?.branches[0] || 'General';
                setSelectedBranch(nextBranch);
                const subjs = getSubjectsForBranch(found, nextBranch);
                const nextSubj = subjs[0] || nextBranch;
                setSelectedSubject(nextSubj);
                const chaps = getChaptersForSelection(found, nextBranch, nextSubj);
                const nextChap = chaps[0] || 'All Chapters';
                setSelectedChapter(nextChap);
                setTopic(nextChap === 'All Chapters' ? '' : nextChap);
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>
              {selectedExam === 'GATE' ? 'GATE Branch' : 'Subject / Section'}
            </label>
            <select
              value={selectedBranch}
              onChange={(e) => {
                const nextBranch = e.target.value;
                setSelectedBranch(nextBranch);
                const subjs = getSubjectsForBranch(selectedExamObj, nextBranch);
                const nextSubj = subjs[0] || nextBranch;
                setSelectedSubject(nextSubj);
                const chaps = getChaptersForSelection(selectedExamObj, nextBranch, nextSubj);
                const nextChap = chaps[0] || 'All Chapters';
                setSelectedChapter(nextChap);
                setTopic(nextChap === 'All Chapters' ? '' : nextChap);
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              {(selectedExamObj?.branches || ['General']).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {selectedExam === 'GATE' && (
            <div>
              <label className={`mb-1 block text-xs font-medium ${subText}`}>Subject (GATE)</label>
              <select
                value={effectiveSubject}
                onChange={(e) => {
                  const nextSubj = e.target.value;
                  setSelectedSubject(nextSubj);
                  const chaps = getChaptersForSelection(selectedExamObj, selectedBranch, nextSubj);
                  const nextChap = chaps[0] || 'All Chapters';
                  setSelectedChapter(nextChap);
                  setTopic(nextChap === 'All Chapters' ? '' : nextChap);
                }}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
              >
                {availableSubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={selectedExam === 'GATE' ? '' : 'lg:col-span-2'}>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Chapter</label>
            <select
              value={
                selectedChapter === 'All Chapters' || availableChapters.includes(selectedChapter)
                  ? selectedChapter
                  : availableChapters[0] || 'All Chapters'
              }
              onChange={(e) => {
                const nextChap = e.target.value;
                setSelectedChapter(nextChap);
                setTopic(nextChap === 'All Chapters' ? '' : nextChap);
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              <option value="All Chapters">All Chapters</option>
              {availableChapters.map((chap) => (
                <option key={chap} value={chap}>
                  {chap}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Topic Focus</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Refine sub-topic..."
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            />
          </div>

          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Notes Title (Optional)</label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Auto-generated if empty"
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Writing Notes...' : 'Generate Preview Only'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            {loading ? 'Writing Notes...' : 'Generate & Add to Topic Notes Sets DB'}
          </button>
        </div>

        {statusMsg && (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Saved Topic-Generated Notes Sets Database */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            Saved Topic-Generated Notes Sets ({savedNotes.length} shown • {totalInDb}/{dbLimit} DB used)
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={filterTopic}
              onChange={(e) => setFilterTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && refreshSavedNotes()}
              placeholder="Filter saved notes by topic..."
              className={`rounded-lg border px-3 py-1.5 text-xs ${inputBg}`}
            />
            <button
              type="button"
              onClick={refreshSavedNotes}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-700 px-3 py-1.5 text-xs text-white"
            >
              <Search className="h-3.5 w-3.5" />
              Search
            </button>
          </div>
        </div>

        {savedNotes.length === 0 ? (
          <p className={`text-xs ${subText}`}>
            No notes sets saved yet. Generate super-simple detailed notes above and save them to the database!
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {savedNotes.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between rounded-xl border border-slate-700/50 p-3 text-xs"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate font-semibold">{n.title}</p>
                  <p className={`mt-0.5 truncate ${subText}`}>
                    {n.exam} • {n.branch} • {n.topic}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveNote(n)}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    Read
                  </button>
                  {n.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveNote(n.id!)}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                      title="Remove from Topic Notes Sets DB"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Note Reader */}
      {activeNote && (
        <div className={`rounded-2xl border p-6 ${cardBg}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/40 pb-3">
            <div>
              <h3 className="text-base font-bold">{activeNote.title}</h3>
              <p className={`text-xs ${subText}`}>
                {activeNote.exam} • {activeNote.branch} • {activeNote.provider} ({activeNote.model})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onJumpToQuestionSets && (
                <button
                  type="button"
                  onClick={() => onJumpToQuestionSets(activeNote.topic)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-400"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Practice Question Set
                </button>
              )}
              {!activeNote.id && (
                <button
                  type="button"
                  onClick={handleAddCurrentNoteToDb}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Notes Set to DB
                </button>
              )}
              {activeNote.id && (
                <button
                  type="button"
                  onClick={() => handleRemoveNote(activeNote.id!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove from DB
                </button>
              )}
            </div>
          </div>

          <MathText text={activeNote.content} className="text-sm" />

          {activeNote.references && activeNote.references.length > 0 && (
            <div className="mt-5 border-t border-slate-700/40 pt-3">
              <p className={`mb-2 text-[11px] font-semibold uppercase tracking-wider ${subText}`}>
                Sources ({activeNote.references.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {activeNote.references.map((ref, idx) => (
                  <a
                    key={idx}
                    href={ref.url || '#'}
                    target={ref.url ? '_blank' : undefined}
                    rel="noreferrer"
                    title={ref.snippet || ref.title}
                    className="inline-flex max-w-[280px] items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400 hover:border-emerald-400"
                  >
                    <span className="font-bold">[{idx + 1}]</span>
                    {ref.domain && (
                      <span className="rounded bg-slate-500/20 px-1 text-[10px] text-slate-300">
                        {ref.domain}
                      </span>
                    )}
                    <span className="truncate">{ref.title}</span>
                    {ref.url && <ExternalLink className="h-3 w-3 shrink-0" />}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
