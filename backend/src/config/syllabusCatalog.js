/**
 * Comprehensive Official Syllabus Catalog:
 * - For GATE (CS, DA, ME, CE, EE, EC, CH): Branch -> Subject -> Chapters[]
 * - For JEE_MAIN, JEE_ADV, NEET, CAT, MAT, XAT: Branch/Section -> Chapters[]
 */

const GATE_GENERAL_APTITUDE_CHAPTERS = [
  'Verbal Aptitude (Grammar, Vocabulary & Comprehension)',
  'Quantitative Aptitude (Percentages, Ratios, Time-Speed-Work)',
  'Analytical & Logical Reasoning (Deduction, Puzzles & Syllogisms)',
  'Spatial Aptitude (Transformations, Folding & Patterns)',
];

const GATE_ENG_MATH_CHAPTERS = [
  'Linear Algebra (Matrices, Eigenvalues & System of Equations)',
  'Calculus (Limits, Continuity, Maxima-Minima & Multiple Integrals)',
  'Differential Equations (First Order, Linear ODEs & PDEs)',
  'Probability & Statistics (Random Variables, Distributions & Bayes)',
  'Numerical Methods (Newton-Raphson, Simpson & Trapezoidal Rules)',
  'Complex Variables & Vector Calculus',
];

const GATE_SUBJECTS_BY_BRANCH = {
  CS: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering & Discrete Mathematics': [
      'Propositional & First-Order Logic',
      'Sets, Relations, Functions & Lattices',
      'Graph Theory (Connectivity, Spanning Trees, Coloring & Matching)',
      'Combinatorics & Recurrence Relations',
      'Linear Algebra & Matrix Theory',
      'Calculus & Probability Distributions',
    ],
    'Digital Logic': [
      'Boolean Algebra & Logic Gates',
      'Combinational Circuits (MUX, Adders, Decoders)',
      'Sequential Circuits (Flip-Flops, Counters & Registers)',
      'Number Representations & Computer Arithmetic',
    ],
    'Computer Organization & Architecture': [
      'Machine Instructions & Addressing Modes',
      'ALU, Data-Path & Control Unit (Hardwired / Microprogrammed)',
      'Instruction Pipelining & Pipeline Hazards',
      'Memory Hierarchy, Cache Mapping & Virtual Memory',
      'I/O Interfaces (Interrupts & DMA)',
    ],
    'Programming & Data Structures': [
      'C Programming, Pointers & Recursion',
      'Arrays, Stacks & Queues',
      'Linked Lists, Trees & Binary Search Trees',
      'Binary Heaps & Priority Queues',
      'Graphs & Hashing',
    ],
    Algorithms: [
      'Asymptotic Complexity & Master Theorem',
      'Sorting & Searching Algorithms',
      'Greedy Algorithms (Huffman, MST, Shortest Paths)',
      'Dynamic Programming (LCS, Knapsack, Matrix Chain)',
      'Graph Algorithms (BFS, DFS, Dijkstra, Bellman-Ford, Floyd-Warshall)',
      'NP-Completeness & Reductions',
    ],
    'Theory of Computation': [
      'Finite Automata (DFA/NFA) & Regular Languages',
      'Context-Free Grammars & Pushdown Automata',
      'Turing Machines, Decidability & Undecidability',
    ],
    'Compiler Design': [
      'Lexical Analysis & Regular Expressions',
      'Parsing (LL(1), LR(0), SLR, LALR, CLR)',
      'Syntax-Directed Translation & Type Checking',
      'Intermediate Code Generation & Code Optimization',
    ],
    'Operating System': [
      'Processes, Threads & System Calls',
      'CPU Scheduling Algorithms',
      'Process Synchronization, Semaphores & Deadlocks',
      'Memory Management, Paging & Page Replacement',
      'File Systems & Disk Scheduling',
    ],
    Databases: [
      'ER Model & Relational Model',
      'Relational Algebra & Tuple Calculus',
      'SQL Queries, Joins & Aggregation',
      'Functional Dependencies & Normalization (1NF to BCNF)',
      'Transactions, Concurrency Control & Serializability',
      'B & B+ Trees and File Indexing',
    ],
    'Computer Networks': [
      'OSI & TCP/IP Protocol Stack',
      'Data Link Layer (Framing, Error Control, MAC & CSMA/CD)',
      'IPv4 Addressing, CIDR Subnetting & Routing (OSPF, BGP)',
      'Transport Layer (TCP Congestion/Flow Control & UDP)',
      'Application Layer Protocols (HTTP, DNS, SMTP)',
    ],
  },
  DA: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Probability & Statistics': [
      'Counting, Conditional Probability & Bayes Theorem',
      'Discrete & Continuous Random Variables (PMF, PDF, CDF)',
      'Standard Distributions (Binomial, Poisson, Normal, Exponential)',
      'Expectation, Variance, Covariance & Correlation',
      'Central Limit Theorem, Hypothesis Testing & Confidence Intervals',
    ],
    'Linear Algebra': [
      'Vector Spaces, Subspaces & Linear Independence',
      'Matrix Operations, Rank, Nullspace & Determinants',
      'System of Linear Equations & Projections',
      'Eigenvalues, Eigenvectors & Spectral Decomposition',
      'Singular Value Decomposition (SVD)',
    ],
    'Calculus & Optimization': [
      'Limits, Continuity & Differentiability',
      'Taylor Series & Partial Derivatives',
      'Single-Variable & Multi-Variable Optimization (Gradient & Hessian)',
    ],
    'Programming, DSA & Algorithms': [
      'Python Programming & Control Flow',
      'Stacks, Queues, Linked Lists, Trees & Hash Tables',
      'Searching & Sorting (MergeSort, QuickSort)',
      'Graph Algorithms (BFS, DFS, Shortest Path)',
    ],
    'Database Management & Warehousing': [
      'ER Model, Relational Algebra & SQL',
      'Normalization & Integrity Constraints',
      'Data Warehousing, Star/Snowflake Schema & OLAP',
    ],
    'Machine Learning': [
      'Linear & Ridge/Lasso Regression',
      'Logistic Regression, Perceptron & SVMs',
      'k-NN, Naive Bayes & Decision Trees',
      'Ensemble Methods (Random Forest, Boosting)',
      'Cross-Validation, Bias-Variance & Evaluation Metrics (F1, ROC-AUC)',
      'Unsupervised Learning (k-Means, Hierarchical Clustering, PCA)',
      'Multi-Layer Perceptron & Backpropagation',
    ],
    'Artificial Intelligence': [
      'Informed & Uninformed Search (BFS, DFS, A*, Minimax, Alpha-Beta)',
      'Propositional & Predicate Logic Inference',
      'Bayesian Networks & Probabilistic Reasoning',
    ],
  },
  ME: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering Mathematics': GATE_ENG_MATH_CHAPTERS,
    'Engineering Mechanics': [
      'Free-Body Diagrams, Equilibrium & Trusses',
      'Friction & Virtual Work',
      'Kinematics & Dynamics of Particles and Rigid Bodies',
      'Impulse, Momentum & Energy Conservation',
    ],
    'Mechanics of Materials': [
      'Stress, Strain & Elastic Constants',
      'Shear Force & Bending Moment Diagrams',
      'Bending & Shear Stresses in Beams',
      'Torsion of Shafts & Thin Pressure Vessels',
      'Deflection of Beams, Columns & Buckling',
    ],
    'Theory of Machines & Vibrations': [
      'Planar Mechanisms, Velocity & Acceleration Analysis',
      'Gears, Gear Trains & Cams',
      'Flywheels, Governors & Balancing',
      'Free & Forced Mechanical Vibrations (Damping & Resonance)',
    ],
    'Machine Design': [
      'Static & Fatigue Failure Theories',
      'Bolted, Riveted & Welded Joints',
      'Shafts, Keys, Couplings, Brakes & Clutches',
      'Rolling Contact & Hydrodynamic Bearings',
    ],
    'Fluid Mechanics': [
      'Fluid Properties, Statics & Manometry',
      'Fluid Kinematics & Continuity Equation',
      'Bernoulli Equation & Momentum Theorem',
      'Laminar & Turbulent Flow in Pipes (Darcy-Weisbach)',
      'Boundary Layer Theory & Dimensional Analysis',
    ],
    'Heat Transfer': [
      'Steady & Unsteady Conduction (Fins & Lumped Capacitance)',
      'Free & Forced Convection (Nusselt, Prandtl, Reynolds)',
      'Heat Exchangers (LMTD & NTU)',
      'Thermal Radiation (Stefan-Boltzmann, View Factors)',
    ],
    Thermodynamics: [
      'Zeroth & First Law of Thermodynamics',
      'Second Law, Entropy & Exergy (Availability)',
      'Properties of Pure Substances & Steam Tables',
      'Air-Standard Cycles (Otto, Diesel, Brayton) & Rankine Cycle',
      'Refrigeration Cycles & Psychrometry',
    ],
    'Manufacturing & Industrial Engineering': [
      'Metal Casting, Forming & Joining (Welding)',
      'Metal Cutting (Merchant Circle, Tool Life) & CNC',
      'Metrology, Limits, Fits & Tolerances',
      'Linear Programming, PERT/CPM, Inventory & Queuing Models',
    ],
  },
  CE: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering Mathematics': GATE_ENG_MATH_CHAPTERS,
    'Structural Engineering': [
      'Engineering Mechanics & Trusses',
      'Strength of Materials (SFD, BMD, Torsion, Columns)',
      'Structural Analysis (Determinate & Indeterminate Beams, ILD)',
      'Reinforced Concrete (RCC) Design (Limit State, Slabs, Columns)',
      'Steel Structures (Bolted/Welded Connections, Tension & Compression)',
      'Construction Materials & Project Management (CPM/PERT)',
    ],
    'Geotechnical Engineering': [
      'Soil Properties & Three-Phase Relationships (Void Ratio, Porosity)',
      'Permeability, Seepage & Effective Stress',
      'Consolidation & Compaction of Soils',
      'Shear Strength of Soils (Mohr-Coulomb)',
      'Earth Pressure Theories & Slope Stability',
      'Shallow & Deep (Pile) Foundations',
    ],
    'Water Resources Engineering': [
      'Fluid Mechanics & Open Channel Flow (Hydraulic Jump)',
      'Hydrology (Hydrographs, Flood Routing & Infiltration)',
      'Irrigation Engineering & Canal Design (Kennedy/Lacey)',
    ],
    'Environmental Engineering': [
      'Water Demand, Quality Parameters & Water Treatment',
      'Wastewater Characteristics, BOD/COD & Sewage Treatment',
      'Air Pollution, Noise Pollution & Municipal Solid Waste',
    ],
    'Transportation Engineering': [
      'Geometric Design of Highways (Sight Distance, Superelevation)',
      'Traffic Engineering (Speed-Flow-Density, Signal Design)',
      'Pavement Materials & Flexible/Rigid Pavement Design',
    ],
    'Geomatics Engineering': [
      'Surveying Principles, Levelling & Traversing',
      'Theodolite, Tacheometry, Curves & Photogrammetry/GIS',
    ],
  },
  EE: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering Mathematics': GATE_ENG_MATH_CHAPTERS,
    'Electric Circuits': [
      'Network Graph, KCL, KVL & Nodal/Mesh Analysis',
      'Theorems (Thevenin, Norton, Superposition, Maximum Power)',
      'Transient Analysis (RL, RC, RLC Circuits)',
      'Sinusoidal Steady-State, Resonance & Three-Phase Circuits',
      'Two-Port Networks & Coupled Circuits',
    ],
    'Electromagnetic Fields': [
      'Vector Calculus, Electrostatics & Gauss Law',
      'Magnetostatics (Biot-Savart, Ampere Law) & Faraday Induction',
    ],
    'Signals and Systems': [
      'Continuous & Discrete Signals, LTI Systems & Convolution',
      'Fourier Series, Fourier Transform & Sampling',
      'Laplace Transform & Z-Transform',
    ],
    'Electrical Machines': [
      'Single-Phase & Three-Phase Transformers',
      'DC Machines (Generators & Motors)',
      'Three-Phase Induction Motors',
      'Synchronous Generators & Motors',
    ],
    'Power Systems': [
      'Transmission Line Parameters & Performance',
      'Load Flow Studies (Gauss-Seidel, Newton-Raphson)',
      'Symmetrical & Unsymmetrical Fault Analysis',
      'Power System Stability (Swing Equation) & Protection',
    ],
    'Control Systems': [
      'Transfer Functions, Block Diagrams & Signal Flow Graphs',
      'Time-Domain Response & Steady-State Error',
      'Routh-Hurwitz Criterion & Root Locus',
      'Frequency Response (Bode, Polar & Nyquist Plots)',
      'State-Space Analysis & Compensators (PID, Lead-Lag)',
    ],
    'Measurements & Electronics': [
      'Bridges, Wattmeters, Energy Meters & Error Analysis',
      'Analog Electronics (Op-Amps, Diodes, BJT/MOSFET)',
      'Digital Electronics (Combinational & Sequential Logic)',
    ],
    'Power Electronics': [
      'Power Semiconductor Switches (SCR, MOSFET, IGBT)',
      'AC-DC Controlled & Uncontrolled Rectifiers',
      'DC-DC Choppers (Buck, Boost, Buck-Boost)',
      'DC-AC Inverters & PWM Techniques',
    ],
  },
  EC: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering Mathematics': GATE_ENG_MATH_CHAPTERS,
    'Networks, Signals & Systems': [
      'Network Theorems, Transient & Steady-State AC Analysis',
      'Two-Port Networks & Sinusoidal Resonance',
      'LTI Systems, Convolution & Fourier Analysis',
      'Laplace Transform, Z-Transform & Sampling Theorem',
    ],
    'Electronic Devices (EDC)': [
      'Semiconductor Physics, Carrier Transport & Continuity',
      'p-n Junction Diodes, Zener & Breakdown Mechanisms',
      'BJT, MOS Capacitor & MOSFET Physics',
    ],
    'Analog Circuits': [
      'Diode Circuits (Clippers, Clampers & Rectifiers)',
      'BJT & MOSFET Small-Signal Amplifiers',
      'Differential Amplifiers, Current Mirrors & Frequency Response',
      'Operational Amplifiers (Inverting, Non-Inverting, Filters, Oscillators)',
    ],
    'Digital Circuits': [
      'Number Systems, Boolean Algebra & K-Maps',
      'Combinational Logic (MUX, Decoders, Adders)',
      'Sequential Circuits (Flip-Flops, Counters & FSM)',
      'ADC/DAC Converters & Semiconductor Memories',
    ],
    'Control Systems': [
      'Transfer Functions & Block Diagrams',
      'Time-Domain Analysis & Routh-Hurwitz Stability',
      'Root Locus, Bode & Nyquist Plots',
      'State-Space Modeling, Controllability & Observability',
    ],
    Communications: [
      'Random Processes, PSD & Noise',
      'Analog Modulation (AM, FM, PM) & SNR',
      'Pulse Modulation (PCM, DPCM) & Sampling',
      'Digital Modulation (ASK, PSK, FSK, QAM) & BER',
      'Information Theory, Entropy & Channel Capacity',
    ],
    Electromagnetics: [
      'Maxwell Equations & Uniform Plane Waves',
      'Transmission Lines (Smith Chart, Impedance Matching)',
      'Waveguides, Optical Fibers & Antennas',
    ],
  },
  CH: {
    'General Aptitude': GATE_GENERAL_APTITUDE_CHAPTERS,
    'Engineering Mathematics': GATE_ENG_MATH_CHAPTERS,
    'Process Calculations & Thermodynamics': [
      'Material & Energy Balances (Recycle, Bypass, Purge)',
      'First & Second Laws of Thermodynamics',
      'Phase Equilibria (VLE, Raoult Law, Fugacity & Activity)',
      'Chemical Reaction Equilibria',
    ],
    'Fluid Mechanics & Mechanical Operations': [
      'Fluid Statics, Continuity & Bernoulli Equation',
      'Flow Through Pipes, Packed & Fluidized Beds',
      'Pumps, Compressors & Flow Meters',
      'Size Reduction, Screening, Filtration & Sedimentation',
    ],
    'Heat Transfer': [
      'Conduction, Insulation & Critical Thickness',
      'Convection Heat Transfer Correlations',
      'Heat Exchangers (LMTD, NTU) & Evaporators',
      'Thermal Radiation',
    ],
    'Mass Transfer': [
      'Molecular Diffusion & Mass Transfer Coefficients',
      'Distillation (McCabe-Thiele & Packed Columns)',
      'Absorption, Stripping & Liquid-Liquid Extraction',
      'Humidification, Drying & Adsorption',
    ],
    'Chemical Reaction Engineering': [
      'Rate Laws, Kinetics & Temperature Dependence (Arrhenius)',
      'Ideal Reactors (Batch, CSTR, PFR) & Sizing',
      'Multiple Reactions, Selectivity & Yield',
      'Non-Ideal Flow (RTD) & Heterogeneous Catalysis',
    ],
    'Process Control & Plant Design': [
      'Laplace Transforms, First & Second-Order Dynamics',
      'Feedback Control (PID), Stability & Frequency Response',
      'Process Economics, Depreciation, Payback & NPV',
      'Chemical Process Technology (Acids, Polymers, Fertilizers, Petrochemicals)',
    ],
  },
};

const EXAM_CHAPTERS = {
  JEE_MAIN: {
    Physics: [
      'Units, Dimensions & Error Analysis',
      'Kinematics (1D & 2D Projectile Motion)',
      'Laws of Motion & Friction',
      'Work, Energy & Power',
      'System of Particles & Rotational Motion',
      'Gravitation',
      'Mechanical Properties of Solids & Fluids',
      'Thermal Properties, Thermodynamics & KTG',
      'Oscillations (SHM) & Waves',
      'Electrostatics & Gauss Law',
      'Capacitance & Dielectrics',
      'Current Electricity & Circuits',
      'Moving Charges & Magnetism',
      'Electromagnetic Induction & Alternating Current',
      'Electromagnetic Waves',
      'Ray Optics & Optical Instruments',
      'Wave Optics',
      'Dual Nature of Radiation & Matter',
      'Atoms & Nuclei',
      'Semiconductors & Electronic Devices',
    ],
    Chemistry: [
      'Some Basic Concepts of Chemistry (Mole Concept)',
      'Structure of Atom',
      'Classification of Elements & Periodicity',
      'Chemical Bonding & Molecular Structure (VSEPR & MOT)',
      'Chemical Thermodynamics & Thermochemistry',
      'Solutions & Colligative Properties',
      'Chemical & Ionic Equilibrium',
      'Redox Reactions & Electrochemistry',
      'Chemical Kinetics',
      'p-Block Elements',
      'd & f-Block Elements',
      'Coordination Compounds',
      'General Organic Chemistry (GOC) & Isomerism',
      'Hydrocarbons',
      'Haloalkanes & Haloarenes',
      'Alcohols, Phenols & Ethers',
      'Aldehydes, Ketones & Carboxylic Acids',
      'Amines & Biomolecules',
    ],
    Mathematics: [
      'Sets, Relations & Functions',
      'Complex Numbers & Quadratic Equations',
      'Matrices & Determinants',
      'Permutations & Combinations',
      'Binomial Theorem & Its Applications',
      'Sequences & Series (AP, GP, HP)',
      'Limits, Continuity & Differentiability',
      'Applications of Derivatives',
      'Indefinite & Definite Integration',
      'Differential Equations',
      'Straight Lines & Circles',
      'Conic Sections (Parabola, Ellipse, Hyperbola)',
      'Vector Algebra',
      'Three-Dimensional Geometry',
      'Probability & Statistics',
      'Trigonometry',
    ],
  },
  JEE_ADV: {
    Physics: [
      'Units, Measurements & Experimental Physics',
      'Kinematics & Relative Motion',
      'Newtonian Mechanics & Friction',
      'Work, Energy & Conservation Laws',
      'Rigid Body Dynamics & Rolling Motion',
      'Gravitation & Orbital Mechanics',
      'Fluid Mechanics, Surface Tension & Elasticity',
      'Thermodynamics, KTG & Heat Transfer',
      'SHM, Mechanical Waves & Sound',
      'Electrostatics, Potential & Capacitance',
      'Current Electricity & RC Circuits',
      'Magnetostatics, EMI & Alternating Current',
      'Ray Optics & Wave Optics',
      'Modern Physics (Photoelectric, Bohr Model, Nuclear)',
    ],
    Chemistry: [
      'Stoichiometry & Gaseous/Liquid Solutions',
      'Atomic Structure & Quantum Numbers',
      'Chemical Bonding & Coordination Chemistry',
      'Thermodynamics, Electrochemistry & Kinetics',
      'Ionic & Chemical Equilibrium',
      'Inorganic Chemistry (s, p, d, f-Blocks & Metallurgy)',
      'Qualitative Salt Analysis',
      'Organic Reaction Mechanisms & Stereochemistry',
      'Hydrocarbons, Oxygen & Nitrogen Functional Groups',
      'Biomolecules & Practical Organic Chemistry',
    ],
    Mathematics: [
      'Quadratic Equations & Complex Numbers',
      'Matrices, Determinants & Linear Systems',
      'Permutations, Combinations & Binomial Theorem',
      'Probability & Bayes Theorem',
      'Differential Calculus (Limits, Continuity, Maxima-Minima)',
      'Integral Calculus & Area Under Curves',
      'Differential Equations',
      'Coordinate Geometry (Lines, Circles & Conics)',
      'Vectors & 3D Geometry',
      'Trigonometric Equations & Properties of Triangles',
    ],
  },
  NEET: {
    Physics: [
      'Physical World, Units & Measurements',
      'Motion in a Straight Line & Plane',
      'Laws of Motion & Friction',
      'Work, Energy & Power',
      'Rotational Motion & Gravitation',
      'Properties of Bulk Matter & Thermodynamics',
      'Kinetic Theory, Oscillations & Waves',
      'Electrostatics & Capacitance',
      'Current Electricity',
      'Magnetic Effects of Current & Magnetism',
      'Electromagnetic Induction & AC',
      'Ray Optics & Wave Optics',
      'Dual Nature, Atoms, Nuclei & Semiconductors',
    ],
    Chemistry: [
      'Mole Concept & Atomic Structure',
      'Periodicity & Chemical Bonding',
      'Thermodynamics & Equilibrium',
      'Redox, Electrochemistry & Chemical Kinetics',
      'Solutions & Colligative Properties',
      'p-Block, d-Block & Coordination Compounds',
      'GOC, Isomerism & Hydrocarbons',
      'Haloalkanes, Alcohols, Phenols & Ethers',
      'Carbonyls, Carboxylic Acids, Amines & Biomolecules',
    ],
    'Biology (Botany)': [
      'The Living World & Biological Classification',
      'Plant Kingdom',
      'Morphology & Anatomy of Flowering Plants',
      'Cell: The Unit of Life & Cell Cycle/Division',
      'Photosynthesis in Higher Plants (C3 & C4 Pathways)',
      'Respiration in Plants & Plant Growth Regulators',
      'Sexual Reproduction in Flowering Plants',
      'Biotechnology: Principles, Processes & Applications',
      'Organisms, Populations, Ecosystem & Biodiversity',
    ],
    'Biology (Zoology)': [
      'Animal Kingdom & Structural Organisation in Animals',
      'Biomolecules',
      'Breathing, Body Fluids & Circulation (ECG)',
      'Excretory Products & Locomotion/Movement',
      'Neural Control & Chemical Coordination',
      'Human Reproduction & Reproductive Health',
      'Principles of Inheritance & Molecular Basis of Inheritance (DNA)',
      'Evolution, Human Health & Disease',
    ],
  },
  CAT: {
    VARC: [
      'Reading Comprehension (Inference, Main Idea & Tone)',
      'Para Jumbles (TITA & MCQ)',
      'Para Summary & Essence',
      'Odd Sentence Out',
      'Critical Reasoning & Sentence Completion',
    ],
    DILR: [
      'Linear & Circular Seating Arrangements',
      'Scheduling, Matrix & Grid Puzzles',
      'Venn Diagrams & Set Theory (3-Set & 4-Set)',
      'Games, Tournaments & Knockouts',
      'Data Interpretation (Tables, Bar, Line & Pie Charts)',
      'Routes, Networks & Quant-Based Reasoning',
    ],
    QA: [
      'Number System (Remainders, Factors, Base Systems)',
      'Percentages, Profit, Loss & Discount',
      'Simple & Compound Interest',
      'Ratio, Proportion, Averages, Mixtures & Alligation',
      'Time, Speed & Distance (Boats, Trains, Races)',
      'Time, Work, Pipes & Cisterns',
      'Linear, Quadratic Equations & Inequalities',
      'Logarithms, Exponents, Functions & Graphs',
      'Sequences & Series (AP, GP)',
      'Geometry (Triangles, Circles, Polygons) & Mensuration',
      'Permutations, Combinations & Probability',
    ],
  },
  MAT: {
    'Language Comprehension': [
      'Reading Comprehension Passages',
      'Synonyms, Antonyms & Idioms',
      'Sentence Correction & Grammar',
      'Para Jumbles & Fill in the Blanks',
    ],
    'Mathematical Skills': [
      'Percentages, Profit & Loss',
      'Ratio, Proportion & Averages',
      'Time, Speed, Distance & Time-Work',
      'Simple/Compound Interest & Partnership',
      'Algebra, Mensuration & Probability',
    ],
    'Data Analysis & Sufficiency': [
      'Tables, Bar Graphs & Pie Charts',
      'Data Sufficiency (2-Statement Logic)',
      'Data Comparison & Caselets',
    ],
    'Intelligence & Critical Reasoning': [
      'Blood Relations, Direction Sense & Coding-Decoding',
      'Syllogisms, Statement-Conclusion & Assumptions',
      'Series, Analogies & Seating Arrangements',
    ],
    'Economic & Business Environment': [
      'Indian Economy, RBI & Fiscal Policy',
      'Corporate Affairs, Brands & Mergers',
      'Static GK, Awards & International Organizations',
    ],
  },
  XAT: {
    VALR: [
      'Reading Comprehension (Philosophical, Abstract & Poems)',
      'Critical Reasoning & Assumption Identification',
      'Grammar, Vocabulary & Para Jumbles',
    ],
    'Decision Making': [
      'Ethical & Moral Stakeholder Dilemmas',
      'Human Resource & Workplace Conflict Resolution',
      'Business Strategy, Pricing & Trade-Offs',
      'Quantitative & Operations Caselets',
    ],
    QADI: [
      'Arithmetic (Percentages, TSD, Time & Work, Mixtures)',
      'Algebra, Functions, Inequalities & Series',
      'Geometry, Mensuration & Coordinate Geometry',
      'Probability, Combinatorics & Data Interpretation Charts',
    ],
    'General Knowledge': [
      'Business, Economy & Financial Markets',
      'Polity, Constitution & Global Affairs',
      'Science, History, Geography & Awards',
    ],
  },
};

function getSubjectsForExamBranch(exam, branch) {
  if (exam === 'GATE') {
    const branchMap = GATE_SUBJECTS_BY_BRANCH[branch] || GATE_SUBJECTS_BY_BRANCH.CS;
    return Object.keys(branchMap);
  }
  const examMap = EXAM_CHAPTERS[exam] || EXAM_CHAPTERS.JEE_MAIN;
  if (branch && branch !== 'ALL' && branch !== 'General' && examMap[branch]) {
    return [branch];
  }
  return Object.keys(examMap);
}

function getChaptersForSelection(exam, branch, subject) {
  if (exam === 'GATE') {
    const branchMap = GATE_SUBJECTS_BY_BRANCH[branch] || GATE_SUBJECTS_BY_BRANCH.CS;
    if (subject && subject !== 'ALL' && branchMap[subject]) {
      return branchMap[subject];
    }
    return Object.values(branchMap).flat();
  }
  const examMap = EXAM_CHAPTERS[exam] || EXAM_CHAPTERS.JEE_MAIN;
  if (subject && subject !== 'ALL' && examMap[subject]) {
    return examMap[subject];
  }
  if (branch && branch !== 'ALL' && branch !== 'General' && examMap[branch]) {
    return examMap[branch];
  }
  return Object.values(examMap).flat();
}

module.exports = {
  GATE_SUBJECTS_BY_BRANCH,
  EXAM_CHAPTERS,
  getSubjectsForExamBranch,
  getChaptersForSelection,
};
