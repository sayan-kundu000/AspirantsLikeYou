const env = require('../config/env');
const { EXAM_MAP } = require('../config/exams');
const { retrieveRagContext } = require('./ragService');

function buildSimpleDetailedLocalNotes({ exam, branch, subject, chapter, topic, rag }) {
  const examInfo = EXAM_MAP[exam] || EXAM_MAP.JEE_MAIN;
  const cleanTopic = topic || branch || examInfo.shortName;
  const primaryKb = rag.kbMatches[0] || null;
  const pyqs = rag.matchedPyqs || [];

  const sections = [
    {
      heading: '1. Super-Simple Intuition (Zero Jargon First)',
      body: [
        primaryKb ? primaryKb.intuition : '',
        rag.wikiSummary?.extract ? `**Background Overview:** ${rag.wikiSummary.extract}` : '',
        !primaryKb && !rag.wikiSummary?.extract
          ? `**${cleanTopic}** (${subject || branch}) focuses on understanding the core rule or state transition first, checking assumptions/constraints, and applying the exact equation cleanly.`
          : '',
        '',
        `- **Exam Relevance (${examInfo.shortName} • ${subject || branch}):** ${examInfo.name} (${examInfo.conductingBody}) — ${examInfo.pattern}`,
      ]
        .filter(Boolean)
        .join('\n'),
    },
    {
      heading: '2. Core Concepts, Laws & Complete Breakdown',
      body: [
        ...(primaryKb
          ? primaryKb.coreConcepts.map((c) => `- ${c}`)
          : [
              `- **Scope of ${cleanTopic}:** Master the exact definitions, truth/state tables or boundary conditions, and standard conventions in **${subject || branch}**.`,
              `- **Key Sub-Topics:** Fundamental axioms, edge-case behavior, and multi-step applications in **${chapter && chapter !== 'All Chapters' ? chapter : cleanTopic}**.`,
            ]),
        ...rag.kbMatches.slice(1).flatMap((extra) => extra.coreConcepts.slice(0, 2).map((c) => `- ${c}`)),
        ...(rag.pageExtracts || [])
          .slice(0, 2)
          .map((pe) => `- **Web Source (${pe.domain}):** ${pe.extract.slice(0, 260)}`),
        rag.pubchem
          ? `- **Chemical Reference (PubChem):** Formula \`${rag.pubchem.formula}\`, Molecular Weight \`${rag.pubchem.molecularWeight} g/mol\`, IUPAC: \`${rag.pubchem.iupacName}\`.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    {
      heading: '3. Formula, Theorem & Shortcut Sheet',
      body: [
        ...(primaryKb
          ? primaryKb.formulas.map((f) => `- ${f}`)
          : [
              `- **Invariants First:** Identify what stays fixed (conserved quantities, state transitions, clock edges, or normalization rules).`,
              `- **Core Equation:** Write the exact governing formula for **${cleanTopic}** before substituting numbers.`,
            ]),
        ...rag.kbMatches.slice(1).flatMap((extra) => extra.formulas.slice(0, 2).map((f) => `- ${f}`)),
      ].join('\n'),
    },
    {
      heading: '4. Worked Examples & PYQ Walkthrough',
      body: [
        primaryKb?.workedExample ? `**Worked Example:**\n${primaryKb.workedExample}\n` : '',
        pyqs.length > 0
          ? pyqs
              .slice(0, 3)
              .map(
                (q, idx) =>
                  `**PYQ Example ${idx + 1} (${q.exam} ${q.year} • ${q.topic}):**\n> ${q.question}\n\n- **Correct Answer:** Option **${q.correctAnswer}**\n- **Step-by-Step Solution:** ${q.solution}`
              )
              .join('\n\n')
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    {
      heading: '5. Common Exam Traps & Mistakes to Avoid',
      body: [
        ...(primaryKb ? primaryKb.traps.map((t) => `- ${t}`) : []),
        '- **Unit & Sign / Table Check:** Double-check sign conventions, edge triggers, and unit conversions before locking your answer.',
        '- **Assumption Check:** Verify that ideal conditions hold before applying shortcut formulas.',
      ].join('\n'),
    },
    {
      heading: '6. 60-Second Revision Checklist',
      body: [
        `- [ ] Can I explain **${cleanTopic}** simply in 2 sentences without looking at notes?`,
        `- [ ] Have I memorized every formula, characteristic equation, and edge case in **${cleanTopic}**?`,
        `- [ ] Have I solved a 25-question pattern drill specifically on **${cleanTopic}**?`,
      ].join('\n'),
    },
  ];

  const content = [
    `### ${cleanTopic} — Super-Simple Complete Study Notes (${examInfo.shortName} • ${subject || branch})`,
    '',
    ...sections.flatMap((s) => [`#### ${s.heading}`, s.body, '']),
  ].join('\n');

  return {
    title: `${cleanTopic} (${examInfo.shortName} • ${subject || branch}) — Complete Simple Notes`,
    summary: `RAG-grounded, beginner-friendly notes covering intuition, full concepts, formulas, worked examples, traps, and revision checklist for ${cleanTopic}.`,
    sections,
    content,
    provider: 'rag-local',
    model: 'simple-detailed-notes-v3-rag',
  };
}

async function tryLlmDetailedNotes({ exam, branch, subject, topic, contextText }) {
  const examInfo = EXAM_MAP[exam] || EXAM_MAP.JEE_MAIN;
  const prompt = [
    `Create SUPER SIMPLE, crystal-clear, beginner-friendly YET comprehensive and detailed study notes covering EVERYTHING about "${topic}" strictly for ${examInfo.name} (${branch}${
      subject && subject !== branch ? ` • ${subject}` : ''
    }).`,
    'Structure the notes with clear Markdown headings:',
    '1. Super-Simple Intuition (everyday analogy, zero jargon)',
    '2. Complete Core Concepts & Definitions (cover all subtopics thoroughly)',
    '3. Full Formula / Theorem / Rule Sheet (using LaTeX $...$ and $$...$$)',
    '4. Step-by-Step Worked Examples',
    '5. Common Exam Traps & Fast Shortcuts',
    '6. 60-Second Revision Checklist',
    contextText ? `\nGrounded RAG Reference Context:\n${contextText}` : '',
  ].join('\n');

  if (env.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.geminiModel
      )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 3200 },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return { content: text, provider: 'gemini', model: env.geminiModel };
      }
    } catch {
      // fall through
    }
  }

  const openAiCompat = env.groqApiKey
    ? {
        url: 'https://api.groq.com/openai/v1/chat/completions',
        key: env.groqApiKey,
        model: env.groqModel,
        provider: 'groq',
      }
    : env.openRouterApiKey
    ? {
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key: env.openRouterApiKey,
        model: env.openRouterModel,
        provider: 'openrouter',
      }
    : env.openAiApiKey
    ? {
        url: 'https://api.openai.com/v1/chat/completions',
        key: env.openAiApiKey,
        model: env.openAiModel,
        provider: 'openai',
      }
    : null;

  if (openAiCompat) {
    try {
      const res = await fetch(openAiCompat.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiCompat.key}`,
        },
        body: JSON.stringify({
          model: openAiCompat.model,
          temperature: 0.4,
          max_tokens: 3200,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) return { content: text, provider: openAiCompat.provider, model: openAiCompat.model };
      }
    } catch {
      // fall through
    }
  }

  return null;
}

async function generateTopicNotes({
  exam = 'JEE_MAIN',
  branch = 'Physics',
  subject = '',
  chapter = '',
  topic = '',
  title = '',
}) {
  const resolvedSubject = subject || branch;
  const resolvedChapter = chapter || topic || 'All Chapters';
  const cleanTopic = String(
    topic || (chapter && chapter !== 'All Chapters' ? chapter : '') || resolvedSubject || 'General'
  ).trim();

  const rag = await retrieveRagContext({
    query: cleanTopic,
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    includeExternal: true,
  });

  const contextText = rag.references.map((r) => `- ${r.title}: ${r.snippet}`).join('\n');
  const llmResult = await tryLlmDetailedNotes({
    exam,
    branch,
    subject: resolvedSubject,
    topic: cleanTopic,
    contextText,
  });

  const examInfo = EXAM_MAP[exam] || EXAM_MAP.JEE_MAIN;
  if (llmResult) {
    return {
      title:
        title?.trim() ||
        `${cleanTopic} (${examInfo.shortName} • ${resolvedSubject}) — Simple Detailed Notes`,
      exam,
      branch,
      subject: resolvedSubject,
      chapter: resolvedChapter,
      topic: cleanTopic,
      summary: `AI + RAG grounded super-simple notes covering everything in ${cleanTopic}.`,
      content: llmResult.content,
      sections: [],
      references: rag.references,
      provider: llmResult.provider,
      model: llmResult.model,
    };
  }

  const localNotes = buildSimpleDetailedLocalNotes({
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: cleanTopic,
    rag,
  });

  return {
    title: title?.trim() || localNotes.title,
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: cleanTopic,
    summary: localNotes.summary,
    content: localNotes.content,
    sections: localNotes.sections,
    references: rag.references,
    provider: localNotes.provider,
    model: localNotes.model,
  };
}

module.exports = { generateTopicNotes };
