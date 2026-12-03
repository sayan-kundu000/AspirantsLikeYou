'use client';

import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  CloudDownload,
  ExternalLink,
  FlaskConical,
  Globe,
  MessageSquarePlus,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getChaptersForSelection, getSubjectsForBranch } from '@/lib/syllabus';
import type { ExamInfo, PyqItem, User } from '@/types';
import { MathText } from './MathText';

interface PyqExplorerProps {
  exams: ExamInfo[];
  token: string;
  user: User;
  onUserUpdate: (u: User) => void;
  onAskAiAboutPyq: (pyq: PyqItem) => void;
  theme: 'dark' | 'light';
}

export function PyqExplorer({
  exams,
  token,
  user,
  onUserUpdate,
  onAskAiAboutPyq,
  theme,
}: PyqExplorerProps) {
  const [selectedExam, setSelectedExam] = useState<string>(user.targetExam || 'ALL');
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedChapter, setSelectedChapter] = useState<string>('All Chapters');
  const [searchText, setSearchText] = useState('');
  const [pyqs, setPyqs] = useState<PyqItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [goReleases, setGoReleases] = useState<
    Array<{ releaseTag: string; fileName: string; sizeMb: number; downloadUrl: string }>
  >([]);
  const [wikiQuery, setWikiQuery] = useState('');
  const [wikiResult, setWikiResult] = useState<{ title: string; extract: string; url: string } | null>(
    null
  );
  const [chemResult, setChemResult] = useState<{
    formula: string;
    molecularWeight: string;
    iupacName: string;
    url: string;
  } | null>(null);
  const [resourceStatus, setResourceStatus] = useState('');

  const activeExamObj = exams.find((e) => e.id === selectedExam);
  const availableSubjects = getSubjectsForBranch(
    activeExamObj,
    selectedBranch === 'ALL' ? activeExamObj?.branches[0] || 'CS' : selectedBranch
  );
  const availableChapters = getChaptersForSelection(
    activeExamObj,
    selectedBranch,
    selectedSubject
  );
  const isDark = theme === 'dark';

  async function loadPyqs() {
    setLoading(true);
    try {
      const params: Record<string, string> = { limit: '50' };
      if (selectedExam !== 'ALL') params.exam = selectedExam;
      if (selectedBranch !== 'ALL') params.branch = selectedBranch;
      if (selectedSubject !== 'ALL' && selectedExam === 'GATE') params.subject = selectedSubject;
      const effectiveSearch =
        searchText.trim() ||
        (selectedChapter !== 'All Chapters' ? selectedChapter.split('(')[0].trim() : '');
      if (effectiveSearch) params.search = effectiveSearch;
      const res = await api.listPyqs(params);
      setPyqs(res.pyqs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPyqs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExam, selectedBranch, selectedSubject, selectedChapter]);

  async function handleSyncHf(datasetKey: string) {
    setSyncing(true);
    setSyncNotice('');
    try {
      const subjectHint =
        selectedBranch !== 'ALL' && selectedExam !== 'GATE' ? selectedBranch : '';
      const res = await api.syncHuggingFacePyqs({
        datasetKey,
        subject: subjectHint,
        limit: 8,
        offset: 0,
      });
      setSyncNotice(
        `Synced ${res.fetched} questions from ${res.dataset} (${res.newlyAdded} newly added).`
      );
      await loadPyqs();
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Hugging Face sync unavailable');
    } finally {
      setSyncing(false);
    }
  }

  async function handleLoadGateOverflow() {
    setResourceStatus('Loading GATEOverflow GO-PDFs releases...');
    try {
      const branch = selectedExam === 'GATE' && selectedBranch !== 'ALL' ? selectedBranch : '';
      const data = await api.getGateOverflowReleases(branch);
      setGoReleases(data.assets);
      setResourceStatus(
        data.assets.length
          ? `Loaded ${data.assets.length} GATEOverflow PDF assets.`
          : 'No matching assets found in latest releases; check GitHub directly.'
      );
    } catch (err) {
      setResourceStatus(err instanceof Error ? err.message : 'Unable to reach GitHub API');
    }
  }

  async function handleQuickConceptLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!wikiQuery.trim()) return;
    setResourceStatus('Querying Wikipedia & PubChem APIs...');
    setWikiResult(null);
    setChemResult(null);
    try {
      const [wikiRes, pubRes] = await Promise.allSettled([
        api.lookupWikipedia(wikiQuery.trim()),
        api.lookupPubChem(wikiQuery.trim()),
      ]);
      if (wikiRes.status === 'fulfilled') setWikiResult(wikiRes.value);
      if (pubRes.status === 'fulfilled') setChemResult(pubRes.value);
      setResourceStatus('');
    } catch {
      setResourceStatus('External lookup failed');
    }
  }

  async function handleSelectOption(pyq: PyqItem, letter: string) {
    setSelectedAnswers((prev) => ({ ...prev, [pyq.pyqId]: letter }));
    setRevealedSolutions((prev) => ({ ...prev, [pyq.pyqId]: true }));
    if (letter === pyq.correctAnswer && !user.solvedPyqs.includes(pyq.pyqId)) {
      try {
        const res = await api.markSolved(token, pyq.pyqId);
        onUserUpdate({ ...user, solvedPyqs: res.solvedPyqs });
      } catch {
        // non-blocking
      }
    }
  }

  async function handleBookmark(pyqId: string) {
    try {
      const res = await api.toggleBookmark(token, pyqId);
      onUserUpdate({ ...user, bookmarkedPyqs: res.bookmarkedPyqs });
    } catch {
      // ignore
    }
  }

  const cardBg = isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-white';
  const subText = isDark ? 'text-slate-400' : 'text-slate-600';
  const inputBg = isDark
    ? 'border-slate-700 bg-slate-950 text-slate-100'
    : 'border-slate-300 bg-slate-50 text-slate-900';

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Exam Filter Bar */}
      <div className={`rounded-2xl border p-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">PYQ Practice & Free Exam Resource Hub</h2>
            <p className={`text-xs ${subText}`}>
              JEE Mains & Advanced • NEET UG • GATE (CS, DA, ME, CE, EE, EC, CH) • CAT, MAT, XAT
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={() => handleSyncHf('nalanda')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              {syncing ? 'Syncing...' : 'Sync JEE/NEET (HF API)'}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => handleSyncHf('medmcqa')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              Sync NEET Bio (MedMCQA)
            </button>
            <button
              type="button"
              onClick={handleLoadGateOverflow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              GATEOverflow PDFs (GitHub)
            </button>
          </div>
        </div>

        {syncNotice && (
          <div className="mt-3 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-300">
            {syncNotice}
          </div>
        )}

        <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-5">
          <select
            value={selectedExam}
            onChange={(e) => {
              setSelectedExam(e.target.value);
              setSelectedBranch('ALL');
              setSelectedSubject('ALL');
              setSelectedChapter('All Chapters');
            }}
            className={`rounded-lg border px-3 py-2 text-sm ${inputBg}`}
          >
            <option value="ALL">All Exams</option>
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
              setSelectedSubject('ALL');
              setSelectedChapter('All Chapters');
            }}
            className={`rounded-lg border px-3 py-2 text-sm ${inputBg}`}
          >
            <option value="ALL">
              {selectedExam === 'GATE' ? 'All GATE Branches' : 'All Subjects / Sections'}
            </option>
            {(activeExamObj?.branches || ['CS', 'DA', 'ME', 'CE', 'EE', 'EC', 'CH', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'QA', 'DILR', 'Decision Making']).map(
              (b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              )
            )}
          </select>

          {selectedExam === 'GATE' && (
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setSelectedChapter('All Chapters');
              }}
              className={`rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            >
              <option value="ALL">All GATE Subjects</option>
              {availableSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            className={`rounded-lg border px-3 py-2 text-sm ${inputBg}`}
          >
            <option value="All Chapters">All Chapters</option>
            {availableChapters.map((chap) => (
              <option key={chap} value={chap}>
                {chap}
              </option>
            ))}
          </select>

          <div className={`flex gap-2 ${selectedExam === 'GATE' ? '' : 'lg:col-span-2'}`}>
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadPyqs()}
              placeholder="Search topic, formula, or keyword (e.g. Otto, PCA, CSTR, Capacitor)..."
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${inputBg}`}
            />
            <button
              type="button"
              onClick={loadPyqs}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-700 px-3 py-2 text-xs font-medium text-white hover:bg-slate-600"
            >
              <Search className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>

        {/* Exam Pattern & Official Free Sources */}
        {activeExamObj && (
          <div className="mt-4 rounded-xl border border-slate-700/50 bg-slate-500/5 p-3">
            <p className="text-xs font-semibold">
              {activeExamObj.name} — {activeExamObj.conductingBody}
            </p>
            <p className={`mt-0.5 text-xs ${subText}`}>{activeExamObj.pattern}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {activeExamObj.freePyqSources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-400 hover:bg-indigo-500/20"
                >
                  <span>{src.title}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Concept & Compound Lookup (Wikipedia + PubChem) */}
      <div className={`rounded-2xl border p-4 ${cardBg}`}>
        <form onSubmit={handleQuickConceptLookup} className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
            <Globe className="h-4 w-4" />
            <span>Free Live Concept / PubChem Lookup:</span>
          </div>
          <input
            type="text"
            value={wikiQuery}
            onChange={(e) => setWikiQuery(e.target.value)}
            placeholder="Try: 'Carnot cycle', 'Benzene', 'Bayes theorem', 'Amdahl law'..."
            className={`min-w-[240px] flex-1 rounded-lg border px-3 py-1.5 text-xs ${inputBg}`}
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Lookup Free APIs
          </button>
        </form>
        {resourceStatus && <p className={`mt-2 text-xs ${subText}`}>{resourceStatus}</p>}
        {(wikiResult || chemResult) && (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {wikiResult && (
              <div className="rounded-xl border border-slate-700/50 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>Wikipedia: {wikiResult.title}</span>
                  <a href={wikiResult.url} target="_blank" rel="noreferrer" className="text-indigo-400">
                    Open ↗
                  </a>
                </div>
                <p className={`mt-1 leading-relaxed ${subText}`}>{wikiResult.extract}</p>
              </div>
            )}
            {chemResult && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-emerald-400">
                  <span className="inline-flex items-center gap-1">
                    <FlaskConical className="h-3.5 w-3.5" />
                    PubChem: {chemResult.formula}
                  </span>
                  <a href={chemResult.url} target="_blank" rel="noreferrer">
                    PubChem ↗
                  </a>
                </div>
                <p className="mt-1">IUPAC: {chemResult.iupacName}</p>
                <p className={subText}>Molecular Weight: {chemResult.molecularWeight} g/mol</p>
              </div>
            )}
          </div>
        )}

        {goReleases.length > 0 && (
          <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <p className="mb-2 text-xs font-semibold text-amber-400">
              Live GATEOverflow GO-PDFs GitHub Release Assets
            </p>
            <div className="grid gap-2 md:grid-cols-2">
              {goReleases.slice(0, 8).map((asset) => (
                <a
                  key={asset.downloadUrl}
                  href={asset.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-700/50 px-3 py-1.5 text-xs hover:border-amber-400"
                >
                  <span className="truncate font-medium">{asset.fileName}</span>
                  <span className={`ml-2 shrink-0 ${subText}`}>{asset.sizeMb} MB ↗</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* PYQ Cards */}
      {loading ? (
        <div className={`py-12 text-center text-sm ${subText}`}>Loading PYQ question bank...</div>
      ) : pyqs.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${cardBg} ${subText}`}>
          No PYQs matched your filter. Try clearing the search or syncing from Hugging Face!
        </div>
      ) : (
        <div className="space-y-4">
          {pyqs.map((pyq) => {
            const chosen = selectedAnswers[pyq.pyqId];
            const isRevealed = revealedSolutions[pyq.pyqId];
            const isBookmarked = user.bookmarkedPyqs.includes(pyq.pyqId);
            const isSolved = user.solvedPyqs.includes(pyq.pyqId);
            const letters = ['A', 'B', 'C', 'D'];

            return (
              <div key={pyq.pyqId} className={`rounded-2xl border p-5 ${cardBg}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-indigo-600 px-2 py-0.5 font-semibold text-white">
                      {pyq.exam}
                    </span>
                    <span className="rounded-md bg-slate-500/20 px-2 py-0.5 font-medium">
                      {pyq.branch}
                    </span>
                    <span className={subText}>
                      {pyq.year} {pyq.shiftOrSet ? `• ${pyq.shiftOrSet}` : ''} • {pyq.topic}
                    </span>
                    {isSolved && (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBookmark(pyq.pyqId)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                        isBookmarked
                          ? 'border-amber-400 bg-amber-500/10 text-amber-400'
                          : 'border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Bookmark className="inline h-3.5 w-3.5 mr-1" />
                      {isBookmarked ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskAiAboutPyq(pyq)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Explain with AI
                    </button>
                  </div>
                </div>

                <MathText text={pyq.question} className="text-sm" />

                {pyq.options.length > 0 && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {pyq.options.map((opt, idx) => {
                      const letter = letters[idx] || String(idx + 1);
                      const isCorrect = letter === pyq.correctAnswer;
                      const isPicked = chosen === letter;
                      let optionStyle = isDark
                        ? 'border-slate-700/80 bg-slate-950/60 hover:border-indigo-500'
                        : 'border-slate-200 bg-slate-50 hover:border-indigo-500';
                      if (isRevealed) {
                        if (isCorrect) {
                          optionStyle = 'border-emerald-500 bg-emerald-500/15 text-emerald-300';
                        } else if (isPicked) {
                          optionStyle = 'border-rose-500 bg-rose-500/15 text-rose-300';
                        }
                      }

                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handleSelectOption(pyq, letter)}
                          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${optionStyle}`}
                        >
                          <span className="font-bold">{letter}.</span>
                          <MathText text={opt} className="text-xs" />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedSolutions((prev) => ({
                        ...prev,
                        [pyq.pyqId]: !prev[pyq.pyqId],
                      }))
                    }
                    className="font-medium text-indigo-400 hover:underline"
                  >
                    {isRevealed ? 'Hide Official Solution' : 'Show Answer & Solution'}
                  </button>
                  <span className={subText}>Source: {pyq.source}</span>
                </div>

                {isRevealed && (
                  <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                    <p className="mb-1 font-semibold text-emerald-400">
                      Correct Answer: Option {pyq.correctAnswer}
                    </p>
                    <MathText text={pyq.solution} className="text-xs" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
