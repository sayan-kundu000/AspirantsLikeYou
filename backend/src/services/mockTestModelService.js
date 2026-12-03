const { EXAM_MAP } = require('../config/exams');
const { getMarkingScheme, getQuestionMarks } = require('../config/markingSchemes');
const db = require('./dbAdapter');
const { generatePracticeQuestionSet, PRESET_COUNTS } = require('./questionSetModelService');

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Arrange a Mock Test from BOTH:
 *  1) Official PYQ Database
 *  2) Topic-Generated Practice Question Sets Database
 * Supports 25, 35, 50, 70, 100, 125, 150, 250, and Custom counts,
 * with exam-specific marking rules (+4/-1, +3/-1, +1/-0.25, GATE 1 & 2 marks).
 */
async function arrangeMockTest({
  exam = 'JEE_MAIN',
  branch = 'ALL',
  subject = 'ALL',
  chapter = 'All Chapters',
  topic = '',
  count = 25,
  countOption = '25',
  sourceMode = 'both',
  selectedSetIds = [],
  title = '',
}) {
  const safeCount = Math.min(Math.max(Math.floor(Number(count) || 25), 1), 500);
  const scheme = getMarkingScheme(exam);
  const examName = EXAM_MAP[exam]?.shortName || exam;
  const effectiveTopic =
    topic?.trim() || (chapter && chapter !== 'All Chapters' ? chapter : '');

  // 1. Gather PYQ pool (do NOT leak unrelated topics when effectiveTopic is specified)
  let pyqPool = [];
  if (sourceMode === 'both' || sourceMode === 'pyqs_only') {
    pyqPool = await db.queryPyqs({
      exam,
      branch: branch && branch !== 'General' ? branch : 'ALL',
      search: effectiveTopic || (subject && subject !== 'ALL' ? subject : undefined),
      limit: 250,
    });
    if (pyqPool.length === 0 && !effectiveTopic && (!subject || subject === 'ALL')) {
      pyqPool = await db.queryPyqs({ exam, limit: 250 });
    }
  }

  // 2. Gather Generated Practice Question Sets pool (strictly topic-scoped when topic is set)
  let generatedPool = [];
  if (sourceMode === 'both' || sourceMode === 'generated_sets_only') {
    let sets = [];
    if (Array.isArray(selectedSetIds) && selectedSetIds.length > 0) {
      const loaded = await Promise.all(selectedSetIds.map((id) => db.getGeneratedQuestionSet(id)));
      sets = loaded.filter(Boolean);
    } else {
      sets = await db.listGeneratedQuestionSets({
        exam,
        branch: branch && branch !== 'General' ? branch : 'ALL',
        topic: effectiveTopic || 'ALL',
        limit: 50,
      });
      if (sets.length === 0 && !effectiveTopic && (!subject || subject === 'ALL')) {
        sets = await db.listGeneratedQuestionSets({ exam, limit: 50 });
      }
    }

    for (const s of sets) {
      for (const q of s.questions || []) {
        generatedPool.push({
          ...q,
          exam: s.exam,
          branch: s.branch,
          topic: s.topic,
          setTitle: s.title,
          setId: s.id,
        });
      }
    }
  }

  // Normalize entries and deduplicate by question text
  const seenText = new Set();
  const normalizeItem = (item, originLabel) => ({
    question: item.question,
    options: Array.isArray(item.options) && item.options.length > 0 ? item.options : ['A', 'B', 'C', 'D'],
    correctAnswer: String(item.correctAnswer || 'A').trim().slice(0, 1).toUpperCase(),
    solution: item.solution || 'Review the governing formula and units.',
    difficulty: item.difficulty || 'Medium',
    questionType: item.questionType || 'MCQ',
    branch: item.branch || branch || 'General',
    topic: item.topic || topic || item.subject || 'General',
    sourceOrigin: originLabel,
    sourceDetail: item.source || item.setTitle || originLabel,
  });

  const shuffledPyqs = shuffleArray(pyqPool).map((p) => normalizeItem(p, 'PYQ Database'));
  const shuffledGen = shuffleArray(generatedPool).map((g) =>
    normalizeItem(g, 'Generated Practice Set')
  );

  // Interleave PYQs & Generated Practice Sets when sourceMode === 'both'
  const combined = [];
  let pIdx = 0;
  let gIdx = 0;
  while (combined.length < safeCount && (pIdx < shuffledPyqs.length || gIdx < shuffledGen.length)) {
    if (pIdx < shuffledPyqs.length) {
      const cand = shuffledPyqs[pIdx++];
      const key = String(cand.question).trim().toLowerCase();
      if (!seenText.has(key)) {
        seenText.add(key);
        combined.push(cand);
      }
    }
    if (combined.length >= safeCount) break;
    if (gIdx < shuffledGen.length) {
      const cand = shuffledGen[gIdx++];
      const key = String(cand.question).trim().toLowerCase();
      if (!seenText.has(key)) {
        seenText.add(key);
        combined.push(cand);
      }
    }
  }

  // If DB pool had fewer than requested safeCount, auto-fill pattern-matched questions
  if (combined.length < safeCount) {
    const needed = safeCount - combined.length;
    const fillResult = await generatePracticeQuestionSet({
      exam,
      branch: branch && branch !== 'ALL' ? branch : EXAM_MAP[exam]?.branches?.[0] || 'General',
      subject: subject && subject !== 'ALL' ? subject : '',
      chapter: chapter || 'All Chapters',
      topic: effectiveTopic,
      count: needed + 25,
      countOption: String(needed),
    });
    for (const fq of fillResult.questions) {
      if (combined.length >= safeCount) break;
      const cand = normalizeItem(
        {
          ...fq,
          branch: branch && branch !== 'ALL' ? branch : fillResult.branch,
          topic: topic || fillResult.topic,
        },
        'Pattern Synthesis Fill'
      );
      const key = String(cand.question).trim().toLowerCase();
      if (!seenText.has(key)) {
        seenText.add(key);
        combined.push(cand);
      }
    }
  }

  // Assign exam-specific positive & negative marks to every question
  let maxMarks = 0;
  const sourceSummary = { pyqCount: 0, generatedSetCount: 0, patternFillCount: 0 };

  const questions = combined.slice(0, safeCount).map((q, idx) => {
    const { positiveMarks, negativeMarks } = getQuestionMarks(exam, idx, q);
    maxMarks = Number((maxMarks + positiveMarks).toFixed(2));
    if (q.sourceOrigin === 'PYQ Database') sourceSummary.pyqCount += 1;
    else if (q.sourceOrigin === 'Generated Practice Set') sourceSummary.generatedSetCount += 1;
    else sourceSummary.patternFillCount += 1;

    return {
      qIndex: idx + 1,
      ...q,
      positiveMarks,
      negativeMarks,
    };
  });

  const durationMinutes = Math.max(15, Math.round(questions.length * scheme.minutesPerQuestion));
  const finalTitle =
    title?.trim() ||
    `${examName}${branch && branch !== 'ALL' ? ` (${branch})` : ''}${
      topic ? ` • ${topic}` : ''
    } — ${questions.length} Qs Mock Test`;

  return {
    title: finalTitle,
    exam,
    branch: branch || 'ALL',
    subject: subject || 'ALL',
    chapter: chapter || 'All Chapters',
    topic: effectiveTopic || 'Mixed',
    sourceMode,
    questionCount: questions.length,
    countOption: String(countOption || questions.length),
    durationMinutes,
    markingScheme: scheme,
    maxMarks,
    sourceSummary,
    questions,
    status: 'in_progress',
    answers: {},
    timeTakenSeconds: 0,
    analysis: null,
  };
}

/**
 * Evaluate a submitted mock test using exam-specific positive/negative marks
 * and generate comprehensive result & diagnostic analytics.
 */
function evaluateMockTest({ mockTest, answers = {}, timeTakenSeconds = 0 }) {
  const questions = mockTest.questions || [];
  let obtainedMarks = 0;
  let maxMarks = 0;
  let positiveScore = 0;
  let negativePenalty = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const topicMap = {};
  const difficultyMap = {
    Easy: { total: 0, correct: 0, incorrect: 0, unattempted: 0, marks: 0 },
    Medium: { total: 0, correct: 0, incorrect: 0, unattempted: 0, marks: 0 },
    Hard: { total: 0, correct: 0, incorrect: 0, unattempted: 0, marks: 0 },
  };
  const sourceMap = {};
  const questionReview = [];

  for (const q of questions) {
    const qKey = String(q.qIndex);
    const userAnswer = answers[qKey] ? String(answers[qKey]).trim().toUpperCase() : '';
    const pos = Number(q.positiveMarks ?? 4);
    const neg = Number(q.negativeMarks ?? 1);
    maxMarks += pos;

    let status = 'unattempted';
    let awardedMarks = 0;

    if (!userAnswer) {
      unattemptedCount += 1;
    } else if (userAnswer === String(q.correctAnswer).trim().toUpperCase()) {
      status = 'correct';
      correctCount += 1;
      awardedMarks = pos;
      positiveScore += pos;
      obtainedMarks += pos;
    } else {
      status = 'incorrect';
      incorrectCount += 1;
      awardedMarks = -neg;
      negativePenalty += neg;
      obtainedMarks -= neg;
    }

    // Topic breakdown
    const tName = q.topic || q.branch || 'General';
    if (!topicMap[tName]) {
      topicMap[tName] = {
        topic: tName,
        total: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        marksObtained: 0,
        maxMarks: 0,
      };
    }
    topicMap[tName].total += 1;
    topicMap[tName].maxMarks += pos;
    topicMap[tName].marksObtained += awardedMarks;
    topicMap[tName][status] += 1;

    // Difficulty breakdown
    const diff = difficultyMap[q.difficulty] ? q.difficulty : 'Medium';
    difficultyMap[diff].total += 1;
    difficultyMap[diff][status] += 1;
    difficultyMap[diff].marks += awardedMarks;

    // Source breakdown (PYQ vs Generated Set vs Pattern Fill)
    const src = q.sourceOrigin || 'PYQ Database';
    if (!sourceMap[src]) {
      sourceMap[src] = { source: src, total: 0, correct: 0, incorrect: 0, unattempted: 0, marks: 0 };
    }
    sourceMap[src].total += 1;
    sourceMap[src][status] += 1;
    sourceMap[src].marks += awardedMarks;

    questionReview.push({
      qIndex: q.qIndex,
      question: q.question,
      options: q.options,
      userAnswer: userAnswer || null,
      correctAnswer: q.correctAnswer,
      status,
      awardedMarks: Number(awardedMarks.toFixed(2)),
      positiveMarks: pos,
      negativeMarks: neg,
      solution: q.solution,
      topic: tName,
      branch: q.branch,
      difficulty: diff,
      sourceOrigin: src,
    });
  }

  obtainedMarks = Number(obtainedMarks.toFixed(2));
  maxMarks = Number(maxMarks.toFixed(2));
  positiveScore = Number(positiveScore.toFixed(2));
  negativePenalty = Number(negativePenalty.toFixed(2));

  const attempted = correctCount + incorrectCount;
  const percentage = maxMarks > 0 ? Number(((obtainedMarks / maxMarks) * 100).toFixed(2)) : 0;
  const accuracy = attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;
  const attemptRate =
    questions.length > 0 ? Number(((attempted / questions.length) * 100).toFixed(2)) : 0;
  const avgTimePerQuestionSec =
    questions.length > 0 ? Number((Number(timeTakenSeconds || 0) / questions.length).toFixed(1)) : 0;

  const topicBreakdown = Object.values(topicMap).map((t) => {
    const tAttempted = t.correct + t.incorrect;
    return {
      ...t,
      marksObtained: Number(t.marksObtained.toFixed(2)),
      maxMarks: Number(t.maxMarks.toFixed(2)),
      accuracy: tAttempted > 0 ? Number(((t.correct / tAttempted) * 100).toFixed(1)) : 0,
    };
  });

  const sortedByAccuracy = [...topicBreakdown].sort((a, b) => b.accuracy - a.accuracy);
  const strongTopics = sortedByAccuracy.filter((t) => t.accuracy >= 60).slice(0, 4).map((t) => t.topic);
  const weakTopics = sortedByAccuracy
    .filter((t) => t.accuracy < 60 || t.incorrect > t.correct)
    .reverse()
    .slice(0, 4)
    .map((t) => t.topic);

  let verdict = 'Needs Foundation Revision';
  if (percentage >= 75) verdict = 'Exam-Ready (Top Percentile Band)';
  else if (percentage >= 50) verdict = 'Strong Contender (Good Accuracy)';
  else if (percentage >= 25) verdict = 'Developing (Focus on Accuracy & Weak Topics)';

  const recommendations = [];
  if (negativePenalty > positiveScore * 0.25 && incorrectCount > 0) {
    recommendations.push(
      `You lost ${negativePenalty} marks to negative marking (${incorrectCount} wrong answers). Avoid guessing when unsure between >2 options.`
    );
  }
  if (weakTopics.length > 0) {
    recommendations.push(
      `Prioritize Simple Notes & a 25-Q Pattern Practice Set on: ${weakTopics.join(', ')}.`
    );
  }
  if (unattemptedCount > questions.length * 0.4) {
    recommendations.push(
      `${unattemptedCount} questions were left unattempted — practice timed drills to raise your attempt rate from ${attemptRate}%.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push('Great balance of speed and accuracy! Increase difficulty or question count (100–250) next.');
  }

  return {
    scorecard: {
      obtainedMarks,
      maxMarks,
      percentage,
      accuracy,
      attemptRate,
      totalQuestions: questions.length,
      attemptedCount: attempted,
      correctCount,
      incorrectCount,
      unattemptedCount,
      positiveScore,
      negativePenalty,
      timeTakenSeconds: Number(timeTakenSeconds || 0),
      avgTimePerQuestionSec,
      verdict,
    },
    markingScheme: mockTest.markingScheme || getMarkingScheme(mockTest.exam),
    topicBreakdown,
    strongTopics,
    weakTopics,
    difficultyBreakdown: Object.entries(difficultyMap).map(([difficulty, stats]) => ({
      difficulty,
      ...stats,
      marks: Number(stats.marks.toFixed(2)),
    })),
    sourceBreakdown: Object.values(sourceMap).map((s) => ({
      ...s,
      marks: Number(s.marks.toFixed(2)),
    })),
    recommendations,
    questionReview,
  };
}

module.exports = {
  PRESET_COUNTS,
  arrangeMockTest,
  evaluateMockTest,
};
