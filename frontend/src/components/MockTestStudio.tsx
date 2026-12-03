'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MessageSquarePlus,
  Play,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getChaptersForSelection, getSubjectsForBranch } from '@/lib/syllabus';
import type {
  ExamInfo,
  GeneratedQuestionSet,
  MarkingScheme,
  MockTest,
  PyqItem,
  User,
} from '@/types';
import { MathText } from './MathText';

const COUNT_PRESETS = [25, 35, 50, 70, 100, 125, 150, 250];
const PAGE_SIZE = 25;

interface MockTestStudioProps {
  exams: ExamInfo[];
  token: string;
  user: User;
  theme: 'dark' | 'light';
  onAskAiAboutQuestion: (pyq: PyqItem) => void;
}

function formatTime(totalSec: number) {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockTestStudio({
  exams,
  token,
  user,
  theme,
  onAskAiAboutQuestion,
}: MockTestStudioProps) {
  const [selectedExam, setSelectedExam] = useState(user.targetExam || 'JEE_MAIN');
  const [selectedBranch, setSelectedBranch] = useState('ALL');
  const [selectedSubject, setSelectedSubject] = useState('ALL');
  const [selectedChapter, setSelectedChapter] = useState('All Chapters');
  const [topic, setTopic] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [sourceMode, setSourceMode] = useState<'both' | 'pyqs_only' | 'generated_sets_only'>('both');
  const [countOption, setCountOption] = useState<string>('25');
  const [customCount, setCustomCount] = useState<number>(45);

  const [savedPracticeSets, setSavedPracticeSets] = useState<GeneratedQuestionSet[]>([]);
  const [selectedSetIds, setSelectedSetIds] = useState<string[]>([]);
  const [markingSchemes, setMarkingSchemes] = useState<Record<string, MarkingScheme>>({});
  const [mockHistory, setMockHistory] = useState<MockTest[]>([]);
  const [activeMock, setActiveMock] = useState<MockTest | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [page, setPage] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'correct' | 'incorrect' | 'unattempted'>('all');

  const [loadingArrange, setLoadingArrange] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isDark = theme === 'dark';
  const cardBg = isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white';
  const inputBg = isDark
    ? 'border-slate-700 bg-slate-950 text-slate-100'
    : 'border-slate-300 bg-slate-50 text-slate-900';
  const subText = isDark ? 'text-slate-400' : 'text-slate-600';

  const selectedExamObj = exams.find((e) => e.id === selectedExam);
  const availableSubjects = getSubjectsForBranch(
    selectedExamObj,
    selectedBranch === 'ALL' ? selectedExamObj?.branches[0] || 'CS' : selectedBranch
  );
  const availableChapters = getChaptersForSelection(
    selectedExamObj,
    selectedBranch,
    selectedSubject
  );
  const activeScheme = markingSchemes[selectedExam];

  async function loadInitial() {
    try {
      const [mocksRes, setsRes] = await Promise.all([
        api.listMockTests(token),
        api.listQuestionSets({ exam: selectedExam, limit: '20' }),
      ]);
      setMockHistory(mocksRes.mockTests);
      setMarkingSchemes(mocksRes.markingSchemes);
      setSavedPracticeSets(setsRes.sets);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExam]);

  // Live exam timer while a mock test is in progress
  useEffect(() => {
    if (!activeMock || activeMock.status !== 'in_progress') return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeMock]);

  async function handleArrangeMock() {
    setErrorMsg('');
    const effectiveCount =
      countOption === 'Custom' ? Number(customCount) : Number(countOption);
    if (!Number.isFinite(effectiveCount) || effectiveCount < 1 || effectiveCount > 500) {
      setErrorMsg('Please select a valid number of questions between 1 and 500.');
      return;
    }

    setLoadingArrange(true);
    try {
      const res = await api.arrangeMockTest(token, {
        exam: selectedExam,
        branch: selectedBranch,
        subject: selectedSubject,
        chapter: selectedChapter,
        topic: topic.trim(),
        count: effectiveCount,
        countOption,
        sourceMode,
        selectedSetIds,
        title: customTitle.trim(),
      });
      setActiveMock(res.mockTest);
      setAnswers({});
      setElapsedSec(0);
      setPage(0);
      await loadInitial();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to arrange mock test');
    } finally {
      setLoadingArrange(false);
    }
  }

  async function handleOpenMock(id: string) {
    setErrorMsg('');
    try {
      const res = await api.getMockTest(token, id);
      setActiveMock(res.mockTest);
      setAnswers(res.mockTest.answers || {});
      setElapsedSec(res.mockTest.timeTakenSeconds || 0);
      setPage(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open mock test');
    }
  }

  async function handleSubmitMock() {
    if (!activeMock) return;
    setLoadingSubmit(true);
    setErrorMsg('');
    try {
      const res = await api.submitMockTest(token, activeMock.id, {
        answers,
        timeTakenSeconds: elapsedSec,
      });
      setActiveMock(res.mockTest);
      setReviewFilter('all');
      await loadInitial();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setLoadingSubmit(false);
    }
  }

  async function handleDeleteMock(id: string) {
    try {
      await api.deleteMockTest(token, id);
      if (activeMock?.id === id) setActiveMock(null);
      await loadInitial();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  const questions = activeMock?.questions || [];
  const totalPages = Math.max(1, Math.ceil(questions.length / PAGE_SIZE));
  const visibleQuestions = questions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const analysis = activeMock?.analysis;

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Arrange Mock Test Card */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ClipboardCheck className="h-5 w-5 text-indigo-400" />
              Mock Test Arrangement & Result Analysis Model
            </h2>
            <p className={`mt-0.5 text-xs ${subText}`}>
              Arranges timed mock tests from both the PYQ database & your generated practice sets with official exam marking.
            </p>
          </div>
          {activeScheme && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-400">
              Marking ({selectedExam}): {activeScheme.label}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Exam (Sets Marks)</label>
            <select
              value={selectedExam}
              onChange={(e) => {
                setSelectedExam(e.target.value);
                setSelectedBranch('ALL');
                setSelectedSubject('ALL');
                setSelectedChapter('All Chapters');
                setTopic('');
                setSelectedSetIds([]);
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
                setSelectedSubject('ALL');
                setSelectedChapter('All Chapters');
                setTopic('');
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              <option value="ALL">All Branches / Mixed</option>
              {(selectedExamObj?.branches || []).map((b) => (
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
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedChapter('All Chapters');
                  setTopic('');
                }}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
              >
                <option value="ALL">All Subjects</option>
                {availableSubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Chapter</label>
            <select
              value={selectedChapter}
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
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Question Source</label>
            <select
              value={sourceMode}
              onChange={(e) =>
                setSourceMode(e.target.value as 'both' | 'pyqs_only' | 'generated_sets_only')
              }
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              <option value="both">Both (PYQs + Generated Practice Sets)</option>
              <option value="pyqs_only">PYQs Database Only</option>
              <option value="generated_sets_only">Generated Practice Sets Only</option>
            </select>
          </div>

          <div className={selectedExam === 'GATE' ? '' : 'lg:col-span-2'}>
            <label className={`mb-1 block text-xs font-medium ${subText}`}>Topic Focus (Optional)</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Electrostatics, Algorithms, Mixed..."
              className={`w-full rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            />
          </div>
        </div>

        {/* Optional Specific Practice Sets picker */}
        {savedPracticeSets.length > 0 && sourceMode !== 'pyqs_only' && (
          <div className="mt-3">
            <label className={`mb-1.5 block text-xs font-medium ${subText}`}>
              Include Specific Saved Practice Sets (Optional — leave unselected to blend all matching sets)
            </label>
            <div className="flex flex-wrap gap-2">
              {savedPracticeSets.slice(0, 8).map((s) => {
                const picked = s.id ? selectedSetIds.includes(s.id) : false;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (!s.id) return;
                      setSelectedSetIds((prev) =>
                        prev.includes(s.id!) ? prev.filter((x) => x !== s.id) : [...prev, s.id!]
                      );
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                      picked
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-slate-700/60 hover:border-indigo-400'
                    }`}
                  >
                    {s.topic} ({s.questionCount} Qs)
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Question Count Options: 25, 35, 50, 70, 100, 125, 150, 250, Custom */}
        <div className="mt-4">
          <label className={`mb-2 block text-xs font-semibold ${subText}`}>
            Number of Questions
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {COUNT_PRESETS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setCountOption(String(num))}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  countOption === String(num)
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
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                countOption === 'Custom'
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
              />
            )}
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Custom Mock Title (Optional)"
              className={`min-w-[200px] flex-1 rounded-lg border px-3 py-1.5 text-xs ${inputBg}`}
            />
            <button
              type="button"
              disabled={loadingArrange}
              onClick={handleArrangeMock}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {loadingArrange ? 'Arranging...' : 'Arrange & Start Mock Test'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Active Mock Test Runner (In Progress) */}
      {activeMock && activeMock.status === 'in_progress' && (
        <div className={`rounded-2xl border p-5 ${cardBg}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/40 pb-3">
            <div>
              <h3 className="text-base font-bold">{activeMock.title}</h3>
              <p className={`text-xs ${subText}`}>
                Max Marks: <strong>{activeMock.maxMarks}</strong> • PYQs: {activeMock.sourceSummary?.pyqCount || 0} • Generated Sets: {activeMock.sourceSummary?.generatedSetCount || 0} • Pattern Fill: {activeMock.sourceSummary?.patternFillCount || 0}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-400">
                <Clock className="h-3.5 w-3.5" />
                {formatTime(elapsedSec)} / {activeMock.durationMinutes}m
              </span>
              <span className={`text-xs ${subText}`}>
                Answered: {Object.keys(answers).length} / {activeMock.questionCount}
              </span>
              <button
                type="button"
                disabled={loadingSubmit}
                onClick={handleSubmitMock}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {loadingSubmit ? 'Evaluating...' : 'Submit Mock Test'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {visibleQuestions.map((q) => {
              const letters = ['A', 'B', 'C', 'D'];
              const picked = answers[String(q.qIndex)];
              return (
                <div key={q.qIndex} className="rounded-xl border border-slate-700/50 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-indigo-400">Q{q.qIndex}.</span>
                      <span className="rounded bg-slate-500/20 px-2 py-0.5">{q.sourceOrigin}</span>
                      <span className={subText}>
                        {q.branch} • {q.topic}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                        +{q.positiveMarks} / -{q.negativeMarks}
                      </span>
                      {picked && (
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => {
                              const copy = { ...prev };
                              delete copy[String(q.qIndex)];
                              return copy;
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                        >
                          <RotateCcw className="h-3 w-3" /> Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <MathText text={q.question} className="text-sm" />

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, idx) => {
                      const letter = letters[idx] || String(idx + 1);
                      const isPicked = picked === letter;
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [String(q.qIndex)]: letter }))
                          }
                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                            isPicked
                              ? 'border-indigo-500 bg-indigo-600/20 text-indigo-300'
                              : 'border-slate-700/60 hover:border-indigo-400'
                          }`}
                        >
                          <span className="font-bold">{letter}.</span>
                          <MathText text={opt} className="text-xs" />
                        </button>
                      );
                    })}
                  </div>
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

      {/* Mock Test Result & Diagnostic Analysis */}
      {activeMock && activeMock.status === 'submitted' && analysis && (
        <div className="space-y-4">
          <div className={`rounded-2xl border p-5 ${cardBg}`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold">
                  <Award className="h-5 w-5 text-amber-400" />
                  Mock Test Result & Analysis — {activeMock.title}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-indigo-400">
                  Verdict: {analysis.scorecard.verdict}
                </p>
              </div>
              <span className={`text-xs ${subText}`}>
                Scheme: {analysis.markingScheme.label}
              </span>
            </div>

            {/* Scorecard KPI Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
                <p className="text-xs text-indigo-300">Final Score</p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {analysis.scorecard.obtainedMarks} / {analysis.scorecard.maxMarks}
                </p>
                <p className="text-xs text-indigo-300">{analysis.scorecard.percentage}%</p>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-xs text-emerald-300">Accuracy & Attempt</p>
                <p className="mt-1 text-2xl font-bold text-white">{analysis.scorecard.accuracy}%</p>
                <p className="text-xs text-emerald-300">
                  Attempted {analysis.scorecard.attemptedCount}/{analysis.scorecard.totalQuestions} ({analysis.scorecard.attemptRate}%)
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <p className="text-xs text-amber-300">Marks Split</p>
                <p className="mt-1 text-lg font-bold text-white">
                  +{analysis.scorecard.positiveScore} / -{analysis.scorecard.negativePenalty}
                </p>
                <p className="text-xs text-amber-300">
                  {analysis.scorecard.correctCount}✓ • {analysis.scorecard.incorrectCount}✗ • {analysis.scorecard.unattemptedCount} skipped
                </p>
              </div>
              <div className="rounded-xl border border-slate-700/60 bg-slate-500/10 p-3">
                <p className={`text-xs ${subText}`}>Pace & Timing</p>
                <p className="mt-1 text-2xl font-bold">{formatTime(analysis.scorecard.timeTakenSeconds)}</p>
                <p className={`text-xs ${subText}`}>
                  Avg {analysis.scorecard.avgTimePerQuestionSec}s / question
                </p>
              </div>
            </div>

            {/* Recommendations */}
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
              <p className="mb-1 font-semibold text-amber-400">Personalized Action Plan</p>
              <ul className="space-y-1">
                {analysis.recommendations.map((rec, idx) => (
                  <li key={idx}>• {rec}</li>
                ))}
              </ul>
            </div>

            {/* Source & Topic Breakdown */}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-700/50 p-3 text-xs">
                <p className="mb-2 flex items-center gap-1.5 font-semibold">
                  <BarChart2 className="h-4 w-4 text-indigo-400" />
                  Performance by Question Source
                </p>
                <div className="space-y-1.5">
                  {analysis.sourceBreakdown.map((s) => (
                    <div key={s.source} className="flex items-center justify-between">
                      <span>{s.source} ({s.total} Qs)</span>
                      <span>
                        {s.correct}✓ / {s.incorrect}✗ • <strong>{s.marks} marks</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-700/50 p-3 text-xs">
                <p className="mb-2 font-semibold">Performance by Topic</p>
                <div className="space-y-1.5">
                  {analysis.topicBreakdown.map((t) => (
                    <div key={t.topic} className="flex items-center justify-between">
                      <span className="truncate pr-2">{t.topic} ({t.total} Qs)</span>
                      <span className="shrink-0">
                        {t.accuracy}% acc • <strong>{t.marksObtained}/{t.maxMarks}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Question-by-Question Review */}
          <div className={`rounded-2xl border p-5 ${cardBg}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold">Question-by-Question Solution Review</h4>
              <div className="flex gap-1.5 text-xs">
                {(['all', 'correct', 'incorrect', 'unattempted'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setReviewFilter(f)}
                    className={`rounded-lg px-2.5 py-1 capitalize ${
                      reviewFilter === f
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-700/60'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {analysis.questionReview
                .filter((q) => reviewFilter === 'all' || q.status === reviewFilter)
                .slice(0, 50)
                .map((q) => (
                  <div key={q.qIndex} className="rounded-xl border border-slate-700/50 p-4 text-xs">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">Q{q.qIndex}</span>
                        {q.status === 'correct' && (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> +{q.awardedMarks} marks
                          </span>
                        )}
                        {q.status === 'incorrect' && (
                          <span className="inline-flex items-center gap-1 text-rose-400">
                            <XCircle className="h-3.5 w-3.5" /> {q.awardedMarks} marks
                          </span>
                        )}
                        {q.status === 'unattempted' && (
                          <span className={subText}>Skipped (0 marks)</span>
                        )}
                        <span className="rounded bg-slate-500/20 px-2 py-0.5">{q.sourceOrigin}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onAskAiAboutQuestion({
                            pyqId: `MOCK_${activeMock.id}_${q.qIndex}`,
                            exam: activeMock.exam,
                            branch: q.branch,
                            subject: q.branch,
                            topic: q.topic,
                            year: 2024,
                            shiftOrSet: activeMock.title,
                            difficulty: 'Medium',
                            questionType: 'MCQ',
                            question: q.question,
                            options: q.options,
                            correctAnswer: q.correctAnswer,
                            solution: q.solution,
                            source: q.sourceOrigin,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-white hover:bg-indigo-500"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Ask AI Tutor
                      </button>
                    </div>

                    <MathText text={q.question} className="text-xs" />
                    <p className="mt-2">
                      Your Answer: <strong>{q.userAnswer || 'None'}</strong> • Correct Answer:{' '}
                      <strong className="text-emerald-400">{q.correctAnswer}</strong>
                    </p>
                    <div className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                      <MathText text={q.solution} className="text-xs" />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Mock Test History */}
      <div className={`rounded-2xl border p-5 ${cardBg}`}>
        <h3 className="mb-3 text-sm font-bold">Mock Test History ({mockHistory.length})</h3>
        {mockHistory.length === 0 ? (
          <p className={`text-xs ${subText}`}>
            No mock tests arranged yet. Choose an exam, question source, and count (25–250 or Custom) above!
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {mockHistory.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-slate-700/50 p-3 text-xs"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate font-semibold">{m.title}</p>
                  <p className={`mt-0.5 ${subText}`}>
                    {m.exam} • {m.questionCount} Qs •{' '}
                    {m.status === 'submitted' && m.analysis
                      ? `Score: ${m.analysis.scorecard.obtainedMarks}/${m.analysis.scorecard.maxMarks} (${m.analysis.scorecard.percentage}%)`
                      : 'In Progress'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenMock(m.id)}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1.5 font-medium text-white hover:bg-indigo-500"
                  >
                    {m.status === 'submitted' ? 'View Analysis' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMock(m.id)}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-400"
                    title="Delete mock test"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
