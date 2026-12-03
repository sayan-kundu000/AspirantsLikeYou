const { KNOWLEDGE_ENTRIES } = require('../data/knowledgeBase');
const { EXAM_MAP } = require('../config/exams');
const { getChaptersForSelection, getSubjectsForExamBranch } = require('../config/syllabusCatalog');
const db = require('./dbAdapter');
const {
  fetchWikipediaConcept,
  fetchPubChemCompound,
  fetchArxivReferences,
} = require('./externalResourcesService');
const { searchWebSources } = require('./webSearchService');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'have', 'does', 'are', 'was', 'were',
  'give', 'make', 'create', 'write', 'show', 'tell', 'explain', 'what', 'which', 'where',
  'when', 'how', 'why', 'about', 'notes', 'note', 'detailed', 'simple', 'formula', 'formulas',
  'sheet', 'cheat', 'summary', 'chapter', 'topic', 'please', 'help', 'solve', 'find', 'calculate',
  'compute', 'step', 'steps', 'question', 'questions', 'pyq', 'pyqs', 'into', 'onto', 'your',
]);

/**
 * Tokenize query into clean domain tokens (whole words, >= 2 chars, no stop words).
 */
function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+\-\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Simple suffix stemmer so "flip-flops" -> "flip", "flops" -> "flop", "circuits" -> "circuit".
 */
function stem(word) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/**
 * Build dynamic RAG corpus chunks from Knowledge Base, Syllabus, PYQs, and Saved Topic Notes,
 * strictly filtered by exam & branch metadata so there is zero cross-subject contamination ("khichdi").
 */
async function buildScopedCorpus({ exam, branch, subject, chapter }) {
  const chunks = [];
  const branchLow = String(branch || '').toLowerCase();
  const subjectLow = String(subject || '').toLowerCase();

  // 1. Knowledge Base entries strictly filtered by exam & branch
  for (const kb of KNOWLEDGE_ENTRIES) {
    const examMatch = !exam || exam === 'ALL' || kb.exams.includes(exam);
    if (!examMatch) continue;

    const branchMatch =
      !branch ||
      branch === 'ALL' ||
      branch === 'General' ||
      kb.branches.some((b) => b.toLowerCase() === branchLow || b.toLowerCase().includes(branchLow));
    if (!branchMatch) continue;

    chunks.push({
      id: `kb:${kb.id}`,
      sourceType: 'knowledge_base',
      title: kb.title,
      subject: kb.subject,
      keywords: kb.keywords,
      text: [
        kb.title,
        kb.subject,
        kb.keywords.join(' '),
        kb.intuition,
        kb.coreConcepts.join(' '),
        kb.formulas.join(' '),
        kb.workedExample,
        kb.traps.join(' '),
      ].join(' '),
      payload: kb,
    });
  }

  // 2. PYQs strictly filtered by exam & branch
  const examPyqs = await db.queryPyqs({
    exam: exam && exam !== 'ALL' ? exam : undefined,
    branch: branch && branch !== 'ALL' && branch !== 'General' ? branch : undefined,
    limit: 200,
  });
  for (const p of examPyqs) {
    chunks.push({
      id: `pyq:${p.pyqId}`,
      sourceType: 'pyq',
      title: `${p.exam} (${p.year}) — ${p.topic}`,
      subject: p.subject || p.branch,
      keywords: tokenize(`${p.subject} ${p.topic}`),
      text: `${p.subject} ${p.topic} ${p.question} ${p.solution}`,
      payload: p,
    });
  }

  // 3. Saved Topic-Generated Notes Sets strictly filtered by exam & branch
  const savedNotes = await db.listGeneratedNoteSets({
    exam: exam && exam !== 'ALL' ? exam : undefined,
    branch: branch && branch !== 'ALL' && branch !== 'General' ? branch : undefined,
    limit: 50,
  });
  for (const n of savedNotes) {
    chunks.push({
      id: `note:${n.id}`,
      sourceType: 'saved_note',
      title: n.title,
      subject: n.subject || n.branch,
      keywords: tokenize(`${n.subject || ''} ${n.chapter || ''} ${n.topic}`),
      text: `${n.title} ${n.topic} ${n.summary} ${n.content}`,
      payload: n,
    });
  }

  // 4. Syllabus Chapters for subject/chapter context
  if (exam && EXAM_MAP[exam]) {
    const subjects = subject && subject !== 'ALL' ? [subject] : getSubjectsForExamBranch(exam, branch);
    for (const subj of subjects) {
      const chapters = getChaptersForSelection(exam, branch, subj);
      for (const chap of chapters) {
        if (subjectLow && subjectLow !== 'all' && !subj.toLowerCase().includes(subjectLow)) continue;
        chunks.push({
          id: `syl:${exam}:${branch}:${subj}:${chap}`,
          sourceType: 'syllabus',
          title: `${exam} ${branch} • ${subj}: ${chap}`,
          subject: subj,
          keywords: tokenize(`${subj} ${chap}`),
          text: `${subj} ${chap}`,
          payload: { exam, branch, subject: subj, chapter: chap },
        });
      }
    }
  }

  return chunks;
}

/**
 * BM25-inspired IDF + whole-word / exact-phrase retriever.
 * Prevents false substring collisions like "the" matching "thermo".
 */
function scoreChunks(chunks, queryText, { subject = '', chapter = '' } = {}) {
  const rawQuery = String(queryText || '').toLowerCase();
  const queryTokens = tokenize(queryText).map(stem);
  if (queryTokens.length === 0) return [];

  const N = Math.max(chunks.length, 1);
  const df = {};
  const chunkTokenSets = chunks.map((c) => {
    const tokens = new Set(tokenize(c.text).map(stem));
    for (const t of tokens) {
      df[t] = (df[t] || 0) + 1;
    }
    return tokens;
  });

  const subjLow = String(subject || '').toLowerCase();
  const chapLow = String(chapter || '').toLowerCase();

  const results = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    const tokenSet = chunkTokenSets[i];
    let score = 0;

    // 1. Exact keyword phrase matches (highest precision)
    for (const kw of chunk.keywords || []) {
      const kwClean = String(kw).toLowerCase();
      if (kwClean.length >= 3) {
        // Word-boundary regex check so "the" never matches "thermo"
        const escaped = kwClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
        if (rx.test(rawQuery)) {
          score += kwClean.includes(' ') ? 10 : 6;
        }
      }
    }

    // 2. IDF-weighted stemmed token overlap
    for (const qt of queryTokens) {
      if (tokenSet.has(qt)) {
        const idf = Math.log(1 + (N - (df[qt] || 0) + 0.5) / ((df[qt] || 0) + 0.5));
        score += 2 + idf;
      }
    }

    // 3. Subject / Chapter metadata alignment boost
    if (subjLow && subjLow !== 'all' && chunk.subject && chunk.subject.toLowerCase().includes(subjLow)) {
      score += 3;
    }
    if (chapLow && chapLow !== 'all chapters' && chunk.text.toLowerCase().includes(chapLow)) {
      score += 3;
    }

    if (score >= 2.5) {
      results.push({ chunk, score });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

/**
 * Full RAG Retrieval Pipeline:
 * 1) Strict Exam + Branch scoped local corpus retrieval (Knowledge Base, PYQs, Saved Notes, Syllabus)
 * 2) Live External Retrieval Augmentation (Wikipedia, PubChem for Chemistry, arXiv for GATE CS/DA)
 */
async function retrieveRagContext({
  query,
  exam = 'JEE_MAIN',
  branch = 'General',
  subject = '',
  chapter = '',
  includeExternal = true,
}) {
  const chunks = await buildScopedCorpus({ exam, branch, subject, chapter });
  const ranked = scoreChunks(chunks, `${query} ${chapter !== 'All Chapters' ? chapter : ''}`, {
    subject,
    chapter,
  });

  const kbMatches = ranked
    .filter((r) => r.chunk.sourceType === 'knowledge_base')
    .slice(0, 2)
    .map((r) => r.chunk.payload);

  const matchedPyqs = ranked
    .filter((r) => r.chunk.sourceType === 'pyq')
    .slice(0, 2)
    .map((r) => r.chunk.payload);

  const matchedNotes = ranked
    .filter((r) => r.chunk.sourceType === 'saved_note')
    .slice(0, 1)
    .map((r) => r.chunk.payload);

  const matchedSyllabus = ranked
    .filter((r) => r.chunk.sourceType === 'syllabus')
    .slice(0, 2)
    .map((r) => r.chunk.payload);

  const references = [];
  for (const kb of kbMatches) {
    references.push({
      type: 'rag_kb',
      title: `RAG KB: ${kb.title}`,
      snippet: kb.intuition.slice(0, 160),
    });
  }
  for (const p of matchedPyqs) {
    references.push({
      type: 'pyq',
      title: `${p.exam} (${p.year}) — ${p.topic}`,
      url: p.sourceUrl || '',
      snippet: p.question.slice(0, 140),
    });
  }
  for (const n of matchedNotes) {
    references.push({
      type: 'saved_note',
      title: `Saved Notes: ${n.title}`,
      snippet: n.summary.slice(0, 140),
    });
  }

  let wikiSummary = null;
  let pubchem = null;
  const arxivPapers = [];
  let webSources = [];
  let pageExtracts = [];

  if (includeExternal) {
    const cleanTokens = tokenize(query).slice(0, 4);
    const cleanPhrase = cleanTokens.join(' ');

    if (cleanPhrase && !/^(hi|hello|hey|thanks)$/i.test(query.trim())) {
      const contextHint =
        exam === 'GATE' && branch === 'CS'
          ? 'digital computer'
          : branch && branch !== 'General' && branch !== 'ALL'
          ? branch
          : '';

      const [wikiSettled, webSettled] = await Promise.allSettled([
        (async () =>
          (await fetchWikipediaConcept(`${cleanPhrase} ${contextHint}`.trim())) ||
          (await fetchWikipediaConcept(cleanPhrase)))(),
        searchWebSources({ query: cleanPhrase, exam, branch, subject }),
      ]);

      if (wikiSettled.status === 'fulfilled' && wikiSettled.value?.extract) {
        wikiSummary = wikiSettled.value;
        references.push({
          type: 'wikipedia',
          title: `Wikipedia: ${wikiSummary.title}`,
          domain: 'en.wikipedia.org',
          url: wikiSummary.url,
          snippet: wikiSummary.extract.slice(0, 420),
        });
      }

      if (webSettled.status === 'fulfilled' && webSettled.value) {
        webSources = webSettled.value.webSources || [];
        pageExtracts = webSettled.value.pageExtracts || [];
        for (const ws of webSources) {
          if (!references.some((r) => r.url && r.url === ws.url)) {
            references.push(ws);
          }
        }
      }
    }

    if (
      (branch || '').toLowerCase().includes('chem') ||
      /\b(benzene|ethanol|acetone|glucose|methane|ammonia|phenol|aspirin|urea|acetic acid|sulfuric acid)\b/i.test(
        query
      )
    ) {
      const chemMatch = query.match(
        /\b(benzene|ethanol|acetone|glucose|methane|ammonia|phenol|aspirin|urea|acetic acid|sulfuric acid)\b/i
      );
      if (chemMatch) {
        try {
          pubchem = await fetchPubChemCompound(chemMatch[1]);
          if (pubchem) {
            references.push({
              type: 'pubchem',
              title: `PubChem: ${chemMatch[1]} (${pubchem.formula})`,
              url: pubchem.url,
              snippet: `MW: ${pubchem.molecularWeight} g/mol | IUPAC: ${pubchem.iupacName}`,
            });
          }
        } catch {
          // offline safe
        }
      }
    }

    if (exam === 'GATE' && ['CS', 'DA'].includes(branch) && cleanPhrase) {
      try {
        const papers = await fetchArxivReferences(cleanPhrase, 2);
        for (const paper of papers) {
          arxivPapers.push(paper);
          references.push({
            type: 'arxiv',
            title: paper.title,
            url: paper.url,
            snippet: paper.summary,
          });
        }
      } catch {
        // offline safe
      }
    }
  }

  return {
    kbMatches,
    matchedPyqs,
    matchedNotes,
    matchedSyllabus,
    wikiSummary,
    pubchem,
    arxivPapers,
    webSources,
    pageExtracts,
    references,
    cleanQueryTopic: tokenize(query).join(' '),
  };
}

module.exports = {
  tokenize,
  buildScopedCorpus,
  scoreChunks,
  retrieveRagContext,
};
