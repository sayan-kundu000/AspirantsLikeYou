const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { mongodbUri } = require('../config/env');
const {
  UserModel,
  SessionModel,
  MessageModel,
  PyqModel,
  GeneratedQuestionSetModel,
  GeneratedNoteSetModel,
  MockTestModel,
} = require('../models/schemas');
const { SEED_PYQS } = require('../data/seedPyqs');

const MAX_GENERATED_QUESTION_SETS = 35000;
const MAX_GENERATED_NOTE_SETS = 35000;

const DEFAULT_LOCAL_DB_PATH = path.resolve(__dirname, '../../data/local-db.json');

function getLocalDbPath() {
  return process.env.LOCAL_DB_PATH || DEFAULT_LOCAL_DB_PATH;
}

class DbAdapter {
  constructor() {
    this.mode = 'local-json';
    this.state = {
      users: [],
      sessions: [],
      messages: [],
      pyqs: [],
      generatedQuestionSets: [],
      generatedNoteSets: [],
      mockTests: [],
    };
  }

  async init() {
    let connected = false;
    if (mongodbUri && !process.env.FORCE_LOCAL_DB) {
      try {
        await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 2000 });
        this.mode = 'mongodb';
        connected = true;
        console.log('[DB] Connected to MongoDB');
      } catch (err) {
        await mongoose.disconnect().catch(() => {});
        console.warn(`[DB] MongoDB unavailable (${err.message}). Using local JSON persistence.`);
      }
    }

    if (!connected) {
      this.mode = 'local-json';
      this._loadLocal();
    }

    await this._seedDefaults();
    return this.mode;
  }

  _loadLocal() {
    const dbPath = getLocalDbPath();
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(dbPath)) {
      try {
        const raw = fs.readFileSync(dbPath, 'utf-8');
        const parsed = JSON.parse(raw);
        this.state = {
          users: parsed.users || [],
          sessions: parsed.sessions || [],
          messages: parsed.messages || [],
          pyqs: parsed.pyqs || [],
          generatedQuestionSets: parsed.generatedQuestionSets || [],
          generatedNoteSets: parsed.generatedNoteSets || [],
          mockTests: parsed.mockTests || [],
        };
      } catch {
        this._saveLocal();
      }
    } else {
      this._saveLocal();
    }
  }

  _saveLocal() {
    if (this.mode !== 'local-json') return;
    const dbPath = getLocalDbPath();
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  _newId() {
    return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(12).toString('hex');
  }

  async _seedDefaults() {
    const existingPyqs = await this.countPyqs();
    if (existingPyqs === 0) {
      await this.upsertPyqs(SEED_PYQS);
    }

    const demoEmail = 'aspirant@aspirantslikeyou.in';
    const adminEmail = 'admin@aspirantslikeyou.in';
    if (!(await this.findUserByEmail(demoEmail))) {
      const hash = await bcrypt.hash('Aspirant@123', 10);
      await this.createUser({
        name: 'Demo Aspirant',
        email: demoEmail,
        passwordHash: hash,
        role: 'aspirant',
        targetExam: 'JEE_MAIN',
        targetBranch: 'Physics',
      });
    }
    if (!(await this.findUserByEmail(adminEmail))) {
      const hash = await bcrypt.hash('Admin@123', 10);
      await this.createUser({
        name: 'Platform Admin',
        email: adminEmail,
        passwordHash: hash,
        role: 'admin',
        targetExam: 'GATE',
        targetBranch: 'CS',
      });
    }
  }

  // ---------- Users ----------
  async findUserByEmail(email) {
    const normalized = String(email).toLowerCase().trim();
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.users.find((u) => u.email === normalized) || null;
  }

  async findUserById(id) {
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findById(id).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.users.find((u) => u.id === id) || null;
  }

  async createUser(payload) {
    const now = new Date().toISOString();
    const userDoc = {
      name: payload.name,
      email: String(payload.email).toLowerCase().trim(),
      passwordHash: payload.passwordHash,
      role: payload.role || 'aspirant',
      targetExam: payload.targetExam || 'JEE_MAIN',
      targetBranch: payload.targetBranch || 'General',
      preferences: {
        chatbotName: 'Acharya AI',
        theme: 'dark',
        responseStyle: 'step-by-step',
        ...(payload.preferences || {}),
      },
      bookmarkedPyqs: [],
      solvedPyqs: [],
    };
    if (this.mode === 'mongodb') {
      const created = await UserModel.create(userDoc);
      const obj = created.toObject();
      return { ...obj, id: String(obj._id) };
    }
    const localUser = { id: this._newId(), ...userDoc, createdAt: now, updatedAt: now };
    this.state.users.push(localUser);
    this._saveLocal();
    return localUser;
  }

  async updateUser(id, updates) {
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.state.users[idx] = {
      ...this.state.users[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this._saveLocal();
    return this.state.users[idx];
  }

  async listUsers() {
    if (this.mode === 'mongodb') {
      const docs = await UserModel.find().select('-passwordHash').lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    return this.state.users.map(({ passwordHash, ...rest }) => rest);
  }

  // ---------- Sessions ----------
  async createSession({ userId, title, exam, branch, category }) {
    const now = new Date().toISOString();
    const doc = {
      userId,
      title: title || 'New Study Session',
      exam: exam || 'JEE_MAIN',
      branch: branch || 'General',
      category: category || 'doubt-solver',
    };
    if (this.mode === 'mongodb') {
      const created = await SessionModel.create(doc);
      const obj = created.toObject();
      return { ...obj, id: String(obj._id) };
    }
    const localSession = { id: this._newId(), ...doc, createdAt: now, updatedAt: now };
    this.state.sessions.unshift(localSession);
    this._saveLocal();
    return localSession;
  }

  async listSessions(userId) {
    if (this.mode === 'mongodb') {
      const docs = await SessionModel.find({ userId }).sort({ updatedAt: -1 }).lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    return this.state.sessions
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  async getSession(sessionId) {
    if (this.mode === 'mongodb') {
      const doc = await SessionModel.findById(sessionId).lean().catch(() => null);
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.sessions.find((s) => s.id === sessionId) || null;
  }

  async touchSession(sessionId, updates = {}) {
    if (this.mode === 'mongodb') {
      await SessionModel.findByIdAndUpdate(sessionId, { $set: updates });
      return;
    }
    const idx = this.state.sessions.findIndex((s) => s.id === sessionId);
    if (idx !== -1) {
      this.state.sessions[idx] = {
        ...this.state.sessions[idx],
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      this._saveLocal();
    }
  }

  async deleteSession(sessionId, userId) {
    if (this.mode === 'mongodb') {
      const res = await SessionModel.deleteOne({ _id: sessionId, userId });
      await MessageModel.deleteMany({ sessionId, userId });
      return res.deletedCount > 0;
    }
    const before = this.state.sessions.length;
    this.state.sessions = this.state.sessions.filter(
      (s) => !(s.id === sessionId && s.userId === userId)
    );
    this.state.messages = this.state.messages.filter(
      (m) => !(m.sessionId === sessionId && m.userId === userId)
    );
    this._saveLocal();
    return this.state.sessions.length < before;
  }

  // ---------- Messages ----------
  async createMessage(payload) {
    const now = new Date().toISOString();
    const doc = {
      sessionId: payload.sessionId,
      userId: payload.userId,
      role: payload.role,
      content: payload.content,
      provider: payload.provider || 'local',
      model: payload.model || 'local-tutor',
      latencyMs: payload.latencyMs || 0,
      cached: Boolean(payload.cached),
      references: payload.references || [],
      rating: payload.rating || null,
      feedbackComment: payload.feedbackComment || '',
    };
    if (this.mode === 'mongodb') {
      const created = await MessageModel.create(doc);
      const obj = created.toObject();
      await this.touchSession(payload.sessionId);
      return { ...obj, id: String(obj._id) };
    }
    const localMsg = { id: this._newId(), ...doc, createdAt: now, updatedAt: now };
    this.state.messages.push(localMsg);
    await this.touchSession(payload.sessionId);
    this._saveLocal();
    return localMsg;
  }

  async listMessages(sessionId) {
    if (this.mode === 'mongodb') {
      const docs = await MessageModel.find({ sessionId }).sort({ createdAt: 1 }).lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    return this.state.messages
      .filter((m) => m.sessionId === sessionId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  async rateMessage(messageId, userId, rating, feedbackComment = '') {
    if (this.mode === 'mongodb') {
      const doc = await MessageModel.findOneAndUpdate(
        { _id: messageId, userId },
        { $set: { rating, feedbackComment } },
        { new: true }
      ).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    const idx = this.state.messages.findIndex((m) => m.id === messageId && m.userId === userId);
    if (idx === -1) return null;
    this.state.messages[idx] = {
      ...this.state.messages[idx],
      rating,
      feedbackComment,
      updatedAt: new Date().toISOString(),
    };
    this._saveLocal();
    return this.state.messages[idx];
  }

  // ---------- PYQs ----------
  async countPyqs() {
    if (this.mode === 'mongodb') {
      return PyqModel.countDocuments();
    }
    return this.state.pyqs.length;
  }

  async upsertPyqs(items) {
    if (!Array.isArray(items) || items.length === 0) return 0;
    if (this.mode === 'mongodb') {
      const ops = items.map((item) => ({
        updateOne: {
          filter: { pyqId: item.pyqId },
          update: { $set: item },
          upsert: true,
        },
      }));
      await PyqModel.bulkWrite(ops);
      return items.length;
    }

    let added = 0;
    for (const item of items) {
      const idx = this.state.pyqs.findIndex((p) => p.pyqId === item.pyqId);
      if (idx === -1) {
        this.state.pyqs.push({ id: item.pyqId, ...item, createdAt: new Date().toISOString() });
        added += 1;
      } else {
        this.state.pyqs[idx] = { ...this.state.pyqs[idx], ...item };
      }
    }
    this._saveLocal();
    return added;
  }

  async queryPyqs({ exam, branch, subject, search, difficulty, limit = 40 } = {}) {
    if (this.mode === 'mongodb') {
      const filter = {};
      if (exam && exam !== 'ALL') filter.exam = exam;
      if (branch && branch !== 'ALL') filter.branch = new RegExp(branch, 'i');
      if (subject && subject !== 'ALL') filter.subject = new RegExp(subject, 'i');
      if (difficulty && difficulty !== 'ALL') filter.difficulty = difficulty;
      if (search) {
        const rx = new RegExp(search, 'i');
        filter.$or = [{ question: rx }, { topic: rx }, { subject: rx }];
      }
      const docs = await PyqModel.find(filter).sort({ year: -1 }).limit(Number(limit)).lean();
      return docs.map((d) => ({ ...d, id: d.pyqId || String(d._id) }));
    }

    let items = [...this.state.pyqs];
    if (exam && exam !== 'ALL') items = items.filter((p) => p.exam === exam);
    if (branch && branch !== 'ALL') {
      const b = branch.toLowerCase();
      items = items.filter((p) => (p.branch || '').toLowerCase().includes(b));
    }
    if (subject && subject !== 'ALL') {
      const s = subject.toLowerCase();
      items = items.filter((p) => (p.subject || '').toLowerCase().includes(s));
    }
    if (difficulty && difficulty !== 'ALL') {
      items = items.filter((p) => p.difficulty === difficulty);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (p) =>
          (p.question || '').toLowerCase().includes(q) ||
          (p.topic || '').toLowerCase().includes(q) ||
          (p.subject || '').toLowerCase().includes(q)
      );
    }
    items.sort((a, b) => (b.year || 0) - (a.year || 0));
    return items.slice(0, Number(limit));
  }

  // ---------- Topic-Generated Question Sets (Limit: 35,000) ----------
  getQuestionSetsLimit() {
    return Number(process.env.MAX_GENERATED_QUESTION_SETS) || MAX_GENERATED_QUESTION_SETS;
  }

  async countGeneratedQuestionSets(filter = {}) {
    if (this.mode === 'mongodb') {
      return GeneratedQuestionSetModel.countDocuments(filter);
    }
    if (filter.topic) {
      const t = String(filter.topic).toLowerCase();
      return this.state.generatedQuestionSets.filter((s) => (s.topic || '').toLowerCase() === t).length;
    }
    return this.state.generatedQuestionSets.length;
  }

  async addGeneratedQuestionSet(payload) {
    const limit = this.getQuestionSetsLimit();
    const totalCount = await this.countGeneratedQuestionSets();
    if (totalCount >= limit) {
      const err = new Error(
        `Topic-generated question sets database limit (${limit}) reached. Remove old sets before adding new ones.`
      );
      err.code = 'LIMIT_EXCEEDED';
      throw err;
    }

    const now = new Date().toISOString();
    const doc = {
      userId: payload.userId,
      exam: payload.exam || 'JEE_MAIN',
      branch: payload.branch || 'General',
      subject: payload.subject || payload.branch || 'General',
      chapter: payload.chapter || 'All Chapters',
      topic: payload.topic || 'General',
      title: payload.title,
      questionCount: Number(payload.questionCount) || (payload.questions || []).length,
      countOption: String(payload.countOption || '25'),
      patternAnalysis: payload.patternAnalysis || {},
      questions: payload.questions || [],
      provider: payload.provider || 'local',
      model: payload.model || 'pyq-pattern-synthesizer-v1',
    };

    if (this.mode === 'mongodb') {
      const created = await GeneratedQuestionSetModel.create(doc);
      const obj = created.toObject();
      return { ...obj, id: String(obj._id) };
    }

    const localItem = { id: this._newId(), ...doc, createdAt: now, updatedAt: now };
    this.state.generatedQuestionSets.unshift(localItem);
    this._saveLocal();
    return localItem;
  }

  async listGeneratedQuestionSets({ exam, branch, topic, search, limit = 50 } = {}) {
    if (this.mode === 'mongodb') {
      const filter = {};
      if (exam && exam !== 'ALL') filter.exam = exam;
      if (branch && branch !== 'ALL') filter.branch = new RegExp(branch, 'i');
      if (topic && topic !== 'ALL') filter.topic = new RegExp(topic, 'i');
      if (search) {
        const rx = new RegExp(search, 'i');
        filter.$or = [{ title: rx }, { topic: rx }, { branch: rx }];
      }
      const docs = await GeneratedQuestionSetModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(Number(limit))
        .lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }

    let items = [...this.state.generatedQuestionSets];
    if (exam && exam !== 'ALL') items = items.filter((s) => s.exam === exam);
    if (branch && branch !== 'ALL') {
      const b = branch.toLowerCase();
      items = items.filter((s) => (s.branch || '').toLowerCase().includes(b));
    }
    if (topic && topic !== 'ALL') {
      const t = topic.toLowerCase();
      items = items.filter((s) => (s.topic || '').toLowerCase().includes(t));
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (s) =>
          (s.title || '').toLowerCase().includes(q) ||
          (s.topic || '').toLowerCase().includes(q) ||
          (s.branch || '').toLowerCase().includes(q)
      );
    }
    return items.slice(0, Number(limit));
  }

  async getGeneratedQuestionSet(id) {
    if (this.mode === 'mongodb') {
      const doc = await GeneratedQuestionSetModel.findById(id).lean().catch(() => null);
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.generatedQuestionSets.find((s) => s.id === id) || null;
  }

  async removeGeneratedQuestionSet(id, userId, isAdmin = false) {
    if (this.mode === 'mongodb') {
      const filter = isAdmin ? { _id: id } : { _id: id, userId };
      const res = await GeneratedQuestionSetModel.deleteOne(filter);
      return res.deletedCount > 0;
    }
    const before = this.state.generatedQuestionSets.length;
    this.state.generatedQuestionSets = this.state.generatedQuestionSets.filter((s) =>
      isAdmin ? s.id !== id : !(s.id === id && s.userId === userId)
    );
    this._saveLocal();
    return this.state.generatedQuestionSets.length < before;
  }

  // ---------- Topic-Generated Notes Sets (Limit: 35,000) ----------
  getNoteSetsLimit() {
    return Number(process.env.MAX_GENERATED_NOTE_SETS) || MAX_GENERATED_NOTE_SETS;
  }

  async countGeneratedNoteSets(filter = {}) {
    if (this.mode === 'mongodb') {
      return GeneratedNoteSetModel.countDocuments(filter);
    }
    if (filter.topic) {
      const t = String(filter.topic).toLowerCase();
      return this.state.generatedNoteSets.filter((n) => (n.topic || '').toLowerCase() === t).length;
    }
    return this.state.generatedNoteSets.length;
  }

  async addGeneratedNoteSet(payload) {
    const limit = this.getNoteSetsLimit();
    const totalCount = await this.countGeneratedNoteSets();
    if (totalCount >= limit) {
      const err = new Error(
        `Topic-generated notes sets database limit (${limit}) reached. Remove old note sets before adding new ones.`
      );
      err.code = 'LIMIT_EXCEEDED';
      throw err;
    }

    const now = new Date().toISOString();
    const doc = {
      userId: payload.userId,
      exam: payload.exam || 'JEE_MAIN',
      branch: payload.branch || 'General',
      subject: payload.subject || payload.branch || 'General',
      chapter: payload.chapter || 'All Chapters',
      topic: payload.topic || 'General',
      title: payload.title,
      summary: payload.summary || '',
      content: payload.content,
      sections: payload.sections || [],
      references: payload.references || [],
      provider: payload.provider || 'local',
      model: payload.model || 'simple-detailed-notes-v1',
    };

    if (this.mode === 'mongodb') {
      const created = await GeneratedNoteSetModel.create(doc);
      const obj = created.toObject();
      return { ...obj, id: String(obj._id) };
    }

    const localItem = { id: this._newId(), ...doc, createdAt: now, updatedAt: now };
    this.state.generatedNoteSets.unshift(localItem);
    this._saveLocal();
    return localItem;
  }

  async listGeneratedNoteSets({ exam, branch, topic, search, limit = 50 } = {}) {
    if (this.mode === 'mongodb') {
      const filter = {};
      if (exam && exam !== 'ALL') filter.exam = exam;
      if (branch && branch !== 'ALL') filter.branch = new RegExp(branch, 'i');
      if (topic && topic !== 'ALL') filter.topic = new RegExp(topic, 'i');
      if (search) {
        const rx = new RegExp(search, 'i');
        filter.$or = [{ title: rx }, { topic: rx }, { summary: rx }];
      }
      const docs = await GeneratedNoteSetModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(Number(limit))
        .lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }

    let items = [...this.state.generatedNoteSets];
    if (exam && exam !== 'ALL') items = items.filter((n) => n.exam === exam);
    if (branch && branch !== 'ALL') {
      const b = branch.toLowerCase();
      items = items.filter((n) => (n.branch || '').toLowerCase().includes(b));
    }
    if (topic && topic !== 'ALL') {
      const t = topic.toLowerCase();
      items = items.filter((n) => (n.topic || '').toLowerCase().includes(t));
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (n) =>
          (n.title || '').toLowerCase().includes(q) ||
          (n.topic || '').toLowerCase().includes(q) ||
          (n.summary || '').toLowerCase().includes(q)
      );
    }
    return items.slice(0, Number(limit));
  }

  async getGeneratedNoteSet(id) {
    if (this.mode === 'mongodb') {
      const doc = await GeneratedNoteSetModel.findById(id).lean().catch(() => null);
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.generatedNoteSets.find((n) => n.id === id) || null;
  }

  async removeGeneratedNoteSet(id, userId, isAdmin = false) {
    if (this.mode === 'mongodb') {
      const filter = isAdmin ? { _id: id } : { _id: id, userId };
      const res = await GeneratedNoteSetModel.deleteOne(filter);
      return res.deletedCount > 0;
    }
    const before = this.state.generatedNoteSets.length;
    this.state.generatedNoteSets = this.state.generatedNoteSets.filter((n) =>
      isAdmin ? n.id !== id : !(n.id === id && n.userId === userId)
    );
    this._saveLocal();
    return this.state.generatedNoteSets.length < before;
  }

  // ---------- Mock Tests ----------
  async createMockTest(payload) {
    const now = new Date().toISOString();
    const doc = {
      userId: payload.userId,
      title: payload.title,
      exam: payload.exam,
      branch: payload.branch || 'ALL',
      subject: payload.subject || 'ALL',
      chapter: payload.chapter || 'All Chapters',
      topic: payload.topic || 'Mixed',
      sourceMode: payload.sourceMode || 'both',
      questionCount: payload.questionCount,
      countOption: String(payload.countOption || payload.questionCount),
      durationMinutes: payload.durationMinutes || 60,
      markingScheme: payload.markingScheme || {},
      maxMarks: payload.maxMarks || 100,
      sourceSummary: payload.sourceSummary || {},
      questions: payload.questions || [],
      status: 'in_progress',
      answers: {},
      timeTakenSeconds: 0,
      analysis: null,
      submittedAt: null,
    };

    if (this.mode === 'mongodb') {
      const created = await MockTestModel.create(doc);
      const obj = created.toObject();
      return { ...obj, id: String(obj._id) };
    }
    const localMock = { id: this._newId(), ...doc, createdAt: now, updatedAt: now };
    this.state.mockTests.unshift(localMock);
    this._saveLocal();
    return localMock;
  }

  async listMockTests(userId, limit = 30) {
    if (this.mode === 'mongodb') {
      const docs = await MockTestModel.find({ userId })
        .select('-questions')
        .sort({ createdAt: -1 })
        .limit(Number(limit))
        .lean();
      return docs.map((d) => ({ ...d, id: String(d._id) }));
    }
    return this.state.mockTests
      .filter((m) => m.userId === userId)
      .slice(0, Number(limit))
      .map(({ questions, ...summary }) => summary);
  }

  async getMockTest(id, userId) {
    if (this.mode === 'mongodb') {
      const doc = await MockTestModel.findOne({ _id: id, userId }).lean().catch(() => null);
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    return this.state.mockTests.find((m) => m.id === id && m.userId === userId) || null;
  }

  async submitMockTest(id, userId, { answers, timeTakenSeconds, analysis }) {
    const submittedAt = new Date().toISOString();
    if (this.mode === 'mongodb') {
      const doc = await MockTestModel.findOneAndUpdate(
        { _id: id, userId },
        {
          $set: {
            status: 'submitted',
            answers,
            timeTakenSeconds,
            analysis,
            submittedAt,
          },
        },
        { new: true }
      ).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    }
    const idx = this.state.mockTests.findIndex((m) => m.id === id && m.userId === userId);
    if (idx === -1) return null;
    this.state.mockTests[idx] = {
      ...this.state.mockTests[idx],
      status: 'submitted',
      answers,
      timeTakenSeconds,
      analysis,
      submittedAt,
      updatedAt: submittedAt,
    };
    this._saveLocal();
    return this.state.mockTests[idx];
  }

  async deleteMockTest(id, userId) {
    if (this.mode === 'mongodb') {
      const res = await MockTestModel.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const before = this.state.mockTests.length;
    this.state.mockTests = this.state.mockTests.filter((m) => !(m.id === id && m.userId === userId));
    this._saveLocal();
    return this.state.mockTests.length < before;
  }

  // ---------- Analytics ----------
  async getAnalytics() {
    const [questionSetsCount, noteSetsCount] = await Promise.all([
      this.countGeneratedQuestionSets(),
      this.countGeneratedNoteSets(),
    ]);

    if (this.mode === 'mongodb') {
      const [usersCount, sessionsCount, messagesCount, pyqsCount, assistantMsgs] = await Promise.all([
        UserModel.countDocuments(),
        SessionModel.countDocuments(),
        MessageModel.countDocuments(),
        PyqModel.countDocuments(),
        MessageModel.find({ role: 'assistant' }).select('provider latencyMs rating feedbackComment createdAt').lean(),
      ]);
      const pyqsByExamRaw = await PyqModel.aggregate([
        { $group: { _id: '$exam', count: { $sum: 1 } } },
      ]);
      const pyqsByExam = Object.fromEntries(pyqsByExamRaw.map((r) => [r._id, r.count]));
      return this._computeAnalytics({
        usersCount,
        sessionsCount,
        messagesCount,
        pyqsCount,
        questionSetsCount,
        noteSetsCount,
        assistantMsgs,
        pyqsByExam,
      });
    }

    const pyqsByExam = {};
    for (const p of this.state.pyqs) {
      pyqsByExam[p.exam] = (pyqsByExam[p.exam] || 0) + 1;
    }
    const assistantMsgs = this.state.messages.filter((m) => m.role === 'assistant');
    return this._computeAnalytics({
      usersCount: this.state.users.length,
      sessionsCount: this.state.sessions.length,
      messagesCount: this.state.messages.length,
      pyqsCount: this.state.pyqs.length,
      questionSetsCount,
      noteSetsCount,
      assistantMsgs,
      pyqsByExam,
    });
  }

  _computeAnalytics({
    usersCount,
    sessionsCount,
    messagesCount,
    pyqsCount,
    questionSetsCount = 0,
    noteSetsCount = 0,
    assistantMsgs,
    pyqsByExam,
  }) {
    const providerBreakdown = {};
    let totalLatency = 0;
    let ratedCount = 0;
    let ratingSum = 0;
    const recentFeedback = [];

    for (const m of assistantMsgs) {
      const prov = m.provider || 'local';
      providerBreakdown[prov] = (providerBreakdown[prov] || 0) + 1;
      totalLatency += m.latencyMs || 0;
      if (typeof m.rating === 'number') {
        ratedCount += 1;
        ratingSum += m.rating;
        if (m.feedbackComment) {
          recentFeedback.push({
            rating: m.rating,
            comment: m.feedbackComment,
            provider: prov,
            createdAt: m.createdAt,
          });
        }
      }
    }

    return {
      dbMode: this.mode,
      totals: {
        users: usersCount,
        sessions: sessionsCount,
        messages: messagesCount,
        pyqs: pyqsCount,
        generatedQuestionSets: questionSetsCount,
        generatedQuestionSetsLimit: this.getQuestionSetsLimit(),
        generatedNoteSets: noteSetsCount,
        generatedNoteSetsLimit: this.getNoteSetsLimit(),
      },
      aiPerformance: {
        assistantResponses: assistantMsgs.length,
        avgLatencyMs: assistantMsgs.length ? Math.round(totalLatency / assistantMsgs.length) : 0,
        avgRating: ratedCount ? Number((ratingSum / ratedCount).toFixed(2)) : null,
        ratedCount,
        providerBreakdown,
      },
      pyqsByExam,
      recentFeedback: recentFeedback.slice(-8).reverse(),
    };
  }
}

module.exports = new DbAdapter();
