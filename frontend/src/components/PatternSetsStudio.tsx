'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Layers,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getChaptersForSelection, getSubjectsForBranch } from '@/lib/syllabus';
import type { ExamInfo, GeneratedQuestionSet, PatternAnalysis, User } from '@/types';
import { MathText } from './MathText';

const COUNT_PRESETS = [25, 35, 50, 70, 100, 125, 150, 250];
const PAGE_SIZE = 25;

interface PatternSetsStudioProps {
  exams: ExamInfo[];
  token: string;
  user: User;
  theme: 'dark' | 'light';
  initialTopic?: string;
}

export function PatternSetsStudio({
  exams,
  token,
  user,
  theme,
  initialTopic = '',
}: PatternSetsStudioProps) {
  const [selectedExam, setSelectedExam] = useState(user.targetExam || 'JEE_MAIN');
  const [selectedBranch, setSelectedBranch] = useState(user.targetBranch || 'Physics');
  const [selectedSubject, setSelectedSubject] = useState('Physics');
  const [selectedChapter, setSelectedChapter] = useState('Electrostatics & Gauss Law');
  const [topic, setTopic] = useState(initialTopic || 'Electrostatics & Gauss Law');
  const [customTitle, setCustomTitle] = useState('');

  const [countOption, setCountOption] = useState<string>('25');
  const [customCount, setCustomCount] = useState<number>(40);

  const [analysis, setAnalysis] = useState<PatternAnalysis | null>(null);
  const [activeSet, setActiveSet] = useState<GeneratedQuestionSet | null>(null);
  const [savedSets, setSavedSets] = useState<GeneratedQuestionSet[]>([]);
  const [totalInDb, setTotalInDb] = useState(0);
  const [dbLimit, setDbLimit] = useState(35000);
  const [filterTopic, setFilterTopic] = useState('');

  const [loadingGen, setLoadingGen] = useState(false);
  const [loadingAnalyze, setLoadingAnalyze] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});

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

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  async function refreshSavedSets() {
    try {
      const params: Record<string, string> = {};
      if (filterTopic.trim()) params.search = filterTopic.trim();
      const res = await api.listQuestionSets(params);
      setSavedSets(res.sets);
      setTotalInDb(res.totalInDatabase);
      setDbLimit(res.limit);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    refreshSavedSets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAnalyzePatterns() {
    setErrorMsg('');
    setLoadingAnalyze(true);
    try {
      const res = await api.analyzePatterns({
        exam: selectedExam,
        branch: selectedBranch,
        subject: effectiveSubject,
        chapter: selectedChapter,
        topic: topic.trim(),
      });
      setAnalysis(res.analysis);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pattern analysis failed');
    } finally {
      setLoadingAnalyze(false);
    }
  }

  async function handleGenerate(saveToDb: boolean) {
    setErrorMsg('');
    setStatusMsg('');
    const effectiveCount =
      countOption === 'Custom' ? Number(customCount) : Number(countOption);
    if (!Number.isFinite(effectiveCount) || effectiveCount < 1 || effectiveCount > 500) {
      setErrorMsg('Please choose a valid number of questions between 1 and 500.');
      return;
    }
    setLoadingGen(true);
    try {
      const res = await api.generateQuestionSet(token, {
        exam: selectedExam,
        branch: selectedBranch,
        subject: effectiveSubject,
        chapter: selectedChapter,
        topic:
          topic.trim() ||
          (selectedChapter !== 'All Chapters' ? selectedChapter : effectiveSubject),
        count: effectiveCount,
        countOption,
        title: customTitle.trim(),
        saveToDb,
      });
      setActiveSet(res.set);
      setAnalysis(res.set.patternAnalysis);
      setPage(0);
      setAnswers({});
      if (res.saved) {
        setStatusMsg(
          `Generated ${res.set.questionCount} pattern-based questions and added to Topic Question Sets DB (${res.totalInDatabase} / ${res.limit}).`
        );
        await refreshSavedSets();
      } else {
        setStatusMsg(
          `Generated ${res.set.questionCount} questions in preview. Click "Add Set to DB" to save.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate question set');
    } finally {
      setLoadingGen(false);
    }
  }

  async function handleAddCurrentSetToDb() {
    if (!activeSet) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.addQuestionSetToDb(token, activeSet);
      setActiveSet(res.set);
      setStatusMsg(
        `Added "${res.set.title}" to Topic Question Sets DB (${res.totalInDatabase} / ${res.limit}).`
      );
      await refreshSavedSets();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add set to database');
    }
  }

  async function handleRemoveSet(id: string) {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.removeQuestionSetFromDb(token, id);
      if (activeSet?.id === id) setActiveSet(null);
      setStatusMsg(
        `Removed set from Topic Question Sets DB (${res.totalInDatabase} / ${res.limit}).`
      );
      await refreshSavedSets();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove set');
    }
  }

  const questions = activeSet?.questions || [];
  const totalPages = Math.max(1, Math.ceil(questions.length / PAGE_SIZE));
  const visibleQuestions = questions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const correctScore = questions.reduce(
    (acc, q) => (answers[q.qIndex] === q.correctAnswer ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header & Generator Controls */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Layers className="h-5 w-5 text-indigo-400" />
              PYQ Pattern Analyzer & Custom Practice Question Set Model
            </h2>
            <p className={`mt-0.5 text-xs ${subText}`}>
              Detects patterns from PYQs and synthesizes custom practice sets (25 to 250 or Custom).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-400">
            <Database className="h-3.5 w-3.5" />
            Topic Question Sets DB: {totalInDb.toLocaleString()} / {dbLimit.toLocaleString()}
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
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Set Title (Optional)</label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Auto-generated if empty"
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            />
          </div>
        </div>

        {/* Question Count Selector: 25, 35, 50, 70, 100, 125, 150, 250, Custom */}
        <div className="mt-4">
          <label className={`mb-2 block text-xs font-semibold ${subText}`}>
            Number of Questions to Practice
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {COUNT_PRESETS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setCountOption(String(num))}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${countOption === String(num)
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-700/60 hover:border-indigo-400'
                  }`}
              >
                {num} Qs
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCountOption('Custom')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${countOption === 'Custom'
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-700/60 hover:border-indigo-400'
                }`}
            >
              Custom
            </button>
            {countOption === 'Custom' && (
              <input
                type="number"
                min={1}
                max={500}
                value={customCount}
                onChange={(e) => setCustomCount(Number(e.target.value))}
                className={`w-28 rounded-lg border px-3 py-1.5 text-xs ${inputBg}`}
                placeholder="1 - 500"
              />
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loadingAnalyze}
            onClick={handleAnalyzePatterns}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/20 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loadingAnalyze ? 'Analyzing...' : 'Inspect PYQ Patterns'}
          </button>
          <button
            type="button"
            disabled={loadingGen}
            onClick={() => handleGenerate(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/20 disabled:opacity-50"
          >
            {loadingGen ? 'Generating...' : 'Generate Preview Only'}
          </button>
          <button
            type="button"
            disabled={loadingGen}
            onClick={() => handleGenerate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            {loadingGen ? 'Generating...' : 'Generate & Add to Topic Question Sets DB'}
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

        {analysis && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
            <p className="font-semibold text-amber-400">Detected PYQ Pattern Blueprint</p>
            <p className="mt-1">{analysis.summary}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {analysis.recurringConcepts.map((c) => (
                <span key={c} className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Saved Topic-Generated Question Sets Database */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            Saved Topic-Generated Question Sets ({savedSets.length} shown • {totalInDb}/{dbLimit} DB used)
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={filterTopic}
              onChange={(e) => setFilterTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && refreshSavedSets()}
              placeholder="Filter saved sets by topic..."
              className={`rounded-lg border px-3 py-1.5 text-xs ${inputBg}`}
            />
            <button
              type="button"
              onClick={refreshSavedSets}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-700 px-3 py-1.5 text-xs text-white"
            >
              <Search className="h-3.5 w-3.5" />
              Search
            </button>
          </div>
        </div>

        {savedSets.length === 0 ? (
          <p className={`text-xs ${subText}`}>
            No question sets saved yet. Generate a 25–250 or Custom set above and add it to the database!
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {savedSets.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-700/50 p-3 text-xs"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate font-semibold">{s.title}</p>
                  <p className={`mt-0.5 ${subText}`}>
                    {s.exam} • {s.branch} • {s.topic} • <strong>{s.questionCount} Qs</strong>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSet(s);
                      setAnalysis(s.patternAnalysis);
                      setPage(0);
                      setAnswers({});
                    }}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Practice
                  </button>
                  {s.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSet(s.id!)}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                      title="Remove from Topic Question Sets DB"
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

      {/* Active Question Set Practice View */}
      {activeSet && (
        <div className={`rounded-2xl border p-5 ${cardBg}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/40 pb-3">
            <div>
              <h3 className="text-base font-bold">{activeSet.title}</h3>
              <p className={`text-xs ${subText}`}>
                {activeSet.questionCount} Questions • Score: {correctScore} / {Object.keys(answers).length} attempted
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!activeSet.id && (
                <button
                  type="button"
                  onClick={handleAddCurrentSetToDb}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Set to DB
                </button>
              )}
              {activeSet.id && (
                <button
                  type="button"
                  onClick={() => handleRemoveSet(activeSet.id!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove from DB
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {visibleQuestions.map((q) => {
              const letters = ['A', 'B', 'C', 'D'];
              const picked = answers[q.qIndex];
              const isAnswered = Boolean(picked);
              return (
                <div key={q.qIndex} className="rounded-xl border border-slate-700/50 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-indigo-400">
                      Q{q.qIndex}. ({q.difficulty} • {q.patternTag})
                    </span>
                    {isAnswered && picked === q.correctAnswer && (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                      </span>
                    )}
                  </div>
                  <MathText text={q.question} className="text-sm" />
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, idx) => {
                      const letter = letters[idx] || String(idx + 1);
                      let style = 'border-slate-700/60 hover:border-indigo-400';
                      if (isAnswered) {
                        if (letter === q.correctAnswer) {
                          style = 'border-emerald-500 bg-emerald-500/15 text-emerald-300';
                        } else if (letter === picked) {
                          style = 'border-rose-500 bg-rose-500/15 text-rose-300';
                        }
                      }
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.qIndex]: letter }))}
                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${style}`}
                        >
                          <span className="font-bold">{letter}.</span>
                          <MathText text={opt} className="text-xs" />
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-xs">
                      <span className="font-semibold text-emerald-400">
                        Answer: {q.correctAnswer} —{' '}
                      </span>
                      <MathText text={q.solution} className="text-xs" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-lg border border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Previous {PAGE_SIZE}
              </button>
              <span className={subText}>
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="rounded-lg border border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Next {PAGE_SIZE}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
