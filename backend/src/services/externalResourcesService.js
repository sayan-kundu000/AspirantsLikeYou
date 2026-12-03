const cache = require('./cacheService');

const FETCH_TIMEOUT_MS = 8000;

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'AspirantsLikeYou/1.0 (Educational PYQ & AI Tutor)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AspirantsLikeYou/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch live PYQ rows from Hugging Face Datasets Server API
 * Supported datasets:
 * - nalanda: Nalandadata/NalandaJEENEETBench-sample (JEE Main, JEE Adv, NEET)
 * - jee_main: soughed/jee-main-questions
 * - medmcqa: openlifescienceai/medmcqa (Medical/Biology MCQs)
 */
async function fetchHuggingFacePyqs({ datasetKey = 'nalanda', subject = '', limit = 10, offset = 0 } = {}) {
  const cacheKey = `hf:${datasetKey}:${subject}:${limit}:${offset}`;
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const datasetConfigs = {
    nalanda: {
      dataset: 'Nalandadata/NalandaJEENEETBench-sample',
      config: 'default',
      split: 'train',
      examDefault: 'JEE_MAIN',
    },
    jee_main: {
      dataset: 'soughed/jee-main-questions',
      config: 'default',
      split: 'train',
      examDefault: 'JEE_MAIN',
    },
    medmcqa: {
      dataset: 'openlifescienceai/medmcqa',
      config: 'default',
      split: 'validation',
      examDefault: 'NEET',
    },
  };

  const cfg = datasetConfigs[datasetKey] || datasetConfigs.nalanda;
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 25);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  let endpoint = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(
    cfg.dataset
  )}&config=${encodeURIComponent(cfg.config)}&split=${encodeURIComponent(
    cfg.split
  )}&offset=${safeOffset}&length=${safeLimit}`;

  if (subject && datasetKey === 'nalanda') {
    endpoint = `https://datasets-server.huggingface.co/search?dataset=${encodeURIComponent(
      cfg.dataset
    )}&config=${encodeURIComponent(cfg.config)}&split=${encodeURIComponent(
      cfg.split
    )}&query=${encodeURIComponent(subject)}&offset=${safeOffset}&length=${safeLimit}`;
  }

  const data = await fetchJsonWithTimeout(endpoint);
  const rows = Array.isArray(data.rows) ? data.rows : [];

  const normalized = rows.map((entry, idx) => {
    const r = entry.row || {};
    if (datasetKey === 'medmcqa') {
      const options = [r.opa, r.opb, r.opc, r.opd].filter(Boolean);
      const letterMap = ['A', 'B', 'C', 'D'];
      const copIndex = Number(r.cop);
      const correctLetter =
        Number.isInteger(copIndex) && copIndex >= 0 && copIndex < 4 ? letterMap[copIndex] : 'A';
      return {
        pyqId: `HF_MEDMCQA_${r.id || safeOffset + idx}`,
        exam: 'NEET',
        branch: 'Biology (Zoology)',
        subject: r.subject_name || 'Biology & Medicine',
        topic: r.topic_name || 'Medical Science',
        year: 2023,
        shiftOrSet: 'MedMCQA Open Dataset',
        difficulty: 'Medium',
        questionType: 'MCQ',
        question: r.question || '',
        options,
        correctAnswer: correctLetter,
        solution: r.exp || 'Refer to standard NCERT / medical reference explanation.',
        source: `HuggingFace: ${cfg.dataset}`,
        sourceUrl: `https://huggingface.co/datasets/${cfg.dataset}`,
      };
    }

    const subj = r.subject || subject || 'Physics';
    const inferredExam =
      String(subj).toLowerCase().includes('bio') ? 'NEET' : cfg.examDefault;
    const options = [r.option_a, r.option_b, r.option_c, r.option_d].filter(Boolean);
    return {
      pyqId: `HF_${datasetKey.toUpperCase()}_${safeOffset + idx}_${String(r.question || '').slice(0, 12).replace(/\W/g, '')}`,
      exam: inferredExam,
      branch: subj,
      subject: subj,
      topic: r.topic || subj,
      year: Number(r.year) || 2024,
      shiftOrSet: 'HuggingFace Live',
      difficulty: 'Medium',
      questionType: 'MCQ',
      question: r.question || r.problem || '',
      options,
      correctAnswer: String(r.correct_answer || r.answer || 'A').trim(),
      solution: r.solution || r.explanation || 'Ask Acharya AI for a full step-by-step derivation.',
      source: `HuggingFace: ${cfg.dataset}`,
      sourceUrl: `https://huggingface.co/datasets/${cfg.dataset}`,
    };
  }).filter((item) => item.question);

  const result = { dataset: cfg.dataset, count: normalized.length, items: normalized };
  cache.set(cacheKey, result, 1000 * 60 * 30);
  return { ...result, cached: false };
}

/**
 * Fetch GATE Overflow official GO-PDFs GitHub Releases (CS, DA, ME, CE, EE, EC, CH)
 */
async function fetchGateOverflowReleases(branch = '') {
  const cacheKey = `go-releases:${branch}`;
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const releases = await fetchJsonWithTimeout(
    'https://api.github.com/repos/GATEOverflow/GO-PDFs/releases?per_page=8'
  );

  const branchLower = String(branch || '').toLowerCase();
  const assets = [];
  for (const rel of Array.isArray(releases) ? releases : []) {
    for (const asset of rel.assets || []) {
      const name = asset.name || '';
      if (!branchLower || name.toLowerCase().includes(branchLower)) {
        assets.push({
          releaseTag: rel.tag_name,
          releaseName: rel.name || rel.tag_name,
          fileName: name,
          sizeMb: Number(((asset.size || 0) / (1024 * 1024)).toFixed(2)),
          downloadUrl: asset.browser_download_url,
          updatedAt: asset.updated_at,
        });
      }
    }
  }

  const result = {
    repo: 'GATEOverflow/GO-PDFs',
    repoUrl: 'https://github.com/GATEOverflow/GO-PDFs/releases',
    assets: assets.slice(0, 25),
  };
  cache.set(cacheKey, result, 1000 * 60 * 60);
  return { ...result, cached: false };
}

/**
 * Fetch Wikipedia summary for quick concept lookup (free, no key)
 */
async function fetchWikipediaConcept(query) {
  const raw = String(query || '').trim();
  if (!raw) return null;

  // Strip parentheticals and try full cleaned phrase first, then sub-phrases split on '&' or ','
  const stripped = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const candidates = [
    stripped,
    ...stripped.split(/[&,]/).map((s) => s.trim()).filter((s) => s.length >= 3),
  ].filter(Boolean);

  for (const cand of candidates) {
    const cacheKey = `wiki:${cand.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      cand
    )}&limit=3&namespace=0&format=json`;
    const searchData = await fetchJsonWithTimeout(searchUrl);
    const topTitle =
      Array.isArray(searchData) && Array.isArray(searchData[1]) ? searchData[1][0] : null;
    if (!topTitle) continue;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`;
    const summary = await fetchJsonWithTimeout(summaryUrl);
    if (!summary || !summary.extract) continue;

    const result = {
      source: 'Wikipedia REST API',
      title: summary.title,
      extract: summary.extract,
      url:
        summary.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle)}`,
    };
    cache.set(cacheKey, result, 1000 * 60 * 60);
    return result;
  }

  return null;
}

/**
 * Fetch PubChem chemical compound properties (for JEE & NEET Chemistry)
 */
async function fetchPubChemCompound(compoundName) {
  const clean = String(compoundName || '').trim();
  if (!clean) return null;

  const cacheKey = `pubchem:${clean.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
    clean
  )}/property/MolecularFormula,MolecularWeight,IUPACName,CanonicalSMILES/JSON`;
  const data = await fetchJsonWithTimeout(url);
  const props = data?.PropertyTable?.Properties?.[0];
  if (!props) return null;

  const result = {
    source: 'NCBI PubChem PUG REST API',
    cid: props.CID,
    formula: props.MolecularFormula,
    molecularWeight: props.MolecularWeight,
    iupacName: props.IUPACName,
    smiles: props.CanonicalSMILES,
    url: `https://pubchem.ncbi.nlm.nih.gov/compound/${props.CID}`,
  };
  cache.set(cacheKey, result, 1000 * 60 * 60);
  return result;
}

/**
 * Fetch recent arXiv CS/DA/Physics/Math references (for GATE CS/DA & JEE Adv deep dive)
 */
async function fetchArxivReferences(query, maxResults = 3) {
  const clean = String(query || '').trim();
  if (!clean) return [];

  const cacheKey = `arxiv:${clean.toLowerCase()}:${maxResults}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
    clean
  )}&start=0&max_results=${maxResults}`;
  const xml = await fetchTextWithTimeout(url);

  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const title = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]?.replace(/\s+/g, ' ').trim();
    const id = (block.match(/<id>([\s\S]*?)<\/id>/) || [])[1]?.trim();
    const summary = (block.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1]
      ?.replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);
    if (title && id) {
      entries.push({ source: 'arXiv API', title, url: id, summary });
    }
  }
  cache.set(cacheKey, entries, 1000 * 60 * 60);
  return entries;
}

module.exports = {
  fetchHuggingFacePyqs,
  fetchGateOverflowReleases,
  fetchWikipediaConcept,
  fetchPubChemCompound,
  fetchArxivReferences,
};
