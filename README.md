# AspirantsLikeYou — AI Exam Mentor & Free PYQ Hub

A full-stack real-time AI chatbot and Previous Year Question (PYQ) practice platform built for Indian competitive exams:

- **Engineering UG:** JEE Main & JEE Advanced (Physics, Chemistry, Mathematics)
- **Medical UG:** NEET UG (Physics, Chemistry, Biology — Botany & Zoology)
- **Engineering PG / PSU:** GATE across **CS, DA, ME, CE, EE, EC, CH**
- **Management MBA:** CAT (VARC, DILR, QA), MAT, XAT (VALR, Decision Making, QADI, GK)

---

## Architecture & Tech Stack

- **Frontend:** Next.js 15, React 19, Tailwind CSS, KaTeX math rendering, Socket.io client
- **Backend:** Node.js, Express.js, Socket.io real-time chat, Helmet, CORS, Express Rate Limit, `mathjs`
- **Database:** MongoDB (via Mongoose schemas) with automatic local JSON persistence fallback (`backend/data/local-db.json`) when MongoDB is not running locally
- **Multi-Provider Free AI Adapter (`AI_PROVIDER=auto`):**
  1. Google Gemini API (Free Tier)
  2. Groq API (Free Fast Inference)
  3. OpenRouter (`:free` models)
  4. OpenAI GPT (optional)
  5. Built-in **Local Smart Tutor Fallback** (matches local PYQs, evaluates math via `mathjs`, fetches Wikipedia/PubChem context with zero API key needed)

---

## Free PYQ & Open Resource APIs Integrated

1. **Hugging Face Datasets Server REST API** (`datasets-server.huggingface.co`):
   - `Nalandadata/NalandaJEENEETBench-sample` (JEE Main, JEE Advanced, NEET)
   - `soughed/jee-main-questions` (JEE Main)
   - `openlifescienceai/medmcqa` (NEET/Medical MCQs)
2. **GitHub REST API (`GATEOverflow/GO-PDFs`)**:
   - Live release assets for GATE **CS, DA, ME, CE, EE, EC, CH** PDF compilations
3. **Wikipedia REST API** (`en.wikipedia.org/api/rest_v1/page/summary/...`) — instant concept summaries
4. **NCBI PubChem PUG REST API** (`pubchem.ncbi.nlm.nih.gov/rest/pug/...`) — Chemistry compound properties
5. **arXiv API** (`export.arxiv.org/api/query`) — CS/DA/Physics/Math references
6. **Curated Official Free Portals:** NTA Downloads, JEE Advanced Archive, NCERT Textbooks, GATE Overflow, NPTEL, IIM CAT, 2IIM, Cracku, AIMA MAT, XLRI XAT

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Copy `backend/.env.example` to `backend/.env` and optionally add free API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENROUTER_API_KEY`) and/or `MONGODB_URI`.
Copy `frontend/.env.local.example` to `frontend/.env.local`.

### 3. Run Backend & Frontend
Terminal 1 (Backend on port `5000`):
```bash
npm run dev:backend
```

Terminal 2 (Frontend on port `3000`):
```bash
npm run dev:frontend
```

### Demo Accounts
- **Aspirant:** `aspirant@aspirantslikeyou.in` / `Aspirant@123`
- **Admin:** `admin@aspirantslikeyou.in` / `Admin@123`

### Run Backend Tests
```bash
npm run test:backend
```
