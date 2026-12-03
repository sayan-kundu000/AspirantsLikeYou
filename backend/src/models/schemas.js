const { Schema, model, models } = require('mongoose');

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['aspirant', 'admin'], default: 'aspirant' },
    targetExam: { type: String, default: 'JEE_MAIN' },
    targetBranch: { type: String, default: 'General' },
    preferences: {
      chatbotName: { type: String, default: 'Acharya AI' },
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      responseStyle: {
        type: String,
        enum: ['step-by-step', 'concise', 'socratic'],
        default: 'step-by-step',
      },
    },
    bookmarkedPyqs: { type: [String], default: [] },
    solvedPyqs: { type: [String], default: [] },
  },
  { timestamps: true }
);

const sessionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, default: 'New Study Session' },
    exam: { type: String, default: 'JEE_MAIN' },
    branch: { type: String, default: 'General' },
    category: {
      type: String,
      enum: ['doubt-solver', 'pyq-practice', 'concept-deep-dive', 'formula-sheet', 'mock-strategy'],
      default: 'doubt-solver',
    },
  },
  { timestamps: true }
);

const messageSchema = new Schema(
  {
    sessionId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    provider: { type: String, default: 'local' },
    model: { type: String, default: 'local-tutor' },
    latencyMs: { type: Number, default: 0 },
    cached: { type: Boolean, default: false },
    references: { type: Array, default: [] },
    rating: { type: Number, min: 1, max: 5, default: null },
    feedbackComment: { type: String, default: '' },
  },
  { timestamps: true }
);

const pyqSchema = new Schema(
  {
    pyqId: { type: String, required: true, unique: true },
    exam: { type: String, required: true, index: true },
    branch: { type: String, default: 'General', index: true },
    subject: { type: String, required: true, index: true },
    topic: { type: String, default: 'General' },
    year: { type: Number, default: 2024 },
    shiftOrSet: { type: String, default: '' },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    questionType: { type: String, enum: ['MCQ', 'MSQ', 'NAT', 'Caselet'], default: 'MCQ' },
    question: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    solution: { type: String, required: true },
    source: { type: String, default: 'Curated Official PYQ' },
    sourceUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

const generatedQuestionSetSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    exam: { type: String, required: true, index: true },
    branch: { type: String, default: 'General', index: true },
    subject: { type: String, default: 'General', index: true },
    chapter: { type: String, default: 'All Chapters', index: true },
    topic: { type: String, required: true, index: true },
    title: { type: String, required: true },
    questionCount: { type: Number, required: true },
    countOption: { type: String, default: '25' },
    patternAnalysis: {
      detectedTypes: { type: Array, default: [] },
      difficultyDistribution: { type: Object, default: {} },
      recurringConcepts: { type: [String], default: [] },
      sourcePyqCount: { type: Number, default: 0 },
      summary: { type: String, default: '' },
    },
    questions: { type: Array, default: [] },
    provider: { type: String, default: 'local' },
    model: { type: String, default: 'pattern-generator-v1' },
  },
  { timestamps: true }
);

const generatedNoteSetSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    exam: { type: String, required: true, index: true },
    branch: { type: String, default: 'General', index: true },
    subject: { type: String, default: 'General', index: true },
    chapter: { type: String, default: 'All Chapters', index: true },
    topic: { type: String, required: true, index: true },
    title: { type: String, required: true },
    summary: { type: String, default: '' },
    content: { type: String, required: true },
    sections: { type: Array, default: [] },
    references: { type: Array, default: [] },
    provider: { type: String, default: 'local' },
    model: { type: String, default: 'simple-notes-v1' },
  },
  { timestamps: true }
);

const mockTestSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    exam: { type: String, required: true, index: true },
    branch: { type: String, default: 'General' },
    subject: { type: String, default: 'ALL' },
    chapter: { type: String, default: 'All Chapters' },
    topic: { type: String, default: 'Mixed' },
    sourceMode: {
      type: String,
      enum: ['both', 'pyqs_only', 'generated_sets_only'],
      default: 'both',
    },
    questionCount: { type: Number, required: true },
    countOption: { type: String, default: '25' },
    durationMinutes: { type: Number, default: 60 },
    markingScheme: { type: Object, default: {} },
    maxMarks: { type: Number, default: 100 },
    sourceSummary: { type: Object, default: {} },
    questions: { type: Array, default: [] },
    status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
    answers: { type: Object, default: {} },
    timeTakenSeconds: { type: Number, default: 0 },
    analysis: { type: Object, default: null },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = {
  UserModel: models.User || model('User', userSchema),
  SessionModel: models.Session || model('Session', sessionSchema),
  MessageModel: models.Message || model('Message', messageSchema),
  PyqModel: models.Pyq || model('Pyq', pyqSchema),
  GeneratedQuestionSetModel:
    models.GeneratedQuestionSet || model('GeneratedQuestionSet', generatedQuestionSetSchema),
  GeneratedNoteSetModel:
    models.GeneratedNoteSet || model('GeneratedNoteSet', generatedNoteSetSchema),
  MockTestModel: models.MockTest || model('MockTest', mockTestSchema),
};
