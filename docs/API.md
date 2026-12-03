# AspirantsLikeYou REST & Socket.io API Reference

Base URL: `http://localhost:5000`

## Health & Providers
- `GET /api/health` — Returns service health, `dbMode` (`mongodb` or `local-json`), `pyqsCount`, and configured AI providers.
- `GET /api/chat/providers` — Lists supported LLM providers (`gemini`, `groq`, `openrouter`, `openai`, `local`).

## Authentication
- `POST /api/auth/register` — Body: `{ name, email, password, targetExam, targetBranch }` -> `{ token, user }`
- `POST /api/auth/login` — Body: `{ email, password }` -> `{ token, user }`
- `GET /api/auth/me` — Bearer token required -> `{ user }`

## Chat & Real-Time Socket.io
- `GET /api/chat/sessions` — List user sessions (Bearer)
- `POST /api/chat/sessions` — Create session `{ title, exam, branch, category }` (Bearer)
- `DELETE /api/chat/sessions/:sessionId` — Delete session and messages (Bearer)
- `GET /api/chat/sessions/:sessionId/messages` — Get conversation history (Bearer)
- `POST /api/chat/message` — Send message `{ sessionId?, message, exam, branch, category }` (Bearer)
- `POST /api/chat/messages/:messageId/rate` — Rate AI message `{ rating: 1..5, feedbackComment? }` (Bearer)
- **Socket.io Events** (`auth: { token }`):
  - Emit `session:join` `{ sessionId }`
  - Emit `chat:send` `{ sessionId?, message, exam, branch, category }`
  - Listen `chat:user_message`, `chat:typing`, `chat:assistant_message`, `chat:error`

## PYQs & Free Resource Connectors
- `GET /api/pyqs/exams` — Full catalog of JEE Main/Adv, NEET, GATE (CS, DA, ME, CE, EE, EC, CH), CAT, MAT, XAT + free portals
- `GET /api/pyqs?exam=&branch=&subject=&search=&difficulty=&limit=` — Filter PYQs
- `POST /api/pyqs/sync-hf` — Sync live questions from Hugging Face Datasets Server (`nalanda`, `jee_main`, `medmcqa`)
- `POST /api/pyqs/:pyqId/bookmark` — Toggle PYQ bookmark (Bearer)
- `POST /api/pyqs/:pyqId/solve` — Mark PYQ solved (Bearer)
- `GET /api/resources/gate-overflow?branch=CS` — Live GitHub Releases from `GATEOverflow/GO-PDFs`
- `GET /api/resources/wikipedia?q=...` — Concept summary via Wikipedia REST API
- `GET /api/resources/pubchem?name=...` — Chemistry properties via PubChem PUG REST API
- `GET /api/resources/arxiv?q=...` — Research references via arXiv API

## Personalization & Admin
- `PUT /api/preferences` — Update `{ chatbotName, theme, responseStyle, targetExam, targetBranch }` (Bearer)
- `GET /api/admin/analytics` — Platform metrics, AI latency, ratings, PYQ distribution, and generated DB capacities (Admin Bearer)

## Topic-Generated Question Sets (Limit: 35,000)
- `GET /api/question-sets?exam=&branch=&topic=&search=` — List saved topic-generated question sets and capacity (`totalInDatabase`, `limit: 35000`, `remaining`)
- `GET /api/question-sets/:id` — Fetch a saved question set with all questions
- `POST /api/question-sets/analyze-patterns` — Analyze PYQ patterns `{ exam, branch, topic }`
- `POST /api/question-sets/generate` — Generate pattern-based practice set `{ exam, branch, topic, count, countOption, title?, saveToDb }` (presets: `25, 35, 50, 70, 100, 125, 150, 250`, or `Custom`; Bearer)
- `POST /api/question-sets` — Add a question set into the topic-generated question sets database (enforces `35,000` limit; Bearer)
- `DELETE /api/question-sets/:id` — Remove a question set from the database (Bearer)

## Topic-Generated Simple Detailed Notes Sets (Limit: 35,000)
- `GET /api/note-sets?exam=&branch=&topic=&search=` — List saved topic-generated notes sets and capacity (`totalInDatabase`, `limit: 35000`, `remaining`)
- `GET /api/note-sets/:id` — Fetch a saved note set
- `POST /api/note-sets/generate` — Generate super-simple detailed notes `{ exam, branch, topic, title?, saveToDb }` (Bearer)
- `POST /api/note-sets` — Add a note set into the topic-generated notes sets database (enforces `35,000` limit; Bearer)
- `DELETE /api/note-sets/:id` — Remove a note set from the database (Bearer)

## Mock Test Arrangement & Result Analysis
- `GET /api/mock-tests/marking-schemes` — Returns official exam-based marking schemes (`JEE_MAIN`, `JEE_ADV`, `NEET`, `GATE`, `CAT`, `MAT`, `XAT`) & preset question counts (`25, 35, 50, 70, 100, 125, 150, 250`)
- `GET /api/mock-tests` — List user's arranged and submitted mock tests (Bearer)
- `GET /api/mock-tests/:id` — Fetch a mock test with questions and analysis (Bearer)
- `POST /api/mock-tests/arrange` — Arrange mock test `{ exam, branch, topic?, count, countOption, sourceMode ('both'|'pyqs_only'|'generated_sets_only'), selectedSetIds?, title? }` using exam-specific marking rules (Bearer)
- `POST /api/mock-tests/:id/submit` — Submit `{ answers, timeTakenSeconds }`, compute official marks, accuracy, source/topic/difficulty breakdown, and question-by-question review (Bearer)
- `DELETE /api/mock-tests/:id` — Delete a mock test (Bearer)
