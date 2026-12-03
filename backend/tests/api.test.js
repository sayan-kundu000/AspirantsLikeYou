const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDbPath = path.join(os.tmpdir(), `aly_test_${Date.now()}.json`);
process.env.FORCE_LOCAL_DB = '1';
process.env.LOCAL_DB_PATH = tempDbPath;

const db = require('../src/services/dbAdapter');
const { createApp } = require('../src/app');

let server;
let baseUrl;
let token;
let adminToken;
let sessionId;
let assistantMessageId;

test.before(async () => {
  await db.init();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (fs.existsSync(tempDbPath)) {
    fs.unlinkSync(tempDbPath);
  }
});

test('GET /api/health returns service status and seeded PYQs', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.ok(body.pyqsCount >= 18);
});

test('GET /api/pyqs covers JEE, NEET, GATE (7 branches), CAT, MAT, XAT', async () => {
  const res = await fetch(`${baseUrl}/api/pyqs?limit=100`);
  assert.equal(res.status, 200);
  const body = await res.json();
  const exams = new Set(body.pyqs.map((q) => q.exam));
  for (const requiredExam of ['JEE_MAIN', 'JEE_ADV', 'NEET', 'GATE', 'CAT', 'MAT', 'XAT']) {
    assert.ok(exams.has(requiredExam), `Missing exam ${requiredExam}`);
  }
  const gateBranches = new Set(body.pyqs.filter((q) => q.exam === 'GATE').map((q) => q.branch));
  for (const branch of ['CS', 'DA', 'ME', 'CE', 'EE', 'EC', 'CH']) {
    assert.ok(gateBranches.has(branch), `Missing GATE branch ${branch}`);
  }

  const examsRes = await fetch(`${baseUrl}/api/pyqs/exams`);
  assert.equal(examsRes.status, 200);
  const examsData = (await examsRes.json()).exams;
  const gateExam = examsData.find((e) => e.id === 'GATE');
  assert.equal(gateExam.hasSubjectSelection, true);
  assert.ok(gateExam.subjectsByBranch.CS.Algorithms.length >= 4);
  const jeeExam = examsData.find((e) => e.id === 'JEE_MAIN');
  assert.ok(jeeExam.chaptersBySubject.Physics.length >= 15);
});

test('Auth register/login + real chat flow + rating + preferences', async () => {
  const email = `test_${Date.now()}@aspirants.in`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Aspirant',
      email,
      password: 'Password123',
      targetExam: 'GATE',
      targetBranch: 'CS',
    }),
  });
  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  token = regBody.token;
  assert.ok(token);

  const chatRes = await fetch(`${baseUrl}/api/chat/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      category: 'doubt-solver',
      message: 'Explain Master Theorem recurrence T(n) = 2T(n/2) + n log n',
      includeLiveContext: false,
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatBody = await chatRes.json();
  sessionId = chatBody.session.id;
  assistantMessageId = chatBody.assistantMessage.id;
  assert.ok(chatBody.assistantMessage.content.length > 100);
  assert.ok(!chatBody.assistantMessage.content.includes('Running in **Local Smart Tutor Mode**'));
  assert.ok(chatBody.assistantMessage.content.includes('Simple Intuition'));
  assert.ok(chatBody.assistantMessage.content.includes('Key Formulas'));

  const rateRes = await fetch(`${baseUrl}/api/chat/messages/${assistantMessageId}/rate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ rating: 5, feedbackComment: 'Clear derivation!' }),
  });
  assert.equal(rateRes.status, 200);

  const prefRes = await fetch(`${baseUrl}/api/preferences`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ chatbotName: 'GATE Guru', theme: 'light', responseStyle: 'concise' }),
  });
  assert.equal(prefRes.status, 200);
  const prefBody = await prefRes.json();
  assert.equal(prefBody.user.preferences.chatbotName, 'GATE Guru');
});

test('Admin analytics endpoint enforces role and returns metrics', async () => {
  const denied = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(denied.status, 403);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@aspirantslikeyou.in',
      password: 'Admin@123',
    }),
  });
  assert.equal(loginRes.status, 200);
  adminToken = (await loginRes.json()).token;

  const adminRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminRes.status, 200);
  const analytics = await adminRes.json();
  assert.ok(analytics.totals.users >= 2);
  assert.ok(analytics.totals.sessions >= 1);
  assert.ok(analytics.totals.pyqs >= 18);
  assert.equal(analytics.totals.generatedQuestionSetsLimit, 35000);
  assert.equal(analytics.totals.generatedNoteSetsLimit, 35000);
});

test('PYQ Pattern Question Set Generator (25..250, Custom) + Add/Remove + 35000 DB limit', async () => {
  // Check default 35000 limit metadata
  const listBefore = await fetch(`${baseUrl}/api/question-sets`);
  assert.equal(listBefore.status, 200);
  const listBeforeBody = await listBefore.json();
  assert.equal(listBeforeBody.limit, 35000);
  assert.deepEqual(listBeforeBody.presetCounts, [25, 35, 50, 70, 100, 125, 150, 250]);

  // Pattern analysis
  const patRes = await fetch(`${baseUrl}/api/question-sets/analyze-patterns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: 'GATE', branch: 'CS', topic: 'Algorithms' }),
  });
  assert.equal(patRes.status, 200);
  const patBody = await patRes.json();
  assert.ok(patBody.analysis.summary.length > 10);

  // Generate 250 questions set & add to DB
  const gen250Res = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      topic: 'Master Theorem',
      count: 250,
      countOption: '250',
      saveToDb: true,
    }),
  });
  assert.equal(gen250Res.status, 201);
  const gen250Body = await gen250Res.json();
  assert.equal(gen250Body.set.questionCount, 250);
  assert.equal(gen250Body.set.questions.length, 250);
  assert.equal(gen250Body.limit, 35000);

  // Generate two consecutive 25-Q sets for the same exam/topic and verify they are fresh & non-identical
  const setARes = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'JEE_MAIN',
      branch: 'Physics',
      topic: 'Electrostatics',
      count: 25,
      countOption: '25',
      saveToDb: false,
    }),
  });
  const setBRes = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'JEE_MAIN',
      branch: 'Physics',
      topic: 'Electrostatics',
      count: 25,
      countOption: '25',
      saveToDb: false,
    }),
  });
  assert.equal(setARes.status, 200);
  assert.equal(setBRes.status, 200);
  const setAQ = (await setARes.json()).set.questions.map((q) => q.question);
  const setBQ = (await setBRes.json()).set.questions.map((q) => q.question);
  assert.notDeepEqual(setAQ, setBQ, 'Consecutive generated sets should not repeat identically');

  // Strict topic lock test: Optics should NEVER pull Projectile/Bohr/Resistor questions
  const opticsRes = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'JEE_MAIN',
      branch: 'Physics',
      subject: 'Physics',
      chapter: 'Ray Optics & Optical Instruments',
      topic: 'Ray Optics & Optical Instruments',
      count: 25,
      countOption: '25',
      saveToDb: false,
    }),
  });
  assert.equal(opticsRes.status, 200);
  const opticsSet = (await opticsRes.json()).set;
  assert.equal(opticsSet.questions.length, 25);
  assert.ok(
    opticsSet.questions.every(
      (q) =>
        !q.question.toLowerCase().includes('projectile') &&
        !q.question.toLowerCase().includes('bohr')
    ),
    'Topic-locked generation should not leak unrelated chapters'
  );

  // Generate Custom (e.g. 37) without saving first, then Add explicitly
  const previewCustomRes = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'JEE_MAIN',
      branch: 'Physics',
      topic: 'Electrostatics',
      count: 37,
      countOption: 'Custom',
      saveToDb: false,
    }),
  });
  assert.equal(previewCustomRes.status, 200);
  const previewCustom = await previewCustomRes.json();
  assert.equal(previewCustom.saved, false);
  assert.equal(previewCustom.set.questions.length, 37);

  const addRes = await fetch(`${baseUrl}/api/question-sets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(previewCustom.set),
  });
  assert.equal(addRes.status, 201);
  const addBody = await addRes.json();

  // Enforce limit check when cap is reached
  process.env.MAX_GENERATED_QUESTION_SETS = '2';
  const overLimitRes = await fetch(`${baseUrl}/api/question-sets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(previewCustom.set),
  });
  assert.equal(overLimitRes.status, 400);
  const overLimitBody = await overLimitRes.json();
  assert.equal(overLimitBody.code, 'LIMIT_EXCEEDED');
  delete process.env.MAX_GENERATED_QUESTION_SETS;

  // Remove from DB
  const delRes = await fetch(`${baseUrl}/api/question-sets/${addBody.set.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  const delBody = await delRes.json();
  assert.equal(delBody.removed, true);
});

test('Super-Simple Detailed Topic Notes Model + Add/Remove + 35000 DB limit', async () => {
  const listBefore = await fetch(`${baseUrl}/api/note-sets`);
  assert.equal(listBefore.status, 200);
  const listBeforeBody = await listBefore.json();
  assert.equal(listBeforeBody.limit, 35000);

  const genRes = await fetch(`${baseUrl}/api/note-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'NEET',
      branch: 'Biology (Botany)',
      topic: 'Photosynthesis C4 Pathway',
      saveToDb: true,
    }),
  });
  assert.equal(genRes.status, 201);
  const genBody = await genRes.json();
  assert.ok(genBody.note.content.includes('Super-Simple Intuition'));
  assert.ok(genBody.note.content.includes('PEPcase'));
  assert.ok(genBody.note.content.includes('Worked Example'));
  assert.equal(genBody.limit, 35000);

  // Enforce limit check
  process.env.MAX_GENERATED_NOTE_SETS = '1';
  const overLimitRes = await fetch(`${baseUrl}/api/note-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'CAT',
      branch: 'QA',
      topic: 'Time Speed Distance',
      saveToDb: true,
    }),
  });
  assert.equal(overLimitRes.status, 400);
  assert.equal((await overLimitRes.json()).code, 'LIMIT_EXCEEDED');
  delete process.env.MAX_GENERATED_NOTE_SETS;

  // Remove from DB
  const delRes = await fetch(`${baseUrl}/api/note-sets/${genBody.note.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).removed, true);
});

test('Mock Test Model arranges from PYQs + generated sets with exam marking & returns full analysis', async () => {
  // 1. Arrange JEE_MAIN 25-Q mock test from BOTH PYQs + existing generated set
  const arrangeRes = await fetch(`${baseUrl}/api/mock-tests/arrange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'JEE_MAIN',
      branch: 'Physics',
      count: 25,
      countOption: '25',
      sourceMode: 'both',
    }),
  });
  assert.equal(arrangeRes.status, 201);
  const { mockTest } = await arrangeRes.json();
  assert.equal(mockTest.questionCount, 25);
  assert.equal(mockTest.maxMarks, 100); // 25 * +4 for JEE_MAIN
  assert.ok(mockTest.sourceSummary.pyqCount >= 1);
  assert.ok(mockTest.questions.every((q) => q.positiveMarks === 4 && q.negativeMarks === 1));

  // 2. Submit answers: Q1 correct (+4), Q2 wrong (-1), rest unattempted -> net 3 marks
  const q1 = mockTest.questions[0];
  const q2 = mockTest.questions[1];
  const wrongOpt = ['A', 'B', 'C', 'D'].find((l) => l !== q2.correctAnswer) || 'D';
  const submitRes = await fetch(`${baseUrl}/api/mock-tests/${mockTest.id}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      answers: { '1': q1.correctAnswer, '2': wrongOpt },
      timeTakenSeconds: 180,
    }),
  });
  assert.equal(submitRes.status, 200);
  const submitBody = await submitRes.json();
  assert.equal(submitBody.analysis.scorecard.obtainedMarks, 3);
  assert.equal(submitBody.analysis.scorecard.positiveScore, 4);
  assert.equal(submitBody.analysis.scorecard.negativePenalty, 1);
  assert.equal(submitBody.analysis.scorecard.correctCount, 1);
  assert.equal(submitBody.analysis.scorecard.incorrectCount, 1);
  assert.equal(submitBody.analysis.scorecard.unattemptedCount, 23);
  assert.ok(submitBody.analysis.topicBreakdown.length >= 1);
  assert.ok(submitBody.analysis.sourceBreakdown.length >= 1);
  assert.equal(submitBody.analysis.questionReview.length, 25);

  // 3. Arrange GATE 35-Q mock test and verify variable 1-mark & 2-mark scheme
  const gateRes = await fetch(`${baseUrl}/api/mock-tests/arrange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      count: 35,
      countOption: '35',
      sourceMode: 'both',
    }),
  });
  assert.equal(gateRes.status, 201);
  const gateMock = (await gateRes.json()).mockTest;
  assert.equal(gateMock.questionCount, 35);
  assert.ok(gateMock.questions.some((q) => q.positiveMarks === 1));
  assert.ok(gateMock.questions.some((q) => q.positiveMarks === 2));

  // 4. Arrange CAT Custom (15) mock test and verify +3/-1 scheme
  const catRes = await fetch(`${baseUrl}/api/mock-tests/arrange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'CAT',
      branch: 'QA',
      count: 15,
      countOption: 'Custom',
      sourceMode: 'both',
    }),
  });
  assert.equal(catRes.status, 201);
  const catMock = (await catRes.json()).mockTest;
  assert.equal(catMock.maxMarks, 45);

  // Delete mock test
  const delRes = await fetch(`${baseUrl}/api/mock-tests/${catMock.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).deleted, true);
});

test('RAG Subject Isolation: GATE CS Flip-Flops never leaks Physics or Recurrence Relations', async () => {
  // 1. Chat: "Give me the formula sheet of Flip Flops." in GATE CS -> must return Digital Logic Flip-Flops, NOT Physics
  const ffChatRes = await fetch(`${baseUrl}/api/chat/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      subject: 'Digital Logic',
      category: 'formula-sheet',
      message: 'Give me the formula sheet of Flip Flops.',
      includeLiveContext: false,
    }),
  });
  assert.equal(ffChatRes.status, 200);
  const ffText = (await ffChatRes.json()).assistantMessage.content;
  assert.ok(ffText.includes('Flip-Flop'), 'Should return Flip-Flops content');
  assert.ok(ffText.includes('Q_{n+1}'), 'Should return characteristic equations');
  assert.ok(!ffText.toLowerCase().includes('thermodynamics'), 'Must NOT leak Physics Thermodynamics');

  // 2. Question Set: GATE CS Digital Logic Flip-Flops -> must NOT contain Recurrence Relations / Master Theorem
  const ffSetRes = await fetch(`${baseUrl}/api/question-sets/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      subject: 'Digital Logic',
      chapter: 'Sequential Circuits (Flip-Flops, Counters & Registers)',
      topic: 'Sequential Circuits (Flip-Flops, Counters & Registers)',
      count: 25,
      countOption: '25',
      saveToDb: false,
    }),
  });
  assert.equal(ffSetRes.status, 200);
  const ffSet = (await ffSetRes.json()).set;
  assert.equal(ffSet.questions.length, 25);
  assert.ok(
    ffSet.questions.every(
      (q) =>
        !q.question.toLowerCase().includes('recurrence') &&
        !q.question.toLowerCase().includes('master theorem')
    ),
    'Flip-Flops question set must NOT contain Recurrence Relations'
  );
  assert.ok(
    ffSet.questions.some(
      (q) =>
        q.question.toLowerCase().includes('flip-flop') ||
        q.question.toLowerCase().includes('counter')
    ),
    'Flip-Flops question set must contain Flip-Flop / Counter questions'
  );

  // 3. Mock Test: GATE CS Flip-Flops -> must NOT pull Master Theorem PYQs
  const ffMockRes = await fetch(`${baseUrl}/api/mock-tests/arrange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      exam: 'GATE',
      branch: 'CS',
      subject: 'Digital Logic',
      chapter: 'Sequential Circuits (Flip-Flops, Counters & Registers)',
      topic: 'Flip Flops',
      count: 25,
      countOption: '25',
      sourceMode: 'both',
    }),
  });
  assert.equal(ffMockRes.status, 201);
  const ffMock = (await ffMockRes.json()).mockTest;
  assert.equal(ffMock.questions.length, 25);
  assert.ok(
    ffMock.questions.every(
      (q) =>
        !q.question.toLowerCase().includes('recurrence') &&
        !q.question.toLowerCase().includes('master theorem')
    ),
    'Flip-Flops mock test must NOT leak Recurrence Relations'
  );
});

test('Web Search Parser & StackExchange site router for ChatGPT-style citations', async () => {
  const {
    parseDuckDuckGoHtml,
    resolveStackExchangeSite,
  } = require('../src/services/webSearchService');

  assert.equal(resolveStackExchangeSite('GATE', 'CS', 'Digital Logic'), 'electronics');
  assert.equal(resolveStackExchangeSite('GATE', 'CS', 'Algorithms'), 'cs');
  assert.equal(resolveStackExchangeSite('JEE_MAIN', 'Physics', ''), 'physics');
  assert.equal(resolveStackExchangeSite('NEET', 'Chemistry', ''), 'chemistry');
  assert.equal(resolveStackExchangeSite('CAT', 'QA', ''), 'math');

  const sampleHtml = `
    <div class="result">
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.geeksforgeeks.org%2Fflip-flop-types-their-conversion-and-applications%2F">Flip-Flop Types and Applications - GeeksforGeeks</a>
      <a class="result__snippet">A flip-flop is a sequential digital circuit that stores one bit of data.</a>
    </div>
  `;
  const parsed = parseDuckDuckGoHtml(sampleHtml, 5);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].domain, 'geeksforgeeks.org');
  assert.equal(
    parsed[0].url,
    'https://www.geeksforgeeks.org/flip-flop-types-their-conversion-and-applications/'
  );
  assert.ok(parsed[0].snippet.includes('sequential digital circuit'));
});
