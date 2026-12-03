const crypto = require('crypto');
const env = require('../config/env');
const { EXAM_MAP } = require('../config/exams');
const { getChaptersForSelection, getSubjectsForExamBranch } = require('../config/syllabusCatalog');
const db = require('./dbAdapter');

const PRESET_COUNTS = [25, 35, 50, 70, 100, 125, 150, 250];

function randInt(min, max) {
  return crypto.randomInt(min, max + 1);
}

function pickRandom(arr) {
  return arr[crypto.randomInt(0, arr.length)];
}

/**
 * Shuffle options while tracking the correct answer letter ('A' | 'B' | 'C' | 'D').
 */
function buildShuffledMcq({
  difficulty,
  questionType = 'MCQ',
  patternTag,
  question,
  correctOption,
  distractors,
  solution,
}) {
  const uniqueDistractors = [];
  const seen = new Set([String(correctOption).trim()]);
  for (const d of distractors) {
    const clean = String(d).trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      uniqueDistractors.push(clean);
    }
  }
  while (uniqueDistractors.length < 3) {
    uniqueDistractors.push(`None of the other choices (${uniqueDistractors.length + 1})`);
  }

  const tagged = [
    { text: String(correctOption).trim(), isCorrect: true },
    ...uniqueDistractors.slice(0, 3).map((t) => ({ text: t, isCorrect: false })),
  ];

  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }

  const letters = ['A', 'B', 'C', 'D'];
  const correctIdx = tagged.findIndex((o) => o.isCorrect);

  return {
    difficulty,
    questionType,
    patternTag,
    question,
    options: tagged.map((o) => o.text),
    correctAnswer: letters[correctIdx] || 'A',
    solution,
  };
}

function tokenizeFocus(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['and', 'the', 'for', 'with', 'all', 'chapters', 'general'].includes(w));
}

/**
 * Analyze recurring patterns across stored PYQs for an exam / branch / subject / chapter / topic.
 */
async function analyzePyqPatterns({
  exam = 'JEE_MAIN',
  branch = 'General',
  subject = '',
  chapter = '',
  topic = '',
}) {
  const allExamPyqs = await db.queryPyqs({ exam, limit: 200 });
  const branchLower = String(branch || '').toLowerCase();
  const focusTokens = tokenizeFocus(`${subject} ${chapter} ${topic}`);

  let scoped = allExamPyqs.filter((p) => {
    const bMatch =
      !branch ||
      branch === 'ALL' ||
      branch === 'General' ||
      (p.branch || '').toLowerCase().includes(branchLower) ||
      (p.subject || '').toLowerCase().includes(branchLower);
    if (!bMatch) return false;
    if (focusTokens.length === 0) return true;
    const hay = `${p.subject || ''} ${p.topic || ''} ${p.question || ''}`.toLowerCase();
    return focusTokens.some((tok) => hay.includes(tok));
  });

  // Never fall back to unrelated chapters (e.g., Recurrence Relations when user asked for Flip Flops)!
  if (scoped.length === 0 && focusTokens.length === 0) {
    scoped = allExamPyqs.filter(
      (p) =>
        !branch ||
        branch === 'ALL' ||
        branch === 'General' ||
        (p.branch || '').toLowerCase().includes(branchLower)
    );
    if (scoped.length === 0) {
      scoped = allExamPyqs;
    }
  }

  const typeCounts = {};
  const difficultyDistribution = { Easy: 0, Medium: 0, Hard: 0 };
  const conceptSet = new Set();
  const years = [];

  if (topic) conceptSet.add(topic);
  if (chapter && chapter !== 'All Chapters') conceptSet.add(chapter);
  if (subject && subject !== 'ALL' && subject !== 'General') conceptSet.add(subject);

  for (const q of scoped) {
    const qType = q.questionType || 'MCQ';
    typeCounts[qType] = (typeCounts[qType] || 0) + 1;
    const diff = q.difficulty || 'Medium';
    difficultyDistribution[diff] = (difficultyDistribution[diff] || 0) + 1;
    if (q.topic) conceptSet.add(q.topic);
    if (q.year) years.push(q.year);
  }

  const detectedTypes = Object.entries(typeCounts).map(([type, count]) => ({ type, count }));
  const recurringConcepts = Array.from(conceptSet).slice(0, 10);
  const minYear = years.length ? Math.min(...years) : 2022;
  const maxYear = years.length ? Math.max(...years) : 2024;
  const examName = EXAM_MAP[exam]?.name || exam;
  const focusLabel = [subject, chapter !== 'All Chapters' ? chapter : '', topic]
    .filter((x) => x && x !== 'ALL' && x !== 'General')
    .join(' • ');

  const summary =
    scoped.length > 0
      ? `Analyzed ${scoped.length} ${examName} PYQs (${minYear}–${maxYear}) scoped to ${focusLabel || branch || 'General'
      }. Dominant format: ${detectedTypes[0]?.type || 'MCQ'}.`
      : `Scoped to ${examName} syllabus pattern for ${focusLabel || branch || 'General'}.`;

  return {
    detectedTypes: detectedTypes.length ? detectedTypes : [{ type: 'MCQ', count: 1 }],
    difficultyDistribution,
    recurringConcepts: recurringConcepts.length ? recurringConcepts : [focusLabel || branch || exam],
    sourcePyqCount: scoped.length,
    samplePyqs: scoped.slice(0, 8),
    summary,
  };
}

/**
 * Tagged pattern generators. Each entry declares `keywords` & `domains`
 * so selecting a specific Subject/Chapter/Topic strictly runs ONLY matching generators!
 */
function buildGeneratorRegistry({ exam, branch, subject, chapter, topic }) {
  const focusDisplay = topic || (chapter && chapter !== 'All Chapters' ? chapter : '') || subject || branch;
  const headerTag = `[${exam}${branch && branch !== 'ALL' ? ` ${branch}` : ''}${subject && subject !== 'ALL' && subject !== branch ? ` • ${subject}` : ''
    } • ${focusDisplay}]`;

  return [
    // -------- PHYSICS --------
    {
      domains: ['physics'],
      keywords: ['electrostatic', 'capacit', 'dielectric', 'gauss', 'electric', 'potential'],
      fn: () => {
        const C = randInt(2, 20);
        const K = randInt(2, 10);
        const V = randInt(10, 90);
        const connected = randInt(0, 1) === 1;
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Capacitor & Dielectric Energy Pattern',
          question: `${headerTag} A $${C}\\,\\mu\\text{F}$ parallel-plate capacitor is charged to $${V}\\text{ V}$. ${connected ? 'Keeping the battery connected' : 'After disconnecting the battery'
            }, a dielectric slab ($K = ${K}$) fills the plate gap completely. Find the ratio $U_{\\text{final}} : U_{\\text{initial}}$ of stored electrostatic energy.`,
          correctOption: connected ? `$${K} : 1$` : `$1 : ${K}$`,
          distractors: [connected ? `$1 : ${K}$` : `$${K} : 1$`, `$${K * K} : 1$`, `$1 : 1$`],
          solution: connected
            ? `With battery connected, $V = ${V}\\text{ V}$ is constant and $C' = KC = ${K}C$, so $U_f/U_i = C'/C = ${K}:1$.`
            : `With battery disconnected, charge $Q$ stays constant and $C' = KC = ${K}C$, so $U_f/U_i = C/C' = 1:${K}$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['electrostatic', 'gauss', 'flux', 'charge', 'electric'],
      fn: () => {
        const qMicro = randInt(2, 30);
        const side = randInt(2, 12);
        const singleFace = randInt(0, 1) === 1;
        const coeff = singleFace ? Number((qMicro / 6).toFixed(2)) : qMicro;
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: "Gauss's Law Electric Flux Pattern",
          question: `${headerTag} A point charge $q = +${qMicro}\\,\\mu\\text{C}$ lies at the center of a cube of side $${side}\\text{ cm}$. What is the electric flux through ${singleFace ? 'one face' : 'all 6 faces'
            } of the cube?`,
          correctOption: `$\\frac{${coeff}\\times 10^{-6}}{\\varepsilon_0}\\text{ N}\\cdot\\text{m}^2/\\text{C}$`,
          distractors: [
            `$\\frac{${(qMicro * 2).toFixed(1)}\\times 10^{-6}}{\\varepsilon_0}\\text{ N}\\cdot\\text{m}^2/\\text{C}$`,
            `$\\frac{${Number((qMicro / 3).toFixed(2))}\\times 10^{-6}}{\\varepsilon_0}\\text{ N}\\cdot\\text{m}^2/\\text{C}$`,
            `$\\frac{${Number((qMicro / 12).toFixed(2))}\\times 10^{-6}}{\\varepsilon_0}\\text{ N}\\cdot\\text{m}^2/\\text{C}$`,
          ],
          solution: `By Gauss's law, total closed-cube flux $= q/\\varepsilon_0$. ${singleFace ? 'By symmetry, one face receives $1/6$ of total flux.' : 'All 6 faces enclose the full charge $q$.'
            }`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['electrostatic', 'coulomb', 'field', 'dipole', 'force', 'potential'],
      fn: () => {
        const q1 = randInt(2, 9);
        const q2 = randInt(2, 9);
        const r = randInt(2, 6);
        const force = ((9 * q1 * q2) / (r * r)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: "Coulomb's Law Scaling Pattern",
          question: `${headerTag} Two point charges $q_1 = ${q1}\\,\\mu\\text{C}$ and $q_2 = ${q2}\\,\\mu\\text{C}$ are separated by $r = ${r}\\text{ m}$ in vacuum ($k = 9\\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$). What is the magnitude of the electrostatic force between them?`,
          correctOption: `$${force}\\times 10^{-3}\\text{ N}$`,
          distractors: [
            `$${((9 * q1 * q2) / r).toFixed(2)}\\times 10^{-3}\\text{ N}$`,
            `$${((9 * q1) / (r * r)).toFixed(2)}\\times 10^{-3}\\text{ N}$`,
            `$${(Number(force) * 2).toFixed(2)}\\times 10^{-3}\\text{ N}$`,
          ],
          solution: `$F = \\frac{k q_1 q_2}{r^2} = \\frac{9\\times 10^9 \\times ${q1}\\times 10^{-6} \\times ${q2}\\times 10^{-6}}{${r}^2} = ${force}\\times 10^{-3}\\text{ N}$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['rotation', 'rigid', 'inertia', 'rolling', 'torque', 'angular'],
      fn: () => {
        const shape = pickRandom([
          { name: 'solid sphere', k: '2/5', num: 2, den: 7 },
          { name: 'hollow spherical shell', k: '2/3', num: 2, den: 5 },
          { name: 'solid cylinder', k: '1/2', num: 1, den: 3 },
          { name: 'thin circular ring', k: '1', num: 1, den: 2 },
        ]);
        const v = randInt(4, 24);
        return buildShuffledMcq({
          difficulty: 'Hard',
          patternTag: 'Pure Rolling Rotational KE Pattern',
          question: `${headerTag} A uniform ${shape.name} rolls without slipping at speed $v = ${v}\\text{ m/s}$. What fraction of its total kinetic energy is rotational?`,
          correctOption: `$\\frac{${shape.num}}{${shape.den}}$`,
          distractors: [`$\\frac{${shape.den - shape.num}}{${shape.den}}$`, `$\\frac{1}{4}$`, `$\\frac{3}{8}$`],
          solution: `Since $I = ${shape.k}MR^2$ and $\\omega = v/R$, $\\frac{K_{\\text{rot}}}{K_{\\text{total}}} = \\frac{I/(MR^2)}{1 + I/(MR^2)} = \\frac{${shape.num}}{${shape.den}}$.`,
        });
      },
    },
    {
      domains: ['physics', 'ee', 'ec'],
      keywords: ['current', 'circuit', 'resistor', 'ohm', 'thevenin', 'kcl', 'kvl', 'network'],
      fn: () => {
        const r1 = randInt(2, 20);
        const r2 = randInt(3, 25);
        const rEq = ((r1 * r2) / (r1 + r2)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Parallel Circuit Resistance Pattern',
          question: `${headerTag} Two resistors $R_1 = ${r1}\\,\\Omega$ and $R_2 = ${r2}\\,\\Omega$ are connected in parallel. Find their equivalent resistance.`,
          correctOption: `$${rEq}\\,\\Omega$`,
          distractors: [`$${r1 + r2}\\,\\Omega$`, `$${((r1 + r2) / 2).toFixed(2)}\\,\\Omega$`, `$${Math.abs(r1 - r2) + 1}\\,\\Omega$`],
          solution: `$R_{\\text{eq}} = \\frac{R_1 R_2}{R_1 + R_2} = \\frac{${r1}\\times ${r2}}{${r1} + ${r2}} = ${rEq}\\,\\Omega$.`,
        });
      },
    },
    {
      domains: ['physics', 'me'],
      keywords: ['thermo', 'carnot', 'heat', 'entropy', 'ktg', 'thermal'],
      fn: () => {
        const th = randInt(320, 700);
        const tc = randInt(160, th - 60);
        const eff = (((th - tc) / th) * 100).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Carnot Engine Efficiency Pattern',
          question: `${headerTag} A Carnot heat engine operates between $T_H = ${th}\\text{ K}$ and $T_C = ${tc}\\text{ K}$. Find its thermal efficiency.`,
          correctOption: `$${eff}\\%$`,
          distractors: [`$${((tc / th) * 100).toFixed(1)}\\%$`, `$${Math.min(99, Number(eff) + 12.1).toFixed(1)}\\%$`, `$${Math.max(5, Number(eff) - 10.3).toFixed(1)}\\%$`],
          solution: `$\\eta = 1 - \\frac{T_C}{T_H} = 1 - \\frac{${tc}}{${th}} = ${eff}\\%$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['optic', 'lens', 'mirror', 'refraction', 'wave optics', 'slit', 'ray'],
      fn: () => {
        const f = randInt(10, 35);
        const u = randInt(f + 8, f + 45);
        const v = ((f * u) / (u - f)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Thin Convex Lens Image Pattern',
          question: `${headerTag} An object sits at $u = -${u}\\text{ cm}$ before a convex lens of focal length $f = +${f}\\text{ cm}$. Where does the image form?`,
          correctOption: `$+${v}\\text{ cm}$`,
          distractors: [`$-${v}\\text{ cm}$`, `$+${((f * u) / (u + f)).toFixed(2)}\\text{ cm}$`, `$+${(u - f).toFixed(2)}\\text{ cm}$`],
          solution: `$\\frac{1}{v} = \\frac{1}{f} + \\frac{1}{u} = \\frac{1}{${f}} - \\frac{1}{${u}} \\implies v = +${v}\\text{ cm}$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['optic', 'wave optics', 'slit', 'interference', 'fringe', 'ydse'],
      fn: () => {
        const lam = randInt(450, 680);
        const D = randInt(1, 3);
        const dMm = pickRandom([0.5, 1.0, 1.5, 2.0]);
        const betaMm = ((lam * 1e-6 * D * 1000) / dMm).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Young Double-Slit Fringe Width Pattern',
          question: `${headerTag} In Young's double-slit experiment with $\\lambda = ${lam}\\text{ nm}$, slit separation $d = ${dMm}\\text{ mm}$, and screen distance $D = ${D}\\text{ m}$, what is the fringe width $\\beta$?`,
          correctOption: `$${betaMm}\\text{ mm}$`,
          distractors: [
            `$${(Number(betaMm) * 2).toFixed(2)}\\text{ mm}$`,
            `$${(Number(betaMm) / 2).toFixed(2)}\\text{ mm}$`,
            `$${(Number(betaMm) + 0.35).toFixed(2)}\\text{ mm}$`,
          ],
          solution: `$\\beta = \\frac{\\lambda D}{d} = \\frac{${lam}\\times 10^{-9} \\times ${D}}{${dMm}\\times 10^{-3}} = ${betaMm}\\text{ mm}$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['kinematic', 'projectile', 'motion', 'velocity', 'straight line', 'plane'],
      fn: () => {
        const u0 = randInt(15, 65);
        const angle = pickRandom([30, 45, 60]);
        const sin2Theta = angle === 45 ? 1 : 0.866;
        const range = ((u0 * u0 * sin2Theta) / 10).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Projectile Horizontal Range Pattern',
          question: `${headerTag} A projectile is fired at speed $u = ${u0}\\text{ m/s}$ and angle $\\theta = ${angle}^\\circ$ ($g = 10\\text{ m/s}^2$). Find its horizontal range.`,
          correctOption: `$${range}\\text{ m}$`,
          distractors: [
            `$${(Number(range) / 2).toFixed(1)}\\text{ m}$`,
            `$${(Number(range) * 1.5).toFixed(1)}\\text{ m}$`,
            `$${((u0 * u0) / 20).toFixed(1)}\\text{ m}$`,
          ],
          solution: `$R = \\frac{u^2 \\sin(2\\theta)}{g} = \\frac{${u0}^2 \\sin(${2 * angle}^\\circ)}{10} \\approx ${range}\\text{ m}$.`,
        });
      },
    },
    {
      domains: ['physics'],
      keywords: ['atom', 'nuclei', 'bohr', 'modern', 'dual nature', 'photoelectric'],
      fn: () => {
        const nShell = randInt(1, 5);
        const z = randInt(1, 3);
        const energy = (-(13.6 * z * z) / (nShell * nShell)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Bohr Orbit Energy Pattern',
          question: `${headerTag} For a hydrogen-like ion ($Z = ${z}$), what is the electron energy in the $n = ${nShell}$ level?`,
          correctOption: `$${energy}\\text{ eV}$`,
          distractors: [
            `$${(-13.6 * z).toFixed(2)}\\text{ eV}$`,
            `$${(-(13.6 * z) / nShell).toFixed(2)}\\text{ eV}$`,
            `$+${Math.abs(Number(energy)).toFixed(2)}\\text{ eV}$`,
          ],
          solution: `$E_n = -13.6\\frac{Z^2}{n^2} = -13.6 \\times \\frac{${z}^2}{${nShell}^2} = ${energy}\\text{ eV}$.`,
        });
      },
    },

    // -------- CHEMISTRY --------
    {
      domains: ['chemistry'],
      keywords: ['electrochem', 'redox', 'faraday', 'nernst', 'cell'],
      fn: () => {
        const moles = randInt(1, 9);
        const species = pickRandom([
          { rxn: '\\mathrm{MnO_4^-} \\to \\mathrm{Mn^{2+}}', n: 5 },
          { rxn: '\\mathrm{Cr_2O_7^{2-}} \\to 2\\mathrm{Cr^{3+}}', n: 6 },
          { rxn: '\\mathrm{MnO_4^-} \\to \\mathrm{MnO_2}', n: 3 },
        ]);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Faraday Reduction Charge Pattern',
          question: `${headerTag} How many Faradays of electricity reduce $${moles}\\text{ mol}$ in $${species.rxn}$?`,
          correctOption: `$${moles * species.n}\\text{ F}$`,
          distractors: [`$${moles * (species.n + 1)}\\text{ F}$`, `$${Math.max(1, moles * species.n - 2)}\\text{ F}$`, `$${moles}\\text{ F}$`],
          solution: `Balanced half-reaction exchanges $n = ${species.n}$ electrons per mole $\\implies ${moles}\\times ${species.n} = ${moles * species.n}\\text{ F}$.`,
        });
      },
    },
    {
      domains: ['chemistry'],
      keywords: ['kinetic', 'half-life', 'rate', 'order'],
      fn: () => {
        const tHalf = randInt(5, 50);
        const kMin = (0.693 / tHalf).toFixed(4);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'First-Order Rate Constant Pattern',
          question: `${headerTag} A first-order reaction has $t_{1/2} = ${tHalf}\\text{ min}$. Find its rate constant $k$.`,
          correctOption: `$${kMin}\\text{ min}^{-1}$`,
          distractors: [`$${(1 / tHalf).toFixed(4)}\\text{ min}^{-1}$`, `$${(0.693 * tHalf).toFixed(3)}\\text{ min}^{-1}$`, `$${(2.303 / tHalf).toFixed(4)}\\text{ min}^{-1}$`],
          solution: `$k = \\frac{0.693}{t_{1/2}} = \\frac{0.693}{${tHalf}} = ${kMin}\\text{ min}^{-1}$.`,
        });
      },
    },
    {
      domains: ['chemistry'],
      keywords: ['bond', 'vsepr', 'hybrid', 'molecular', 'coordination'],
      fn: () => {
        const mol = pickRandom([
          { formula: '\\mathrm{XeF_4}', geom: 'Square planar', hyb: 'sp^3d^2', lp: 2 },
          { formula: '\\mathrm{SF_4}', geom: 'See-saw', hyb: 'sp^3d', lp: 1 },
          { formula: '\\mathrm{ClF_3}', geom: 'T-shaped', hyb: 'sp^3d', lp: 2 },
          { formula: '\\mathrm{BrF_5}', geom: 'Square pyramidal', hyb: 'sp^3d^2', lp: 1 },
        ]);
        const all = ['Square planar', 'See-saw', 'T-shaped', 'Square pyramidal', 'Tetrahedral', 'Octahedral'];
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'VSEPR Molecular Geometry Pattern',
          question: `${headerTag} Identify the VSEPR molecular geometry of $${mol.formula}$ ($${mol.hyb}$, ${mol.lp} lone pair(s)).`,
          correctOption: mol.geom,
          distractors: all.filter((g) => g !== mol.geom),
          solution: `$${mol.formula}$ adopts **${mol.geom}** geometry due to ${mol.lp} lone pair(s) on $${mol.hyb}$ orbitals.`,
        });
      },
    },
    {
      domains: ['chemistry'],
      keywords: ['thermo', 'thermochem', 'gibbs', 'enthalpy', 'entropy'],
      fn: () => {
        const dH = randInt(20, 95);
        const dS = randInt(40, 220);
        const T = randInt(250, 600);
        const dG = (dH - (T * dS) / 1000).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Gibbs Free Energy Pattern',
          question: `${headerTag} At $T = ${T}\\text{ K}$, $\\Delta H = +${dH}\\text{ kJ/mol}$ and $\\Delta S = +${dS}\\text{ J/(K}\\cdot\\text{mol)}$. Compute $\\Delta G$.`,
          correctOption: `$${dG}\\text{ kJ/mol}$`,
          distractors: [`$${(dH + (T * dS) / 1000).toFixed(2)}\\text{ kJ/mol}$`, `$${(dH - T * dS).toFixed(1)}\\text{ kJ/mol}$`, `$${(dH - dS / 100).toFixed(2)}\\text{ kJ/mol}$`],
          solution: `$\\Delta G = \\Delta H - T\\Delta S = ${dH} - ${T}\\times\\frac{${dS}}{1000} = ${dG}\\text{ kJ/mol}$.`,
        });
      },
    },
    {
      domains: ['chemistry'],
      keywords: ['equilibri', 'ph', 'ionic', 'acid', 'solution'],
      fn: () => {
        const exp = randInt(1, 5);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Strong Acid pH Calculation Pattern',
          question: `${headerTag} What is the pH of a $10^{-${exp}}\\text{ M}$ aqueous $\\mathrm{HCl}$ solution at $298\\text{ K}$?`,
          correctOption: `$${exp}$`,
          distractors: [`$${14 - exp}$`, `$${exp + 2}$`, `$${Math.max(0.5, exp - 1)}$`],
          solution: `$[\\mathrm{H^+}] = 10^{-${exp}}\\text{ M} \\implies \\text{pH} = ${exp}$.`,
        });
      },
    },

    // -------- MATHEMATICS --------
    {
      domains: ['mathematics', 'cs', 'da', 'me', 'ce', 'ee', 'ec', 'ch'],
      keywords: ['integr', 'calcul', 'definite', 'limit', 'derivative'],
      fn: () => {
        const nPow = randInt(2, 14);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: "King's Property Definite Integral Pattern",
          question: `${headerTag} Evaluate $I = \\int_0^{\\pi/2} \\frac{\\sin^{${nPow}} x}{\\sin^{${nPow}} x + \\cos^{${nPow}} x}\\,dx$.`,
          correctOption: '$\\frac{\\pi}{4}$',
          distractors: ['$\\frac{\\pi}{2}$', '$\\frac{\\pi}{3}$', '$0$'],
          solution: `Applying $\\int_0^{\\pi/2} f(x)\\,dx = \\int_0^{\\pi/2} f(\\frac{\\pi}{2}-x)\\,dx$ gives $2I = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}$.`,
        });
      },
    },
    {
      domains: ['mathematics', 'da', 'cs', 'me', 'ce', 'ee', 'ec', 'ch'],
      keywords: ['matric', 'determin', 'linear algebra', 'eigen', 'rank'],
      fn: () => {
        const a = randInt(2, 10);
        const d = randInt(1, 9);
        const b = randInt(-6, 6);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Matrix Trace & Determinant Pattern',
          question: `${headerTag} For $A = \\begin{pmatrix} ${a} & ${b} \\\\ 0 & ${d} \\end{pmatrix}$, find $(\\text{tr}(A), \\det(A))$.`,
          correctOption: `$(${a + d}, ${a * d})$`,
          distractors: [`$(${a * d}, ${a + d})$`, `$(${a - d}, ${a * d + b})$`, `$(${a + d}, ${a * d - b})$`],
          solution: `Diagonal entries give eigenvalues $${a}, ${d}$; $\\text{tr}(A) = ${a + d}$, $\\det(A) = ${a * d}$.`,
        });
      },
    },
    {
      domains: ['mathematics', 'qa', 'qadi', 'cs', 'da'],
      keywords: ['permut', 'combin', 'probabil', 'counting'],
      fn: () => {
        const n = randInt(6, 12);
        const r = randInt(2, 4);
        let ans = 1;
        for (let i = 0; i < r; i += 1) ans = (ans * (n - i)) / (i + 1);
        ans = Math.round(ans);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Combinatorics Selection Pattern',
          question: `${headerTag} How many committees of $${r}$ people can be chosen from $${n}$ candidates?`,
          correctOption: `$${ans}$`,
          distractors: [`$${ans * r}$`, `$${ans + n}$`, `$${Math.max(1, ans - r)}$`],
          solution: `$\\binom{${n}}{${r}} = ${ans}$.`,
        });
      },
    },
    {
      domains: ['mathematics'],
      keywords: ['complex', 'quadratic', 'argand'],
      fn: () => {
        const a = randInt(3, 14);
        const b = randInt(4, 15);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Complex Modulus Pattern',
          question: `${headerTag} If $z = ${a} + ${b}i$, compute $|z|^2$.`,
          correctOption: `$${a * a + b * b}$`,
          distractors: [`$${a * a - b * b}$`, `$${a + b}$`, `$${2 * a * b}$`],
          solution: `$|z|^2 = ${a}^2 + ${b}^2 = ${a * a + b * b}$.`,
        });
      },
    },

    // -------- BIOLOGY (NEET) --------
    {
      domains: ['biology'],
      keywords: ['inherit', 'dna', 'molecular', 'genetic', 'chargaff'],
      fn: () => {
        const A = randInt(16, 38);
        const G = 50 - A;
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: "Chargaff's DNA Base Pairing Pattern",
          question: `${headerTag} In dsDNA, Adenine is $${A}\\%$ of all bases. What percentage is Guanine?`,
          correctOption: `$${G}\\%$`,
          distractors: [`$${A}\\%$`, `$${2 * G}\\%$`, `$${100 - A}\\%$`],
          solution: `$A=T=${A}\\% \\implies G=C=50-${A}=${G}\\%$.`,
        });
      },
    },
    {
      domains: ['biology'],
      keywords: ['evolution', 'hardy', 'inherit', 'variation'],
      fn: () => {
        const qVal = pickRandom([0.1, 0.2, 0.3, 0.4, 0.6]);
        const pVal = Number((1 - qVal).toFixed(2));
        const het = Number((2 * pVal * qVal).toFixed(2));
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Hardy-Weinberg Heterozygote Pattern',
          question: `${headerTag} If recessive allele frequency $q = ${qVal}$, what is the Hardy-Weinberg heterozygote frequency $2pq$?`,
          correctOption: `$${het}$`,
          distractors: [`$${Number((pVal * pVal).toFixed(2))}$`, `$${Number((qVal * qVal).toFixed(2))}$`, `$${pVal}$`],
          solution: `$p = 1 - ${qVal} = ${pVal} \\implies 2pq = ${het}$.`,
        });
      },
    },
    {
      domains: ['biology'],
      keywords: ['respir', 'photosynth', 'glycoly', 'atp', 'plant'],
      fn: () => {
        const gluc = randInt(2, 8);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Glycolysis Net ATP Pattern',
          question: `${headerTag} How many net ATP molecules come from substrate-level phosphorylation in glycolysis of $${gluc}$ glucose molecule(s)?`,
          correctOption: `$${gluc * 2}\\text{ ATP}$`,
          distractors: [`$${gluc * 4}\\text{ ATP}$`, `$${gluc * 38}\\text{ ATP}$`, `$${gluc}\\text{ ATP}$`],
          solution: `Net gain is $2\\text{ ATP}$ per glucose $\\implies ${gluc * 2}\\text{ ATP}$.`,
        });
      },
    },

    // -------- GATE CS & EC/EE DIGITAL LOGIC (FLIP-FLOPS, COUNTERS, BOOLEAN) --------
    {
      domains: ['cs', 'ec', 'ee', 'digital'],
      keywords: ['flip', 'flop', 'flip-flop', 'latch', 'sequential', 'counter', 'register', 'characteristic', 'excitation'],
      fn: () => {
        const ff = pickRandom([
          {
            name: 'JK flip-flop',
            eq: '$Q_{n+1} = J\\overline{Q_n} + \\overline{K}Q_n$',
            wrongs: ['$Q_{n+1} = JQ_n + K\\overline{Q_n}$', '$Q_{n+1} = J \\oplus K$', '$Q_{n+1} = \\overline{J}Q_n + K\\overline{Q_n}$'],
          },
          {
            name: 'SR flip-flop (with $SR=0$)',
            eq: '$Q_{n+1} = S + \\overline{R}Q_n$',
            wrongs: ['$Q_{n+1} = S\\overline{Q_n} + RQ_n$', '$Q_{n+1} = S \\oplus R$', '$Q_{n+1} = R + \\overline{S}Q_n$'],
          },
          {
            name: 'T (Toggle) flip-flop',
            eq: '$Q_{n+1} = T \\oplus Q_n$',
            wrongs: ['$Q_{n+1} = T \\cdot Q_n$', '$Q_{n+1} = \\overline{T} \\cdot Q_n$', '$Q_{n+1} = T + Q_n$'],
          },
          {
            name: 'D (Delay) flip-flop',
            eq: '$Q_{n+1} = D$',
            wrongs: ['$Q_{n+1} = \\overline{D}$', '$Q_{n+1} = D \\oplus Q_n$', '$Q_{n+1} = D + Q_n$'],
          },
        ]);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Flip-Flop Characteristic Equation Pattern',
          question: `${headerTag} What is the characteristic equation for a **${ff.name}** giving next state $Q_{n+1}$ in terms of current state $Q_n$?`,
          correctOption: ff.eq,
          distractors: ff.wrongs,
          solution: `From the truth/characteristic table of the ${ff.name}, the simplified Boolean equation is ${ff.eq}.`,
        });
      },
    },
    {
      domains: ['cs', 'ec', 'ee', 'digital'],
      keywords: ['flip', 'flop', 'jk', 'sr', 't flip', 'd flip', 'next state', 'sequential', 'latch'],
      fn: () => {
        const j = randInt(0, 1);
        const k = randInt(0, 1);
        const qn = randInt(0, 1);
        const qNext = j === 0 && k === 0 ? qn : j === 0 && k === 1 ? 0 : j === 1 && k === 0 ? 1 : 1 - qn;
        const desc = j === 0 && k === 0 ? 'Hold' : j === 0 && k === 1 ? 'Reset' : j === 1 && k === 0 ? 'Set' : 'Toggle';
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'JK Flip-Flop Next-State Transition Pattern',
          question: `${headerTag} An edge-triggered **JK flip-flop** is initially in state $Q_n = ${qn}$. If inputs $J = ${j}$ and $K = ${k}$ are applied at the active clock edge, what is the next state $Q_{n+1}$?`,
          correctOption: `$Q_{n+1} = ${qNext}$ (${desc})`,
          distractors: [
            `$Q_{n+1} = ${1 - qNext}$ (${desc === 'Toggle' ? 'Hold' : 'Toggle'})`,
            'Invalid / Indeterminate state',
            'High-Impedance (Z)',
          ],
          solution: `For $J=${j}, K=${k}$ with $Q_n=${qn}$, $Q_{n+1} = J\\overline{Q_n} + \\overline{K}Q_n = ${qNext}$ (${desc}).`,
        });
      },
    },
    {
      domains: ['cs', 'ec', 'ee', 'digital'],
      keywords: ['flip', 'flop', 'counter', 'ripple', 'synchronous', 'mod', 'frequency', 'division', 'sequential'],
      fn: () => {
        const modN = pickRandom([6, 10, 12, 16, 20, 32, 60, 100]);
        const ffCount = Math.ceil(Math.log2(modN));
        const unused = Math.pow(2, ffCount) - modN;
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'MOD-N Counter Minimum Flip-Flops Pattern',
          question: `${headerTag} What is the minimum number of flip-flops required to design a **MOD-${modN}** counter, and how many unused states remain?`,
          correctOption: `$${ffCount}$ flip-flops, $${unused}$ unused states`,
          distractors: [
            `$${ffCount - 1}$ flip-flops, $0$ unused states`,
            `$${ffCount + 1}$ flip-flops, $${Math.pow(2, ffCount + 1) - modN}$ unused states`,
            `$${ffCount}$ flip-flops, $${unused + 2}$ unused states`,
          ],
          solution: `Minimum flip-flops $n = \\lceil \\log_2(${modN}) \\rceil = ${ffCount}$ ($2^{${ffCount}} = ${Math.pow(2, ffCount)}$ states, leaving $${Math.pow(2, ffCount)} - ${modN} = ${unused}$ unused states).`,
        });
      },
    },
    {
      domains: ['cs', 'ec', 'ee', 'digital'],
      keywords: ['flip', 'flop', 'counter', 'ripple', 'propagation', 'delay', 'clock', 'frequency', 'sequential'],
      fn: () => {
        const n = randInt(3, 6);
        const tpd = pickRandom([10, 15, 20, 25]);
        const rippleMaxMhz = (1000 / (n * tpd)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Ripple Counter Max Clock Frequency Pattern',
          question: `${headerTag} A **${n}-bit asynchronous (ripple) counter** is built using flip-flops each having propagation delay $t_{pd} = ${tpd}\\text{ ns}$. What is the maximum safe clock frequency?`,
          correctOption: `$${rippleMaxMhz}\\text{ MHz}$`,
          distractors: [
            `$${(1000 / tpd).toFixed(2)}\\text{ MHz}$`,
            `$${(1000 / (2 * tpd)).toFixed(2)}\\text{ MHz}$`,
            `$${(Number(rippleMaxMhz) * 2).toFixed(2)}\\text{ MHz}$`,
          ],
          solution: `Worst-case ripple delay across ${n} flip-flops $= ${n} \\times ${tpd} = ${n * tpd}\\text{ ns}$, so $f_{\\max} = \\frac{1}{${n * tpd}\\text{ ns}} = ${rippleMaxMhz}\\text{ MHz}$.`,
        });
      },
    },
    {
      domains: ['cs', 'ec', 'ee', 'digital'],
      keywords: ['flip', 'flop', 'excitation', 'sr', 'jk', 'transition', 'sequential'],
      fn: () => {
        const pair = pickRandom([
          { qn: 0, qnext: 0, jk: 'J=0, K=X', sr: 'S=0, R=X' },
          { qn: 0, qnext: 1, jk: 'J=1, K=X', sr: 'S=1, R=0' },
          { qn: 1, qnext: 0, jk: 'J=X, K=1', sr: 'S=0, R=1' },
          { qn: 1, qnext: 1, jk: 'J=X, K=0', sr: 'S=X, R=0' },
        ]);
        const allJk = ['J=0, K=X', 'J=1, K=X', 'J=X, K=1', 'J=X, K=0'];
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'JK Flip-Flop Excitation Table Pattern',
          question: `${headerTag} In counter design using a **JK flip-flop**, what excitation inputs $(J, K)$ are required to achieve the state transition $Q_n = ${pair.qn} \\to Q_{n+1} = ${pair.qnext}$?`,
          correctOption: pair.jk,
          distractors: allJk.filter((x) => x !== pair.jk),
          solution: `By JK excitation table, transitioning $${pair.qn} \\to ${pair.qnext}$ requires **${pair.jk}** ($X$ denotes don't-care).`,
        });
      },
    },

    // -------- GATE CS ALGORITHMS / NETWORKS / OS --------
    {
      domains: ['cs', 'algorithms'],
      keywords: ['algorithm', 'master', 'recurrence', 'asymptotic', 'sorting', 'complexity'],
      fn: () => {
        const a = randInt(2, 9);
        const b = randInt(2, 5);
        const k = randInt(1, 6);
        const logVal = Math.log(a) / Math.log(b);
        const ans =
          Math.abs(logVal - k) < 1e-6
            ? `$\\Theta(n^{${k}} \\log n)$`
            : logVal > k
              ? `$\\Theta(n^{\\log_{${b}} ${a}})$`
              : `$\\Theta(n^{${k}})$`;
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Master Theorem Recurrence Pattern',
          question: `${headerTag} Find the tight bound for $T(n) = ${a}T(n/${b}) + n^{${k}}$ ($T(1) = 1$).`,
          correctOption: ans,
          distractors: [`$\\Theta(n^{${k + 1}} \\log n)$`, `$\\Theta(2^n)$`, `$\\Theta(n \\log \\log n)$`],
          solution: `Compare $n^{\\log_{${b}} ${a}}$ ($\\approx ${logVal.toFixed(2)}$) with $n^{${k}}$ via Master Theorem.`,
        });
      },
    },
    {
      domains: ['cs', 'algorithms', 'discrete'],
      keywords: ['graph', 'tree', 'spanning', 'bfs', 'dfs', 'shortest', 'discrete'],
      fn: () => {
        const n = randInt(6, 28);
        const extra = randInt(2, 14);
        const m = n - 1 + extra;
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Spanning Tree Edge Removal Pattern',
          question: `${headerTag} A simple connected graph has $V = ${n}$ vertices and $E = ${m}$ edges. How many edges must be removed to obtain a spanning tree?`,
          correctOption: `$${extra}$`,
          distractors: [`$${n - 1}$`, `$${m}$`, `$${extra + 2}$`],
          solution: `A spanning tree has $V-1=${n - 1}$ edges, so remove $E-(V-1)=${extra}$ edges.`,
        });
      },
    },
    {
      domains: ['cs', 'networks'],
      keywords: ['network', 'cidr', 'subnet', 'ipv4', 'ip', 'routing', 'tcp'],
      fn: () => {
        const prefix = randInt(21, 28);
        const usable = Math.pow(2, 32 - prefix) - 2;
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'CIDR Usable Host Addressing Pattern',
          question: `${headerTag} How many usable host IPv4 addresses exist in a \`/${prefix}\` subnet?`,
          correctOption: `$${usable}$`,
          distractors: [`$${usable + 2}$`, `$${usable + 1}$`, `$${Math.pow(2, 31 - prefix) - 2}$`],
          solution: `With $32 - ${prefix} = ${32 - prefix}$ host bits, usable hosts $= 2^{${32 - prefix}} - 2 = ${usable}$.`,
        });
      },
    },
    {
      domains: ['cs', 'operating'],
      keywords: ['operating', 'os', 'paging', 'tlb', 'memory', 'scheduling', 'deadlock'],
      fn: () => {
        const hitRatio = pickRandom([0.8, 0.85, 0.9, 0.95]);
        const tlb = randInt(10, 30);
        const mem = randInt(100, 200);
        const emat = (hitRatio * (tlb + mem) + (1 - hitRatio) * (tlb + 2 * mem)).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'TLB Effective Memory Access Time Pattern',
          question: `${headerTag} With TLB hit ratio $${(hitRatio * 100).toFixed(0)}\\%$, TLB time $${tlb}\\text{ ns}$, and memory access $${mem}\\text{ ns}$ (1-level page table), compute EMAT.`,
          correctOption: `$${emat}\\text{ ns}$`,
          distractors: [`$${(tlb + mem).toFixed(1)}\\text{ ns}$`, `$${(tlb + 2 * mem).toFixed(1)}\\text{ ns}$`, `$${(Number(emat) + 22).toFixed(1)}\\text{ ns}$`],
          solution: `$\\text{EMAT} = ${hitRatio}(${tlb}+${mem}) + ${(1 - hitRatio).toFixed(2)}(${tlb}+2\\cdot${mem}) = ${emat}\\text{ ns}$.`,
        });
      },
    },
    {
      domains: ['da', 'ml'],
      keywords: ['machine learning', 'f1', 'precision', 'recall', 'confusion', 'pca', 'eigen', 'bayes'],
      fn: () => {
        const tp = randInt(30, 85);
        const fp = randInt(5, 25);
        const fn = randInt(5, 25);
        const f1 = ((2 * tp) / (2 * tp + fp + fn)).toFixed(3);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'ML Confusion Matrix F1-Score Pattern',
          question: `${headerTag} A classifier gives $\\text{TP}=${tp}, \\text{FP}=${fp}, \\text{FN}=${fn}$. Calculate $F_1$-score.`,
          correctOption: `$${f1}$`,
          distractors: [
            `$${(tp / (tp + fp)).toFixed(3)}$`,
            `$${(tp / (tp + fn)).toFixed(3)}$`,
            `$${((tp / (tp + fp) + tp / (tp + fn)) / 2).toFixed(3)}$`,
          ],
          solution: `$F_1 = \\frac{2\\text{TP}}{2\\text{TP}+\\text{FP}+\\text{FN}} = ${f1}$.`,
        });
      },
    },
    {
      domains: ['me'],
      keywords: ['thermo', 'otto', 'cycle', 'rankine', 'brayton'],
      fn: () => {
        const r = randInt(6, 15);
        const eff = ((1 - 1 / Math.pow(r, 0.4)) * 100).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Air-Standard Otto Cycle Efficiency Pattern',
          question: `${headerTag} An air-standard Otto cycle ($\\gamma=1.4$) has compression ratio $r=${r}$. Compute thermal efficiency.`,
          correctOption: `$${eff}\\%$`,
          distractors: [`$${(Number(eff) - 11.4).toFixed(1)}\\%$`, `$${Math.min(95, Number(eff) + 12.1).toFixed(1)}\\%$`, `$${(100 / r).toFixed(1)}\\%$`],
          solution: `$\\eta = 1 - r^{1-\\gamma} = 1 - ${r}^{-0.4} = ${eff}\\%$.`,
        });
      },
    },
    {
      domains: ['ce'],
      keywords: ['structur', 'beam', 'bending', 'solid', 'som', 'soil', 'geotech', 'void'],
      fn: () => {
        const w = randInt(4, 22);
        const L = randInt(3, 12);
        const mMax = ((w * L * L) / 8).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Simply Supported Beam Bending Pattern',
          question: `${headerTag} A simply supported beam of span $L = ${L}\\text{ m}$ carries UDL $w = ${w}\\text{ kN/m}$. Find $M_{\\max}$.`,
          correctOption: `$${mMax}\\text{ kN}\\cdot\\text{m}$`,
          distractors: [`$${((w * L * L) / 4).toFixed(1)}\\text{ kN}\\cdot\\text{m}$`, `$${((w * L * L) / 12).toFixed(1)}\\text{ kN}\\cdot\\text{m}$`, `$${(w * L).toFixed(1)}\\text{ kN}\\cdot\\text{m}$`],
          solution: `$M_{\\max} = wL^2/8 = ${mMax}\\text{ kN}\\cdot\\text{m}$.`,
        });
      },
    },
    {
      domains: ['ee'],
      keywords: ['control', 'routh', 'stability', 'root locus', 'bode', 'nyquist'],
      fn: () => {
        const a2 = randInt(3, 11);
        const a1 = randInt(4, 15);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Routh-Hurwitz Stability Margin Pattern',
          question: `${headerTag} For $s^3 + ${a2}s^2 + ${a1}s + K = 0$, find the stable positive range of $K$.`,
          correctOption: `$0 < K < ${a2 * a1}$`,
          distractors: [`$0 < K < ${a1}$`, `$0 < K < ${a2}$`, `$K > ${a2 * a1}$`],
          solution: `Routh array requires $a_2 a_1 > K > 0 \\implies 0 < K < ${a2 * a1}$.`,
        });
      },
    },
    {
      domains: ['ec'],
      keywords: ['signal', 'sampling', 'nyquist', 'communic', 'modulation'],
      fn: () => {
        const f1 = randInt(1, 6);
        const f2 = f1 + randInt(2, 10);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Nyquist Sampling Theorem Pattern',
          question: `${headerTag} Given $x(t) = \\cos(${2 * f1}\\times 10^3 \\pi t) + 2\\sin(${2 * f2}\\times 10^3 \\pi t)$, find the minimum Nyquist sampling rate.`,
          correctOption: `$${2 * f2}\\text{ kHz}$`,
          distractors: [`$${f2}\\text{ kHz}$`, `$${2 * f1}\\text{ kHz}$`, `$${2 * (f1 + f2)}\\text{ kHz}$`],
          solution: `Maximum frequency $f_{\\max} = ${f2}\\text{ kHz} \\implies f_s = 2f_{\\max} = ${2 * f2}\\text{ kHz}$.`,
        });
      },
    },
    {
      domains: ['ch'],
      keywords: ['reaction', 'cstr', 'pfr', 'kinetics', 'conversion'],
      fn: () => {
        const k = pickRandom([0.2, 0.25, 0.5, 0.8]);
        const tau = randInt(2, 14);
        const da = Number((k * tau).toFixed(2));
        const conv = ((da / (1 + da)) * 100).toFixed(1);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Ideal CSTR Conversion Pattern',
          question: `${headerTag} For a 1st-order liquid reaction ($k = ${k}\\text{ min}^{-1}$) in an ideal CSTR with $\\tau = ${tau}\\text{ min}$, find conversion $X_A$.`,
          correctOption: `$${conv}\\%$`,
          distractors: [`$${((1 - Math.exp(-da)) * 100).toFixed(1)}\\%$`, `$${Math.min(99, Number(conv) + 14.5).toFixed(1)}\\%$`, `$${Math.max(5, Number(conv) - 16.2).toFixed(1)}\\%$`],
          solution: `$Da = k\\tau = ${da} \\implies X_A = Da/(1+Da) = ${conv}\\%$.`,
        });
      },
    },

    // -------- MBA (CAT / MAT / XAT) --------
    {
      domains: ['mba'],
      keywords: ['speed', 'distance', 'time', 'train', 'boat', 'tsd'],
      fn: () => {
        const v1 = randInt(3, 9) * 10;
        const v2 = v1 + randInt(2, 6) * 10;
        const avg = ((2 * v1 * v2) / (v1 + v2)).toFixed(2);
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Harmonic Mean Average Speed Pattern',
          question: `${headerTag} A vehicle travels from A to B at $${v1}\\text{ km/h}$ and returns at $${v2}\\text{ km/h}$. Find its average speed.`,
          correctOption: `$${avg}\\text{ km/h}$`,
          distractors: [`$${((v1 + v2) / 2).toFixed(2)}\\text{ km/h}$`, `$${(v1 + 5).toFixed(2)}\\text{ km/h}$`, `$${(v2 - 5).toFixed(2)}\\text{ km/h}$`],
          solution: `Equal distances give harmonic mean $v_{\\text{avg}} = \\frac{2(${v1})(${v2})}{${v1}+${v2}} = ${avg}\\text{ km/h}$.`,
        });
      },
    },
    {
      domains: ['mba'],
      keywords: ['venn', 'set', 'dilr', 'arrangement', 'puzzle'],
      fn: () => {
        const total = randInt(8, 20) * 10;
        const a = Math.round(total * 0.6);
        const b = Math.round(total * 0.5);
        const neither = randInt(10, 25);
        const both = a + b - (total - neither);
        return buildShuffledMcq({
          difficulty: 'Medium',
          patternTag: 'Venn Diagram Inclusion-Exclusion Pattern',
          question: `${headerTag} Out of ${total} candidates, ${a} passed Quant, ${b} passed Verbal, and ${neither} passed neither. How many passed both?`,
          correctOption: `$${both}$`,
          distractors: [`$${both + 5}$`, `$${Math.max(1, both - 5)}$`, `$${neither}$`],
          solution: `$|Q\\cup V| = ${total}-${neither} = ${total - neither} \\implies |Q\\cap V| = ${a}+${b}-${total - neither} = ${both}$.`,
        });
      },
    },
    {
      domains: ['mba'],
      keywords: ['percent', 'profit', 'loss', 'discount', 'interest'],
      fn: () => {
        const inc = randInt(1, 5) * 10;
        const dec = randInt(1, 4) * 10;
        const net = inc - dec - (inc * dec) / 100;
        return buildShuffledMcq({
          difficulty: 'Easy',
          patternTag: 'Successive Percentage Change Pattern',
          question: `${headerTag} A price is marked up by $${inc}\\%$ and then discounted by $${dec}\\%$. What is the net percentage change?`,
          correctOption: `$${Math.abs(net).toFixed(1)}\\%$ ${net >= 0 ? 'increase' : 'decrease'}`,
          distractors: [`$${Math.abs(inc - dec)}\\%$ ${inc >= dec ? 'increase' : 'decrease'}`, `$0\\%$ (no change)`, `$${(Math.abs(net) + 4).toFixed(1)}\\%$ decrease`],
          solution: `Net $= ${inc} - ${dec} - \\frac{${inc}\\times${dec}}{100} = ${net.toFixed(1)}\\%$.`,
        });
      },
    },
    {
      domains: ['mba'],
      keywords: ['decision', 'ethical', 'moral', 'stakeholder', 'hr', 'workplace', 'strategy'],
      fn: () => {
        const scenario = pickRandom([
          {
            dilemma: `a quality audit flags a minor defect in ${randInt(2, 6)}% of a critical client batch hours before launch`,
            best: 'Proactively inform the client, dispatch the verified units immediately, and commit a clear remediation timeline for the remaining batch.',
            bad: [
              'Ship the entire batch silently assuming the defect will go unnoticed.',
              'Terminate the entire client contract immediately without proposing an alternative.',
              'Publicly blame the junior shift operator before verifying root cause.',
            ],
          },
          {
            dilemma: `a top-performing analyst requests confidential access to a peer team's salary benchmark data to negotiate a competing offer`,
            best: 'Decline sharing confidential peer records, conduct a transparent market-benchmark compensation review with HR, and discuss career growth fairly.',
            bad: [
              'Leak anonymized individual salaries privately to retain the analyst.',
              'Issue an immediate disciplinary warning for asking about market pay.',
              'Promise an unapproved raise outside HR policy to stall the resignation.',
            ],
          },
        ]);
        return buildShuffledMcq({
          difficulty: 'Medium',
          questionType: 'Caselet',
          patternTag: 'XAT Ethical & Managerial Decision Pattern',
          question: `${headerTag} During operations, ${scenario.dilemma}. Which managerial action best balances ethics, stakeholder trust, and long-term business viability?`,
          correctOption: scenario.best,
          distractors: scenario.bad,
          solution: `XAT Decision Making rewards transparent communication, data-backed remediation, and upholding ethical boundaries without impulsive overreaction.`,
        });
      },
    },
  ];
}

/**
 * Strictly topic-locked drill generator used when a narrow chapter/topic needs extra fresh questions
 * beyond the quantitative generators matched to that chapter.
 */
function buildTopicLockedConceptQuestion({ exam, branch, subject, chapter, topic, index, samplePyqs }) {
  const focus = topic || (chapter && chapter !== 'All Chapters' ? chapter : '') || subject || branch;
  const headerTag = `[${exam}${branch && branch !== 'ALL' ? ` ${branch}` : ''}${subject && subject !== 'ALL' && subject !== branch ? ` • ${subject}` : ''
    } • ${focus}]`;

  const seed = samplePyqs.length > 0 ? samplePyqs[index % samplePyqs.length] : null;
  if (seed && index % 5 === 0) {
    const scale = randInt(2, 6);
    return buildShuffledMcq({
      difficulty: seed.difficulty || 'Medium',
      questionType: seed.questionType || 'MCQ',
      patternTag: `${focus} PYQ Pattern Twist`,
      question: `${headerTag} (PYQ Twist • Variant ${randInt(100, 999)}) ${seed.question}`,
      correctOption: seed.options?.[(['A', 'B', 'C', 'D'].indexOf(seed.correctAnswer) >= 0
        ? ['A', 'B', 'C', 'D'].indexOf(seed.correctAnswer)
        : 0)] || 'Option A',
      distractors: (seed.options || []).filter(
        (_, i) => i !== (['A', 'B', 'C', 'D'].indexOf(seed.correctAnswer) >= 0
          ? ['A', 'B', 'C', 'D'].indexOf(seed.correctAnswer)
          : 0)
      ),
      solution: `${seed.solution} [Verify how changing the boundary factor by ${scale}x affects this ${focus} result.]`,
    });
  }

  const angles = [
    {
      tag: 'Core Principle & Assumptions',
      prompt: `Which condition is essential before applying standard ${exam} equations in **${focus}**?`,
      right: `Verify physical/domain assumptions, boundary conditions, and consistent SI/standard units specific to ${focus}.`,
      wrongs: [
        `Assume ideal steady-state linearity regardless of regime transitions in ${focus}.`,
        `Drop sign conventions and treat vector/signed quantities in ${focus} as positive scalars.`,
        `Ignore initial or boundary constraints when substituting into ${focus} formulas.`,
      ],
    },
    {
      tag: 'Dimensional & Limiting-Case Check',
      prompt: `When checking an expression derived for **${focus}** under an extreme limiting case, which validation test immediately eliminates incorrect MCQ options?`,
      right: `Check both dimensional consistency and asymptotic behavior ($0$ or $\\infty$ limits) of the ${focus} expression.`,
      wrongs: [
        `Check only numerical magnitude while ignoring units and limit behavior in ${focus}.`,
        `Select the longest algebraic expression without testing boundary values for ${focus}.`,
        `Invert the proportionality factor whenever parameters double in ${focus}.`,
      ],
    },
    {
      tag: 'Trap & Common Mistake Elimination',
      prompt: `In ${exam} PYQs testing **${focus}**, what is the most frequent trap engineered into distractor choices?`,
      right: `Using the wrong reference frame, missing a factor of $2$ or sign reversal, or mixing up ${focus} conditions.`,
      wrongs: [
        `Applying conservation laws when external forces/fluxes vanish in ${focus}.`,
        `Converting all quantities into standard units prior to calculation in ${focus}.`,
        `Checking edge-case symmetry before finalizing the answer in ${focus}.`,
      ],
    },
    {
      tag: 'Conceptual Synthesis & Application',
      prompt: `How should a multi-concept ${exam} problem centered on **${focus}** (${subject || branch}) be decomposed for highest accuracy?`,
      right: `Identify conserved/invariant quantities in ${focus} first, write the governing relation, and solve before plugging numbers.`,
      wrongs: [
        `Plug raw numbers into memorized shortcut formulas without verifying ${focus} applicability.`,
        `Skip drawing the schematic/state diagram and guess the dominant term in ${focus}.`,
        `Treat every ${focus} problem as independent of constraints in ${subject || branch}.`,
      ],
    },
  ];

  const picked = angles[index % angles.length];
  const difficulties = ['Easy', 'Medium', 'Hard'];
  return buildShuffledMcq({
    difficulty: difficulties[index % 3],
    patternTag: `${focus} — ${picked.tag}`,
    question: `${headerTag} (Q#${randInt(100, 999)}) ${picked.prompt}`,
    correctOption: picked.right,
    distractors: picked.wrongs,
    solution: `In **${focus}** (${exam} • ${subject || branch}), ${picked.right}`,
  });
}

function keywordMatchesTokens(keywords, tokens) {
  return tokens.some((tok) =>
    keywords.some((kw) => {
      const kwWords = kw.split(/[\s-]+/);
      return kw === tok || kwWords.includes(tok) || (tok.length >= 4 && kw.startsWith(tok));
    })
  );
}

function selectTopicLockedGenerators({ exam, branch, subject, chapter, topic }) {
  const allRegistry = buildGeneratorRegistry({ exam, branch, subject, chapter, topic });
  const domainKeys = new Set();
  if (exam === 'GATE') {
    domainKeys.add(String(branch || 'cs').toLowerCase());
  } else if (['CAT', 'MAT', 'XAT'].includes(exam)) {
    domainKeys.add('mba');
    domainKeys.add('mathematics');
  } else {
    const bLow = String(branch || subject || '').toLowerCase();
    if (bLow.includes('phys')) domainKeys.add('physics');
    else if (bLow.includes('chem')) domainKeys.add('chemistry');
    else if (bLow.includes('math')) domainKeys.add('mathematics');
    else if (bLow.includes('bio')) domainKeys.add('biology');
    else {
      domainKeys.add('physics');
      domainKeys.add('chemistry');
      domainKeys.add('mathematics');
    }
  }

  // Strictly restrict generators to the active exam/branch domain FIRST!
  const registry = allRegistry.filter((g) => g.domains.some((d) => domainKeys.has(d)));
  const scopedRegistry = registry.length > 0 ? registry : allRegistry;

  const topicTokens = tokenizeFocus(topic);
  const chapterTokens = tokenizeFocus(chapter === 'All Chapters' ? '' : chapter);
  const subjectTokens = tokenizeFocus(subject === 'ALL' ? '' : subject);

  // 1. Prioritize exact Topic token matches first
  if (topicTokens.length > 0) {
    const topicHits = scopedRegistry.filter((g) => keywordMatchesTokens(g.keywords, topicTokens));
    if (topicHits.length > 0) return topicHits;
  }

  // 2. Next check Chapter token matches strictly
  if (chapterTokens.length > 0) {
    const chapterHits = scopedRegistry.filter((g) => keywordMatchesTokens(g.keywords, chapterTokens));
    if (chapterHits.length > 0) return chapterHits;
  }

  // 3. If user gave a specific Topic/Chapter that has no quantitative generator in registry,
  // return [] so we DO NOT leak unrelated chapters (like Recurrence Relations when user asked for Flip Flops)!
  if (topicTokens.length > 0 || chapterTokens.length > 0) {
    return [];
  }

  // 4. Broad Subject/Branch scope (All Chapters)
  if (exam === 'GATE' && subjectTokens.length > 0) {
    const subjHits = scopedRegistry.filter((g) => keywordMatchesTokens(g.keywords, subjectTokens));
    if (subjHits.length > 0) return subjHits;
  }

  return scopedRegistry;
}

async function tryLlmSeedQuestions({ exam, branch, subject, chapter, topic, patternSummary, batchSize }) {
  const seedHint = crypto.randomBytes(4).toString('hex');
  const scopeLabel = [
    exam,
    branch,
    subject && subject !== 'ALL' ? `Subject: ${subject}` : '',
    chapter && chapter !== 'All Chapters' ? `Chapter: ${chapter}` : '',
    topic ? `Topic: ${topic}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const prompt = [
    `Generate ${batchSize} brand-new, non-repeating, exam-authentic MCQ questions STRICTLY on: ${scopeLabel} (variation seed: ${seedHint}).`,
    'Every single question MUST strictly belong to that exact subject, chapter, and topic — do not include unrelated chapters.',
    `Base them on this PYQ pattern analysis: ${patternSummary}`,
    'Return ONLY a valid JSON array of objects with keys: question, options (array of 4 strings), correctAnswer ("A"|"B"|"C"|"D"), solution, difficulty ("Easy"|"Medium"|"Hard"), patternTag.',
    'Use LaTeX $...$ for math expressions.',
  ].join('\n');

  const tryParseArray = (rawText) => {
    const start = rawText.indexOf('[');
    const end = rawText.lastIndexOf(']');
    if (start === -1 || end === -1) return null;
    const parsed = JSON.parse(rawText.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  };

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
          generationConfig: { temperature: 0.75, maxOutputTokens: 4000 },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const arr = tryParseArray(text);
        if (arr?.length) return { items: arr, provider: 'gemini', model: env.geminiModel };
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
          temperature: 0.75,
          max_tokens: 4000,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || '';
        const arr = tryParseArray(text);
        if (arr?.length) return { items: arr, provider: openAiCompat.provider, model: openAiCompat.model };
      }
    } catch {
      // fall through
    }
  }

  return null;
}

async function generatePracticeQuestionSet({
  exam = 'JEE_MAIN',
  branch = 'Physics',
  subject = '',
  chapter = '',
  topic = '',
  count = 25,
  countOption = '25',
  title = '',
}) {
  const safeCount = Math.min(Math.max(Math.floor(Number(count) || 25), 1), 500);
  const resolvedSubject =
    subject || (exam === 'GATE' ? getSubjectsForExamBranch(exam, branch)[0] : branch);
  const resolvedChapter =
    chapter || (topic ? topic : getChaptersForSelection(exam, branch, resolvedSubject)[0] || 'All Chapters');
  const resolvedTopic = topic?.trim() || (resolvedChapter !== 'All Chapters' ? resolvedChapter : resolvedSubject);

  const analysis = await analyzePyqPatterns({
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: resolvedTopic,
  });

  const existingSets = await db.listGeneratedQuestionSets({ exam, limit: 15 });
  const seenQuestions = new Set();
  for (const s of existingSets) {
    for (const q of s.questions || []) {
      seenQuestions.add(String(q.question || '').trim().toLowerCase());
    }
  }

  let provider = 'local';
  let model = 'pyq-pattern-synthesizer-v3-topic-locked';
  const questions = [];

  const llmBatchSize = Math.min(safeCount, 15);
  const llmSeeds = await tryLlmSeedQuestions({
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: resolvedTopic,
    patternSummary: analysis.summary,
    batchSize: llmBatchSize,
  });

  if (llmSeeds) {
    provider = llmSeeds.provider;
    model = `${llmSeeds.model} + topic-locked-synthesizer`;
    for (const q of llmSeeds.items) {
      if (questions.length >= safeCount) break;
      const norm = String(q.question || '').trim().toLowerCase();
      if (norm && !seenQuestions.has(norm)) {
        seenQuestions.add(norm);
        questions.push({
          qIndex: questions.length + 1,
          difficulty: q.difficulty || 'Medium',
          questionType: q.questionType || 'MCQ',
          patternTag: q.patternTag || `${resolvedTopic} Pattern`,
          question: q.question,
          options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ['A', 'B', 'C', 'D'],
          correctAnswer: String(q.correctAnswer || 'A').trim().slice(0, 1).toUpperCase(),
          solution: q.solution || 'Step-by-step derivation follows exam principles.',
        });
      }
    }
  }

  const matchedGenerators = selectTopicLockedGenerators({
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: resolvedTopic,
  });

  let attempts = 0;
  const maxAttempts = safeCount * 10;

  // Use strictly topic-matched quantitative generators first
  while (questions.length < safeCount && matchedGenerators.length > 0 && attempts < maxAttempts) {
    attempts += 1;
    const genEntry = matchedGenerators[crypto.randomInt(0, matchedGenerators.length)];
    const generated = genEntry.fn();
    const norm = String(generated.question).trim().toLowerCase();
    if (!seenQuestions.has(norm)) {
      seenQuestions.add(norm);
      questions.push({
        qIndex: questions.length + 1,
        ...generated,
      });
    }
  }

  // Fill any remaining count using strictly topic-locked concept/PYQ-twist variants
  let variantIdx = 0;
  while (questions.length < safeCount) {
    const generated = buildTopicLockedConceptQuestion({
      exam,
      branch,
      subject: resolvedSubject,
      chapter: resolvedChapter,
      topic: resolvedTopic,
      index: variantIdx,
      samplePyqs: analysis.samplePyqs,
    });
    variantIdx += 1;
    const norm = String(generated.question).trim().toLowerCase();
    if (!seenQuestions.has(norm) || variantIdx > safeCount * 4) {
      seenQuestions.add(norm);
      questions.push({
        qIndex: questions.length + 1,
        ...generated,
      });
    }
  }

  const finalTitle =
    title?.trim() ||
    `${exam} • ${branch}${resolvedSubject && resolvedSubject !== branch ? ` • ${resolvedSubject}` : ''
    } — ${resolvedTopic} (${safeCount} Qs)`;

  return {
    title: finalTitle,
    exam,
    branch,
    subject: resolvedSubject,
    chapter: resolvedChapter,
    topic: resolvedTopic,
    questionCount: questions.length,
    countOption: String(countOption || safeCount),
    patternAnalysis: {
      detectedTypes: analysis.detectedTypes,
      difficultyDistribution: analysis.difficultyDistribution,
      recurringConcepts: analysis.recurringConcepts,
      sourcePyqCount: analysis.sourcePyqCount,
      summary: analysis.summary,
    },
    questions,
    provider,
    model,
  };
}

module.exports = {
  PRESET_COUNTS,
  analyzePyqPatterns,
  generatePracticeQuestionSet,
};
