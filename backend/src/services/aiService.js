const math = require('mathjs');
const env = require('../config/env');
const { EXAM_MAP } = require('../config/exams');
const cache = require('./cacheService');
const { retrieveRagContext, tokenize } = require('./ragService');

function buildSystemPrompt({ exam, branch, subject, category, chatbotName, responseStyle }) {
  const examInfo = EXAM_MAP[exam] || EXAM_MAP.JEE_MAIN;
  const styleGuide =
    responseStyle === 'concise'
      ? 'Keep explanations crisp, formula-first, and under 180 words.'
      : responseStyle === 'socratic'
      ? 'Guide the aspirant step-by-step with diagnostic hints before giving the final answer.'
      : 'Give clear, structured step-by-step derivations, highlight common exam traps, and end with a quick takeaway.';

  return [
    `You are ${chatbotName || 'Acharya AI'}, an expert competitive exam tutor for Indian aspirants.`,
    `Active Exam: ${examInfo.name} (${examInfo.conductingBody}).`,
    `Active Branch / Stream: ${branch || 'General'}.`,
    subject ? `Active Subject: ${subject}.` : '',
    `Mode: ${category || 'doubt-solver'}.`,
    `Exam Pattern: ${examInfo.pattern}`,
    `Pedagogical Style: ${styleGuide}`,
    'Stay strictly within the active exam, branch, and subject asked by the user. Never mix unrelated subjects.',
    'Use clean Markdown and LaTeX math ($...$ for inline, $$...$$ for display equations).',
    'Never fabricate official cutoffs or dates; cite retrieved RAG context accurately.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function callGemini({ systemPrompt, messages }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 1400 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response');
  return { content: text, provider: 'gemini', model: env.geminiModel };
}

async function callOpenAiCompatible({ endpoint, apiKey, model, providerName, systemPrompt, messages, extraHeaders = {} }) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 1400,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${providerName} error ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${providerName} returned empty response`);
  return { content: text, provider: providerName, model };
}

function tryEvaluateMath(prompt) {
  const match = prompt.match(/(?:calculate|evaluate|solve|compute|simplify)\s+([0-9+\-*/^().\s,a-zA-Z]+)$/i);
  const expr = match ? match[1].trim() : null;
  if (!expr || expr.length > 60) return null;
  try {
    const val = math.evaluate(expr);
    if (typeof val === 'number' || typeof val === 'object') {
      return `**Computed Result:** \`${expr}\` = \`${math.format(val, { precision: 6 })}\``;
    }
  } catch {
    return null;
  }
  return null;
}

async function generateRagGroundedReply({
  prompt,
  exam,
  branch,
  subject,
  category,
  chatbotName,
  responseStyle,
  rag,
}) {
  const examInfo = EXAM_MAP[exam] || EXAM_MAP.JEE_MAIN;
  const mathNote = tryEvaluateMath(prompt);
  const primaryKb = rag.kbMatches[0] || null;
  const matchedNote = rag.matchedNotes[0] || null;
  const wantsNotes =
    category === 'formula-sheet' ||
    category === 'concept-deep-dive' ||
    /\b(notes|summary|formula|formulas|cheat\s*sheet|revision|explain|intuition|concept)\b/i.test(
      prompt
    );

  const lines = [
    `### ${
      primaryKb
        ? primaryKb.title
        : matchedNote
        ? matchedNote.title
        : rag.wikiSummary
        ? `${rag.wikiSummary.title} (${examInfo.shortName} • ${branch || 'General'})`
        : `${examInfo.shortName} (${branch || 'General'}) Study Guide`
    }`,
    '',
  ];

  if (mathNote) {
    lines.push(mathNote, '');
  }

  if (primaryKb) {
    lines.push('#### Simple Intuition', primaryKb.intuition, '');

    lines.push('#### Core Concepts & Rules');
    for (const c of primaryKb.coreConcepts) {
      lines.push(`- ${c}`);
    }
    lines.push('');

    lines.push('#### Key Formulas & Equations');
    for (const f of primaryKb.formulas) {
      lines.push(`- ${f}`);
    }
    lines.push('');

    if (responseStyle !== 'concise' || wantsNotes) {
      lines.push('#### Worked Example', primaryKb.workedExample, '');
      lines.push('#### Common Exam Traps');
      for (const t of primaryKb.traps) {
        lines.push(`- ${t}`);
      }
      lines.push('');
    }
  } else if (matchedNote) {
    lines.push(matchedNote.content, '');
  }

  if (rag.matchedPyqs.length > 0) {
    lines.push('#### Relevant PYQ & Solution');
    for (const pyq of rag.matchedPyqs) {
      lines.push(
        `**[${pyq.exam} ${pyq.year} • ${pyq.branch} • ${pyq.topic}]**`,
        `> ${pyq.question}`,
        '',
        `**Answer:** Option **${pyq.correctAnswer}**`,
        `**Step-by-step Solution:** ${pyq.solution}`,
        ''
      );
    }
  }

  if (rag.pubchem) {
    lines.push(
      `#### Chemical Reference (PubChem)`,
      `Formula: \`${rag.pubchem.formula}\` | MW: \`${rag.pubchem.molecularWeight} g/mol\` | IUPAC: \`${rag.pubchem.iupacName}\``,
      ''
    );
  }
  if (rag.wikiSummary?.extract) {
    lines.push(`#### Encyclopedic Summary (${rag.wikiSummary.title})`, rag.wikiSummary.extract, '');
  }

  if (rag.webSources?.length > 0) {
    lines.push('#### Web-Grounded Insights');
    const extractMap = new Map((rag.pageExtracts || []).map((e) => [e.url, e.extract]));
    rag.webSources.slice(0, 4).forEach((ws, idx) => {
      const refNum = rag.references.findIndex((r) => r.url === ws.url) + 1 || idx + 1;
      const body = extractMap.get(ws.url) || ws.snippet;
      if (body) {
        lines.push(`- **${ws.title}** (*${ws.domain}*): ${body} **[${refNum}]**`);
      }
    });
    lines.push('');
  }

  if (
    !primaryKb &&
    !matchedNote &&
    rag.matchedPyqs.length === 0 &&
    !mathNote &&
    !rag.wikiSummary &&
    !rag.pubchem &&
    (!rag.webSources || rag.webSources.length === 0)
  ) {
    const cleanKeywords = tokenize(prompt).join(' ') || subject || branch || examInfo.shortName;
    lines.push(
      `#### Focused Breakdown: ${cleanKeywords} (${examInfo.shortName} • ${branch})`,
      `- **1. Core Scope:** Focus strictly on **${cleanKeywords}** within **${examInfo.shortName} (${branch})**${
        rag.matchedSyllabus.length
          ? ` — matched syllabus chapter: **${rag.matchedSyllabus[0].chapter}**`
          : ''
      }.`,
      `- **2. Method:** Identify definitions, state/characteristic equations, boundary conditions, and units before solving.`,
      `- **3. Next Step:** Generate full **Simple Notes** or a **Pattern Set** specifically for **${cleanKeywords}** using the tabs in the left sidebar.`
    );
  }

  return {
    content: lines.join('\n'),
    provider: 'rag-local',
    model: `${chatbotName || 'Acharya'} RAG Tutor`,
  };
}

function getAvailableProviders() {
  return {
    activeMode: env.aiProvider,
    providers: [
      { id: 'gemini', name: 'Google Gemini (Free Tier)', configured: Boolean(env.geminiApiKey), model: env.geminiModel },
      { id: 'groq', name: 'Groq (Free Fast Inference)', configured: Boolean(env.groqApiKey), model: env.groqModel },
      { id: 'openrouter', name: 'OpenRouter (:free Models)', configured: Boolean(env.openRouterApiKey), model: env.openRouterModel },
      { id: 'openai', name: 'OpenAI GPT', configured: Boolean(env.openAiApiKey), model: env.openAiModel },
      { id: 'local', name: 'Built-In RAG Exam Tutor', configured: true, model: 'acharya-rag-tutor' },
    ],
  };
}

async function generateTutorReply({
  prompt,
  history = [],
  exam = 'JEE_MAIN',
  branch = 'General',
  subject = '',
  chapter = '',
  category = 'doubt-solver',
  chatbotName = 'Acharya AI',
  responseStyle = 'step-by-step',
  includeLiveContext = true,
}) {
  const startedAt = Date.now();
  const cacheKey = `chat:${exam}:${branch}:${subject}:${category}:${responseStyle}:${prompt.trim().toLowerCase()}`;
  const cached = history.length === 0 ? cache.get(cacheKey) : null;
  if (cached) {
    return { ...cached, cached: true, latencyMs: Date.now() - startedAt };
  }

  const rag = await retrieveRagContext({
    query: prompt,
    exam,
    branch,
    subject,
    chapter,
    includeExternal: includeLiveContext,
  });

  const systemPrompt = buildSystemPrompt({
    exam,
    branch,
    subject,
    category,
    chatbotName,
    responseStyle,
  });

  const ragChunksText = [];
  if (rag.kbMatches.length > 0) {
    for (const kb of rag.kbMatches) {
      ragChunksText.push(
        `[RAG Knowledge Base: ${kb.title}]\nIntuition: ${kb.intuition}\nConcepts: ${kb.coreConcepts.join(
          '; '
        )}\nFormulas: ${kb.formulas.join('; ')}`
      );
    }
  }
  if (rag.matchedPyqs.length > 0) {
    for (const p of rag.matchedPyqs) {
      ragChunksText.push(`[Matched PYQ ${p.year}]: ${p.question} | Answer: ${p.correctAnswer} | ${p.solution}`);
    }
  }
  if (rag.wikiSummary?.extract) {
    ragChunksText.push(`[Wikipedia: ${rag.wikiSummary.title}]: ${rag.wikiSummary.extract}`);
  }
  if (rag.pubchem) {
    ragChunksText.push(`[PubChem]: Formula ${rag.pubchem.formula}, MW ${rag.pubchem.molecularWeight}`);
  }
  if (rag.webSources?.length > 0) {
    const extractMap = new Map((rag.pageExtracts || []).map((e) => [e.url, e.extract]));
    rag.webSources.slice(0, 4).forEach((ws, idx) => {
      const refNum = rag.references.findIndex((r) => r.url === ws.url) + 1 || idx + 1;
      const text = extractMap.get(ws.url) || ws.snippet;
      ragChunksText.push(`[Web Source [${refNum}] ${ws.domain} — ${ws.title}]: ${text}`);
    });
  }

  const contextNote =
    ragChunksText.length > 0
      ? `\n\n[Retrieved RAG & Web Context — stay strictly on-topic and cite sources inline as [1], [2], etc.]\n${ragChunksText.join('\n')}`
      : '';

  const messages = [
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: `${prompt}${contextNote}` },
  ];

  const order =
    env.aiProvider !== 'auto'
      ? [env.aiProvider, 'local']
      : ['gemini', 'groq', 'openrouter', 'openai', 'local'];

  let reply = null;
  for (const prov of order) {
    try {
      if (prov === 'gemini' && env.geminiApiKey) {
        reply = await callGemini({ systemPrompt, messages });
        break;
      }
      if (prov === 'groq' && env.groqApiKey) {
        reply = await callOpenAiCompatible({
          endpoint: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: env.groqApiKey,
          model: env.groqModel,
          providerName: 'groq',
          systemPrompt,
          messages,
        });
        break;
      }
      if (prov === 'openrouter' && env.openRouterApiKey) {
        reply = await callOpenAiCompatible({
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: env.openRouterApiKey,
          model: env.openRouterModel,
          providerName: 'openrouter',
          systemPrompt,
          messages,
          extraHeaders: { 'HTTP-Referer': env.clientOrigin, 'X-Title': 'AspirantsLikeYou' },
        });
        break;
      }
      if (prov === 'openai' && env.openAiApiKey) {
        reply = await callOpenAiCompatible({
          endpoint: 'https://api.openai.com/v1/chat/completions',
          apiKey: env.openAiApiKey,
          model: env.openAiModel,
          providerName: 'openai',
          systemPrompt,
          messages,
        });
        break;
      }
      if (prov === 'local') {
        reply = await generateRagGroundedReply({
          prompt,
          exam,
          branch,
          subject,
          category,
          chatbotName,
          responseStyle,
          rag,
        });
        break;
      }
    } catch (err) {
      console.warn(`[AI] Provider ${prov} failed (${err.message}), trying next fallback.`);
    }
  }

  if (!reply) {
    reply = await generateRagGroundedReply({
      prompt,
      exam,
      branch,
      subject,
      category,
      chatbotName,
      responseStyle,
      rag,
    });
  }

  const finalResult = {
    ...reply,
    references: rag.references,
    cached: false,
    latencyMs: Date.now() - startedAt,
  };

  if (history.length === 0) {
    cache.set(cacheKey, finalResult, 1000 * 60 * 10);
  }
  return finalResult;
}

module.exports = { generateTutorReply, getAvailableProviders };
