const cache = require('./cacheService');

const SEARCH_TIMEOUT_MS = 4500;
const PAGE_TIMEOUT_MS = 3500;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function stripTags(html) {
  return decodeHtmlEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function unwrapDdgUrl(rawHref) {
  const decoded = decodeHtmlEntities(rawHref || '');
  try {
    if (decoded.includes('uddg=')) {
      const full = decoded.startsWith('//') ? `https:${decoded}` : decoded;
      const u = new URL(full, 'https://html.duckduckgo.com');
      const target = u.searchParams.get('uddg');
      if (target) return target;
    }
    if (decoded.startsWith('//')) return `https:${decoded}`;
    return decoded;
  } catch {
    return decoded;
  }
}

/**
 * Parse DuckDuckGo HTML search page into structured { title, url, domain, snippet } results.
 */
function parseDuckDuckGoHtml(html, maxResults = 5) {
  const results = [];
  const seenUrls = new Set();

  // Match each result link + snippet block
  const linkRegex = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const snippetRegex = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;

  const links = [];
  let m;
  while ((m = linkRegex.exec(html)) !== null) {
    links.push({ url: unwrapDdgUrl(m[1]), title: stripTags(m[2]) });
  }

  const snippets = [];
  while ((m = snippetRegex.exec(html)) !== null) {
    snippets.push(stripTags(m[1]));
  }

  for (let i = 0; i < links.length && results.length < maxResults; i += 1) {
    const { url, title } = links[i];
    if (!url || !url.startsWith('http') || seenUrls.has(url)) continue;
    seenUrls.add(url);
    results.push({
      type: 'web',
      title: title || extractDomain(url),
      url,
      domain: extractDomain(url),
      snippet: snippets[i] || '',
    });
  }

  return results;
}

async function fetchWithTimeout(url, timeoutMs, accept = 'text/html,application/json') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: accept,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search open educational websites via DuckDuckGo HTML (zero API key required).
 */
async function searchDuckDuckGoWeb(query, maxResults = 5) {
  const clean = String(query || '').trim();
  if (!clean) return [];

  const cacheKey = `ddg:${clean.toLowerCase()}:${maxResults}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(clean)}`;
    const html = await fetchWithTimeout(url, SEARCH_TIMEOUT_MS, 'text/html');
    const parsed = parseDuckDuckGoHtml(html, maxResults);
    if (parsed.length > 0) {
      cache.set(cacheKey, parsed, 1000 * 60 * 30);
    }
    return parsed;
  } catch {
    return [];
  }
}

/**
 * Pick the right StackExchange community site for the active exam & branch/subject.
 */
function resolveStackExchangeSite(exam, branch, subject = '') {
  const hay = `${exam} ${branch} ${subject}`.toLowerCase();
  if (hay.includes('phys')) return 'physics';
  if (hay.includes('chem')) return 'chemistry';
  if (hay.includes('bio')) return 'biology';
  if (hay.includes('digital') || /\b(ee|ec)\b/.test(hay) || hay.includes('circuit')) {
    return 'electronics';
  }
  if (/\bcs\b/.test(hay) || hay.includes('algorithm') || hay.includes('operating') || hay.includes('dbms')) {
    return 'cs';
  }
  if (/\bda\b/.test(hay) || hay.includes('machine learning') || hay.includes('stat') || hay.includes('probab')) {
    return 'stats';
  }
  if (hay.includes('math') || /\b(qa|qadi|cat|mat|xat)\b/.test(hay)) return 'math';
  return 'cs';
}

/**
 * Query StackExchange API (free, no key) for high-quality accepted Q&A references.
 */
async function searchStackExchange(query, { exam = '', branch = '', subject = '' } = {}) {
  const clean = String(query || '').trim();
  if (!clean) return [];

  const site = resolveStackExchangeSite(exam, branch, subject);
  const cacheKey = `se:${site}:${clean.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&accepted=True&pagesize=3&q=${encodeURIComponent(
      clean
    )}&site=${site}`;
    const raw = await fetchWithTimeout(url, SEARCH_TIMEOUT_MS, 'application/json');
    const data = JSON.parse(raw);
    const items = (data.items || []).slice(0, 3).map((item) => ({
      type: 'web',
      title: decodeHtmlEntities(item.title),
      url: item.link,
      domain: `${site}.stackexchange.com`,
      snippet: `Accepted Q&A on ${site}.stackexchange.com (Score: ${item.score}, Tags: ${(
        item.tags || []
      )
        .slice(0, 4)
        .join(', ')})`,
    }));
    if (items.length > 0) {
      cache.set(cacheKey, items, 1000 * 60 * 60);
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Fetch clean readable text excerpt from a returned educational webpage.
 */
async function fetchWebPageExtract(url) {
  if (!url || !url.startsWith('http')) return '';
  const cacheKey = `page:${url}`;
  const cached = cache.get(cacheKey);
  if (cached !== null) return cached;

  try {
    const html = await fetchWithTimeout(url, PAGE_TIMEOUT_MS, 'text/html');
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

    // Prefer <p> paragraphs for clean prose
    const paragraphs = [];
    const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = pRegex.exec(cleaned)) !== null) {
      const txt = stripTags(m[1]);
      if (txt.length >= 60 && !/cookie|privacy policy|subscribe|sign in/i.test(txt)) {
        paragraphs.push(txt);
      }
      if (paragraphs.join(' ').length >= 750) break;
    }

    const extract = paragraphs.join(' ').slice(0, 800);
    cache.set(cacheKey, extract, 1000 * 60 * 60);
    return extract;
  } catch {
    return '';
  }
}

/**
 * Combined ChatGPT-style live web search across DuckDuckGo + StackExchange + top page extract.
 */
async function searchWebSources({ query, exam = '', branch = '', subject = '' }) {
  const clean = String(query || '').trim();
  if (!clean) return { webSources: [], pageExtracts: [] };

  const scopeHint = [
    exam === 'GATE' ? `GATE ${branch}` : exam.replace('_', ' '),
    subject && subject !== 'ALL' && subject !== branch ? subject : '',
  ]
    .filter(Boolean)
    .join(' ');

  const searchQuery = `${clean} ${scopeHint}`.trim();

  const [ddgRes, seRes] = await Promise.allSettled([
    searchDuckDuckGoWeb(searchQuery, 5),
    searchStackExchange(clean, { exam, branch, subject }),
  ]);

  const ddgSources = ddgRes.status === 'fulfilled' ? ddgRes.value : [];
  const seSources = seRes.status === 'fulfilled' ? seRes.value : [];

  // Merge and deduplicate by URL
  const seen = new Set();
  const webSources = [];
  for (const item of [...ddgSources, ...seSources]) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);
    webSources.push(item);
    if (webSources.length >= 6) break;
  }

  // Enrich the top 2 non-StackExchange web hits with clean paragraph extracts
  const pageExtracts = [];
  const topPages = ddgSources.slice(0, 2);
  if (topPages.length > 0) {
    const extracts = await Promise.allSettled(topPages.map((p) => fetchWebPageExtract(p.url)));
    topPages.forEach((p, idx) => {
      const text = extracts[idx]?.status === 'fulfilled' ? extracts[idx].value : '';
      if (text) {
        p.snippet = text.slice(0, 320);
        pageExtracts.push({ title: p.title, url: p.url, domain: p.domain, extract: text });
      }
    });
  }

  return { webSources, pageExtracts };
}

module.exports = {
  parseDuckDuckGoHtml,
  resolveStackExchangeSite,
  searchDuckDuckGoWeb,
  searchStackExchange,
  fetchWebPageExtract,
  searchWebSources,
};
