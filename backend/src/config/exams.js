/**
 * Master Exam Catalog & Free Official/Open-Source Resources Registry
 * Covers:
 *  - JEE Mains & JEE Advanced
 *  - NEET UG
 *  - GATE (CS, DA, ME, CE, EE, EC, CH)
 *  - CAT, MAT, XAT
 */

const EXAMS = [
  {
    id: 'JEE_MAIN',
    name: 'JEE Main',
    shortName: 'JEE Main',
    group: 'Engineering UG',
    conductingBody: 'NTA (National Testing Agency)',
    branches: ['Physics', 'Chemistry', 'Mathematics'],
    pattern: '90 Qs (75 to attempt): 20 MCQ + 5 Numerical per subject | +4 / -1 | 300 Marks | 3 hrs',
    freePyqSources: [
      {
        title: 'NTA Official Downloads & Mock Tests',
        url: 'https://www.nta.ac.in/Downloads',
        type: 'Official Portal',
      },
      {
        title: 'NCERT Official e-Textbooks (Class 11 & 12)',
        url: 'https://ncert.nic.in/textbook.php',
        type: 'Free Textbooks',
      },
      {
        title: 'NalandaJEENEETBench (Hugging Face API)',
        url: 'https://huggingface.co/datasets/Nalandadata/NalandaJEENEETBench-sample',
        type: 'Open Dataset API',
      },
      {
        title: 'jee_mains_pyqs_data_base (14,000+ PYQs on GitHub)',
        url: 'https://github.com/HostServer001/jee_mains_pyqs_data_base',
        type: 'Open GitHub Repo',
      },
      {
        title: 'soughed/jee-main-questions (Hugging Face JSONL)',
        url: 'https://huggingface.co/datasets/soughed/jee-main-questions',
        type: 'Open Dataset API',
      },
    ],
  },
  {
    id: 'JEE_ADV',
    name: 'JEE Advanced',
    shortName: 'JEE Adv',
    group: 'Engineering UG',
    conductingBody: 'IIT Organizing Institute (JAB)',
    branches: ['Physics', 'Chemistry', 'Mathematics'],
    pattern: 'Paper 1 & Paper 2 (3 hrs each): Single/Multiple Correct, Numerical, Matrix Match',
    freePyqSources: [
      {
        title: 'JEE Advanced Official Past Question Papers',
        url: 'https://jeeadv.ac.in/archive.html',
        type: 'Official Portal',
      },
      {
        title: 'Reja1/jee-neet-benchmark (Hugging Face)',
        url: 'https://huggingface.co/datasets/Reja1/jee-neet-benchmark',
        type: 'Open Dataset API',
      },
      {
        title: 'NPTEL / IIT-PAL Free Video Lectures',
        url: 'https://nptel.ac.in/',
        type: 'Free Lectures',
      },
    ],
  },
  {
    id: 'NEET',
    name: 'NEET UG',
    shortName: 'NEET UG',
    group: 'Medical UG',
    conductingBody: 'NTA (National Testing Agency)',
    branches: ['Physics', 'Chemistry', 'Biology (Botany)', 'Biology (Zoology)'],
    pattern: '200 Qs (180 to attempt): Physics (45), Chemistry (45), Botany (45), Zoology (45) | 720 Marks',
    freePyqSources: [
      {
        title: 'NTA NEET Official Portal & Bulletins',
        url: 'https://neet.nta.nic.in/',
        type: 'Official Portal',
      },
      {
        title: 'NCERT Biology, Chemistry & Physics PDFs',
        url: 'https://ncert.nic.in/textbook.php',
        type: 'Free Textbooks',
      },
      {
        title: 'NalandaJEENEETBench-sample (Hugging Face)',
        url: 'https://huggingface.co/datasets/Nalandadata/NalandaJEENEETBench-sample',
        type: 'Open Dataset API',
      },
      {
        title: 'MedMCQA Open Medical MCQ Dataset (Hugging Face)',
        url: 'https://huggingface.co/datasets/openlifescienceai/medmcqa',
        type: 'Open Dataset API',
      },
    ],
  },
  {
    id: 'GATE',
    name: 'GATE (CS, DA, ME, CE, EE, EC, CH)',
    shortName: 'GATE',
    group: 'Engineering PG / PSU',
    conductingBody: 'IISc Bengaluru & 7 IITs',
    branches: ['CS', 'DA', 'ME', 'CE', 'EE', 'EC', 'CH'],
    branchDetails: {
      CS: 'Computer Science & Information Technology (Algorithms, OS, DBMS, CN, COA, TOC, Compiler, Discrete Math)',
      DA: 'Data Science & Artificial Intelligence (Probability & Stats, Linear Algebra, ML, AI, DBMS & Warehousing, Python/DSA)',
      ME: 'Mechanical Engineering (Thermodynamics, Fluid Mechanics, SOM, TOM, Machine Design, Heat Transfer, Manufacturing)',
      CE: 'Civil Engineering (Structural, Geotechnical, Water Resources, Environmental, Transportation, Geomatics)',
      EE: 'Electrical Engineering (Electric Circuits, EM Fields, Signals & Systems, Power Systems, Control Systems, Power Electronics, Machines)',
      EC: 'Electronics & Communication (Networks, EDC, Analog/Digital Circuits, Signals, Control, Communications, Electromagnetics)',
      CH: 'Chemical Engineering (Process Calculations, Thermodynamics, Fluid & Particle Mechanics, Heat/Mass Transfer, CRE, Process Control)',
    },
    pattern: '65 Qs | 100 Marks | 3 hrs: 15 Marks General Aptitude + 85 Marks Core Subject (MCQ, MSQ, NAT)',
    freePyqSources: [
      {
        title: 'GATEOverflow/GO-PDFs Official GitHub Releases (CS, DA, ME, CE, EE, EC, CH)',
        url: 'https://github.com/GATEOverflow/GO-PDFs/releases',
        type: 'GitHub Releases API',
      },
      {
        title: 'GATE Overflow Community Q&A',
        url: 'https://gateoverflow.in/',
        type: 'Community Q&A',
      },
      {
        title: 'gadepall/GATE-papers (GitHub Archive)',
        url: 'https://github.com/gadepall/GATE-papers',
        type: 'Open GitHub Repo',
      },
      {
        title: 'AdithSuresh2004/exam-questions (JSON GATE Bank)',
        url: 'https://github.com/AdithSuresh2004/exam-questions',
        type: 'Open JSON Repo',
      },
      {
        title: 'NPTEL Subject-wise Free IIT Courses',
        url: 'https://nptel.ac.in/',
        type: 'Free Lectures',
      },
    ],
  },
  {
    id: 'CAT',
    name: 'CAT (Common Admission Test)',
    shortName: 'CAT',
    group: 'Management MBA',
    conductingBody: 'IIMs (Rotational)',
    branches: ['VARC', 'DILR', 'QA'],
    pattern: '66–68 Qs | 120 mins (40 mins sectional lock): VARC, DILR, QA | +3 / -1 (TITA: no negative)',
    freePyqSources: [
      {
        title: 'IIM CAT Official Portal & Mock Test',
        url: 'https://iimcat.ac.in/',
        type: 'Official Portal',
      },
      {
        title: '2IIM Free CAT Question Bank & Past Papers',
        url: 'https://online.2iim.com/CAT-question-paper/',
        type: 'Free PYQ Archive',
      },
      {
        title: 'Cracku Free CAT Past Papers',
        url: 'https://cracku.in/cat-previous-papers',
        type: 'Free PYQ Archive',
      },
      {
        title: 'coderdevang/CAT-Preparation-Resources (GitHub)',
        url: 'https://github.com/coderdevang/CAT-Preparation-Resources',
        type: 'Open GitHub Repo',
      },
    ],
  },
  {
    id: 'MAT',
    name: 'MAT (Management Aptitude Test)',
    shortName: 'MAT',
    group: 'Management MBA',
    conductingBody: 'AIMA',
    branches: [
      'Language Comprehension',
      'Mathematical Skills',
      'Data Analysis & Sufficiency',
      'Intelligence & Critical Reasoning',
      'Economic & Business Environment',
    ],
    pattern: '150 Qs | 120 mins: 5 sections x 30 Qs each | +1 / -0.25',
    freePyqSources: [
      {
        title: 'AIMA MAT Official Portal',
        url: 'https://mat.aima.in/',
        type: 'Official Portal',
      },
      {
        title: 'Testbook Free MAT Previous Papers',
        url: 'https://testbook.com/mat/previous-year-papers',
        type: 'Free PYQ Archive',
      },
    ],
  },
  {
    id: 'XAT',
    name: 'XAT (Xavier Aptitude Test)',
    shortName: 'XAT',
    group: 'Management MBA',
    conductingBody: 'XLRI Jamshedpur',
    branches: ['VALR', 'Decision Making', 'QADI', 'General Knowledge'],
    pattern: '95–100 Qs | 180 mins: Part 1 (VALR, DM, QADI; +1 / -0.25) + Part 2 (GK, no negative)',
    freePyqSources: [
      {
        title: 'XAT Official Website',
        url: 'https://xatonline.in/',
        type: 'Official Portal',
      },
      {
        title: 'Cracku Free XAT Previous Year Papers',
        url: 'https://cracku.in/xat-previous-papers',
        type: 'Free PYQ Archive',
      },
      {
        title: '2IIM XAT Past Question Archive',
        url: 'https://online.2iim.com/xat-question-paper/',
        type: 'Free PYQ Archive',
      },
    ],
  },
];

const {
  GATE_SUBJECTS_BY_BRANCH,
  EXAM_CHAPTERS,
} = require('./syllabusCatalog');

const EXAMS_WITH_SYLLABUS = EXAMS.map((exam) => {
  if (exam.id === 'GATE') {
    return {
      ...exam,
      hasSubjectSelection: true,
      subjectsByBranch: GATE_SUBJECTS_BY_BRANCH,
    };
  }
  return {
    ...exam,
    hasSubjectSelection: false,
    chaptersBySubject: EXAM_CHAPTERS[exam.id] || {},
  };
});

const EXAM_MAP = Object.fromEntries(EXAMS_WITH_SYLLABUS.map((exam) => [exam.id, exam]));

module.exports = { EXAMS: EXAMS_WITH_SYLLABUS, EXAM_MAP };
