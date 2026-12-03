/**
 * Official exam-based marking schemes used by the Mock Test Arrangement & Analysis Model.
 */
const MARKING_SCHEMES = {
  JEE_MAIN: {
    exam: 'JEE_MAIN',
    name: 'JEE Main Marking Scheme',
    label: '+4 correct, -1 incorrect, 0 unattempted',
    defaultPositive: 4,
    defaultNegative: 1,
    minutesPerQuestion: 2.0,
    variableMarks: false,
  },
  JEE_ADV: {
    exam: 'JEE_ADV',
    name: 'JEE Advanced Marking Scheme',
    label: '+4 correct, -1 incorrect, 0 unattempted',
    defaultPositive: 4,
    defaultNegative: 1,
    minutesPerQuestion: 2.4,
    variableMarks: false,
  },
  NEET: {
    exam: 'NEET',
    name: 'NEET UG Marking Scheme',
    label: '+4 correct, -1 incorrect, 0 unattempted',
    defaultPositive: 4,
    defaultNegative: 1,
    minutesPerQuestion: 1.0,
    variableMarks: false,
  },
  GATE: {
    exam: 'GATE',
    name: 'GATE Marking Scheme (1-Mark & 2-Mark)',
    label: '1-mark (+1 / -0.33) & 2-mark (+2 / -0.67); 0 negative for MSQ/NAT',
    defaultPositive: 2,
    defaultNegative: 0.67,
    minutesPerQuestion: 2.75,
    variableMarks: true,
  },
  CAT: {
    exam: 'CAT',
    name: 'CAT Marking Scheme',
    label: '+3 correct, -1 incorrect (0 negative for TITA/NAT)',
    defaultPositive: 3,
    defaultNegative: 1,
    minutesPerQuestion: 1.75,
    variableMarks: false,
  },
  MAT: {
    exam: 'MAT',
    name: 'MAT Marking Scheme',
    label: '+1 correct, -0.25 incorrect, 0 unattempted',
    defaultPositive: 1,
    defaultNegative: 0.25,
    minutesPerQuestion: 0.8,
    variableMarks: false,
  },
  XAT: {
    exam: 'XAT',
    name: 'XAT Marking Scheme',
    label: '+1 correct, -0.25 incorrect (0 negative for GK)',
    defaultPositive: 1,
    defaultNegative: 0.25,
    minutesPerQuestion: 1.8,
    variableMarks: false,
  },
};

function getMarkingScheme(exam) {
  return MARKING_SCHEMES[exam] || MARKING_SCHEMES.JEE_MAIN;
}

function getQuestionMarks(exam, questionIndex, question = {}) {
  const scheme = getMarkingScheme(exam);
  const qType = String(question.questionType || 'MCQ').toUpperCase();
  const branchLower = String(question.branch || '').toLowerCase();

  if (exam === 'GATE') {
    // Official GATE mix: ~30% 1-mark questions and ~70% 2-mark questions
    const isTwoMark = questionIndex % 3 !== 0;
    const positiveMarks = isTwoMark ? 2 : 1;
    const isNoNegative = qType === 'MSQ' || qType === 'NAT';
    const negativeMarks = isNoNegative ? 0 : isTwoMark ? Number((2 / 3).toFixed(2)) : Number((1 / 3).toFixed(2));
    return { positiveMarks, negativeMarks };
  }

  if (exam === 'CAT') {
    const isTita = qType === 'NAT';
    return { positiveMarks: 3, negativeMarks: isTita ? 0 : 1 };
  }

  if (exam === 'XAT') {
    const isGk = branchLower.includes('general knowledge') || branchLower === 'gk';
    return { positiveMarks: 1, negativeMarks: isGk ? 0 : 0.25 };
  }

  return {
    positiveMarks: scheme.defaultPositive,
    negativeMarks: scheme.defaultNegative,
  };
}

module.exports = {
  MARKING_SCHEMES,
  getMarkingScheme,
  getQuestionMarks,
};
