/**
 * Strictly domain-scoped Knowledge Base covering JEE Main/Adv, NEET UG,
 * GATE (CS, DA, ME, CE, EE, EC, CH), and CAT/MAT/XAT.
 * Every entry declares `exams`, `branches`, and `subject` so GATE CS never
 * leaks Physics Thermodynamics, and Physics never leaks Digital Logic.
 */

const KNOWLEDGE_ENTRIES = [
  // ================= GATE CS & EC/EE DIGITAL LOGIC (FLIP-FLOPS!) =================
  {
    id: 'gate_digital_flipflops',
    exams: ['GATE'],
    branches: ['CS', 'EC', 'EE'],
    subject: 'Digital Logic',
    keywords: [
      'flip flop', 'flip-flop', 'flip flops', 'flip-flops', 'sequential circuit',
      'latch', 'sr flip', 'jk flip', 'd flip', 't flip', 'counter', 'register',
      'characteristic equation', 'excitation table', 'race around', 'master slave',
    ],
    title: 'Digital Logic: Flip-Flops, Latches, Counters & Sequential Circuits',
    intuition:
      'A combinational circuit forgets its past the moment inputs change; a **Flip-Flop** is a 1-bit memory cell triggered only at a clock edge (rising or falling) so the whole digital system marches in lockstep. SR sets/resets (forbids $S=R=1$), D simply copies input ($Q_{n+1}=D$), T toggles when $T=1$, and JK fixes SR’s forbidden state by toggling when $J=K=1$.',
    coreConcepts: [
      '**SR Flip-Flop:** $S=1, R=0 \\to Q=1$ (Set); $S=0, R=1 \\to Q=0$ (Reset); $S=0, R=0 \\to$ Hold ($Q_n$); $S=1, R=1 \\to$ Invalid/Indeterminate.',
      '**JK Flip-Flop:** Fixes SR invalid state: $J=1, K=1$ toggles ($\\overline{Q_n}$). Suffers from **Race-Around Condition** in level-triggered JK when $J=K=1$ and clock pulse width $t_p > t_{pd}$; solved by **Edge-Triggering** or **Master-Slave JK**.',
      '**D (Delay / Data) Flip-Flop:** $Q_{n+1} = D$ (captures input on clock edge; built from SR with $R = \\overline{S}$; used in shift registers and data latches).',
      '**T (Toggle) Flip-Flop:** $Q_{n+1} = T \\oplus Q_n$ (built by tying $J=K=T$; divides clock frequency by $2$ when $T=1$).',
      '**Counters:** A MOD-$N$ counter requires $n = \\lceil \\log_2 N \\rceil$ flip-flops. Asynchronous (ripple) counter propagation delay $= n \\cdot t_{pd}$; Synchronous counter delay $= 1 \\cdot t_{pd}$ (+ combinational gate delay).',
    ],
    formulas: [
      '**Characteristic Equations ($Q_{n+1}$):**',
      'SR: $Q_{n+1} = S + \\overline{R}Q_n$ (with constraint $SR = 0$)',
      'JK: $Q_{n+1} = J\\overline{Q_n} + \\overline{K}Q_n$',
      'D: $Q_{n+1} = D$ | T: $Q_{n+1} = T\\overline{Q_n} + \\overline{T}Q_n = T \\oplus Q_n$',
      '**Excitation Tables ($Q_n \\to Q_{n+1}$):** D: $D = Q_{n+1}$ | T: $T = Q_n \\oplus Q_{n+1}$',
      'SR Excitation: $0\\to 0: (0,X)$, $0\\to 1: (1,0)$, $1\\to 0: (0,1)$, $1\\to 1: (X,0)$',
      'JK Excitation: $0\\to 0: (0,X)$, $0\\to 1: (1,X)$, $1\\to 0: (X,1)$, $1\\to 1: (X,0)$',
      'Minimum Flip-Flops for MOD-$N$ counter: $n = \\lceil \\log_2 N \\rceil$; Max clock frequency $f_{\\max} \\le \\frac{1}{t_{cq} + t_{\\text{comb}} + t_{\\text{setup}}}$',
    ],
    workedExample:
      'A MOD-$10$ (decade) ripple counter uses $n = \\lceil \\log_2 10 \\rceil = 4$ flip-flops (giving $2^4 = 16$ total states, $6$ unused states). If each flip-flop has $t_{pd} = 15\\text{ ns}$, worst-case ripple delay $= 4 \\times 15 = 60\\text{ ns}$, so $f_{\\max} = \\frac{1}{60\\text{ ns}} \\approx 16.67\\text{ MHz}$.',
    traps: [
      'Do NOT confuse **Characteristic Table/Equation** (finds $Q_{n+1}$ from inputs + $Q_n$) with **Excitation Table** (finds required inputs from $Q_n \\to Q_{n+1}$ transition during counter design).',
      'In a ripple counter, $n$ T-flip-flops with $T=1$ divide input clock frequency by $2^n$; a $4$-bit ripple counter with $16\\text{ MHz}$ input outputs $1\\text{ MHz}$ at MSB.',
      'Hold-time violations cannot be fixed by slowing down the clock frequency; they require adding buffer delay on the data path.',
    ],
  },
  {
    id: 'gate_digital_combinational',
    exams: ['GATE'],
    branches: ['CS', 'EC', 'EE'],
    subject: 'Digital Logic',
    keywords: [
      'boolean algebra', 'logic gates', 'k-map', 'karnaugh', 'multiplexer', 'mux',
      'decoder', 'adder', 'minterm', 'maxterm', 'two complement', 'ieee 754', 'number representation',
    ],
    title: 'Digital Logic: Boolean Algebra, K-Maps & Combinational Circuits',
    intuition:
      'Every combinational circuit is a stateless lookup table: outputs depend ONLY on current inputs. A $2^n:1$ Multiplexer can implement ANY $n$-variable Boolean function directly by wiring minterm truth values (or $n+1$ variables using the last variable on inputs $0, 1, A, \\overline{A}$).',
    coreConcepts: [
      '**Universal Gates:** NAND and NOR can each realize AND, OR, NOT, XOR, XNOR (XOR takes 4 NAND gates or 5 NOR gates).',
      '**K-Map Grouping:** Group adjacent 1s (SOP) or 0s (POS) in powers of $2$ ($1, 2, 4, 8$) to eliminate variables.',
      '**2’s Complement Range ($n$ bits):** $-2^{n-1}$ to $+(2^{n-1} - 1)$; overflow occurs if carry-in $\\ne$ carry-out of MSB.',
    ],
    formulas: [
      'De Morgan: $\\overline{A + B} = \\overline{A}\\cdot\\overline{B}, \\quad \\overline{A\\cdot B} = \\overline{A} + \\overline{B}$',
      'Consensus Theorem: $AB + \\overline{A}C + BC = AB + \\overline{A}C$',
      'Full Adder: $S = A \\oplus B \\oplus C_{\\text{in}}, \\quad C_{\\text{out}} = AB + C_{\\text{in}}(A \\oplus B)$',
      '$2^k:1$ MUX needs $k$ select lines; $n$-to-$2^n$ Decoder generates all $2^n$ minterms.',
    ],
    workedExample:
      'Minimum NAND gates needed to implement $f(A, B) = A \\oplus B$: $4$ two-input NAND gates.',
    traps: [
      'Essential Prime Implicants must always be included in a minimal SOP; redundant prime implicants are omitted.',
    ],
  },

  // ================= GATE CS CORE SUBJECTS =================
  {
    id: 'gate_cs_algorithms',
    exams: ['GATE'],
    branches: ['CS', 'DA'],
    subject: 'Algorithms',
    keywords: [
      'master theorem', 'recurrence', 'algorithm', 'asymptotic', 'big o', 'theta', 'omega',
      'sorting', 'quicksort', 'mergesort', 'heapsort', 'greedy', 'huffman', 'kruskal', 'prim',
      'dijkstra', 'bellman', 'floyd', 'dynamic programming', 'knapsack', 'lcs', 'np complete',
    ],
    title: 'Algorithms: Recurrences, Master Theorem, Greedy, DP & Graphs',
    intuition:
      'Master Theorem is a tug-of-war between branching work at the leaves ($n^{\\log_b a}$) and combine work at the root ($f(n)$): whichever grows faster wins; if they tie, you pay an extra $\\log n$ factor.',
    coreConcepts: [
      '**Extended Master Theorem ($T(n) = aT(n/b) + \\Theta(n^k \\log^p n)$):** Compare $\\log_b a$ vs $k$. At tie ($\\log_b a = k, p \\ge 0$), $T(n) = \\Theta(n^k \\log^{p+1} n)$.',
      '**Graph Shortest Paths:** Dijkstra (greedy, non-negative weights, $O((V+E)\\log V)$); Bellman-Ford (handles negative edges, $O(VE)$); Floyd-Warshall (all-pairs, DP, $O(V^3)$).',
      '**Spanning Trees:** Connected graph with $V$ vertices and $E$ edges has $V-1$ edges in every spanning tree (remove $E - V + 1$ edges).',
    ],
    formulas: [
      'Master Theorem Tie: $\\log_b a = k, p \\ge 0 \\implies T(n) = \\Theta(n^k \\log^{p+1} n)$',
      'QuickSort: Avg $\\Theta(n\\log n)$, Worst $\\Theta(n^2)$ | MergeSort: Always $\\Theta(n\\log n)$',
      'Comparison sorting lower bound: $\\Omega(n\\log n)$',
    ],
    workedExample:
      'For $T(n) = 2T(n/2) + n\\log n$: $a=2, b=2 \\implies n^{\\log_2 2} = n$. Here $k=1, p=1$ (tie!), so $T(n) = \\Theta(n\\log^2 n)$.',
    traps: [
      'Master Theorem does NOT apply directly if $a$ is not constant, or $f(n)$ is not polynomially larger/smaller (e.g. $T(n) = 2T(n/2) + n/\\log n \\implies \\Theta(n\\log\\log n)$).',
    ],
  },
  {
    id: 'gate_cs_os_coa',
    exams: ['GATE'],
    branches: ['CS'],
    subject: 'Operating System',
    keywords: [
      'operating system', 'cpu scheduling', 'round robin', 'sjf', 'fcfs', 'semaphore', 'deadlock',
      'banker', 'paging', 'tlb', 'page fault', 'belady', 'virtual memory', 'pipelining', 'cache', 'coa',
    ],
    title: 'Operating Systems & COA: Scheduling, Paging, TLB & Pipelining',
    intuition:
      'Virtual memory lets processes believe they have contiguous RAM via page tables, while the TLB acts as a fast address-translation cache. Pipelining overlaps instruction stages so throughput approaches 1 instruction per clock cycle.',
    coreConcepts: [
      '**CPU Scheduling:** SJF/SRTF minimizes average waiting time; Round Robin guarantees fairness via time quantum $q$.',
      '**Deadlock Conditions:** Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait (all 4 needed).',
      '**Paging & TLB:** Effective Memory Access Time $\\text{EMAT} = h(t_{\\text{TLB}} + t_m) + (1-h)(t_{\\text{TLB}} + 2t_m)$ for a 1-level page table.',
      '**Pipelining Speedup:** $S = \\frac{k \\cdot t_{\\text{non-pipe}}}{t_{\\text{pipe}}}$ where $t_{\\text{pipe}} = \\max(\\text{stage delays}) + t_{\\text{latch}}$.',
    ],
    formulas: [
      'Page Table Entries $= \\frac{2^{\\text{VAS}}}{\\text{Page Size}}$, Page Offset bits $= \\log_2(\\text{Page Size})$',
      'EMAT (1-level): $h(t_{\\text{TLB}} + t_m) + (1-h)(t_{\\text{TLB}} + 2t_m)$',
      'Safe max resources without deadlock for $P$ processes each needing $k$ units: $R_{\\min} = P(k - 1) + 1$',
    ],
    workedExample:
      'If 3 processes each need 4 tape drives, max drives that can still deadlock is $3\\times(4-1) = 9$, so $9 + 1 = 10$ drives guarantee deadlock freedom.',
    traps: [
      'Belady’s Anomaly (more frames causing more page faults) can happen in FIFO, NEVER in LRU or Optimal.',
    ],
  },
  {
    id: 'gate_cs_dbms_cn_toc',
    exams: ['GATE'],
    branches: ['CS'],
    subject: 'Databases & Computer Networks & TOC',
    keywords: [
      'dbms', 'database', 'normalization', 'bcnf', '3nf', '2nf', 'functional dependency',
      'serializability', 'b+ tree', 'sql', 'relational algebra', 'network', 'cidr', 'subnet',
      'ipv4', 'tcp', 'sliding window', 'stop and wait', 'automata', 'dfa', 'nfa', 'turing',
      'compiler', 'parsing', 'll(1)', 'lr(0)', 'slr', 'lalr',
    ],
    title: 'GATE CS: DBMS, Computer Networks, TOC & Compiler Design',
    intuition:
      'In DBMS, normalization eliminates update anomalies by making every non-trivial dependency depend strictly on a superkey (BCNF). In Networks, CIDR `/p` fixes $p$ network bits and leaves $32-p$ host bits. In TOC, DFAs have finite memory so they cannot count unbounded $a^n b^n$.',
    coreConcepts: [
      '**Normal Forms:** 2NF eliminates partial dependency on a candidate key; 3NF eliminates transitive dependency ($X \\to A$ needs $X$ superkey or $A$ prime); BCNF requires $X$ to be a superkey for every non-trivial $X \\to Y$.',
      '**Conflict Serializability:** Build precedence graph; schedule is conflict-serializable iff the graph is acyclic.',
      '**TCP & Flow Control:** Sliding window efficiency $\\eta = \\frac{W}{1 + 2a}$ where $a = \\frac{T_{\\text{prop}}}{T_{\\text{trans}}}$.',
      '**Parser Power Hierarchy:** $\\text{LL}(1) \\subset \\text{LR}(0) \\subset \\text{SLR}(1) \\subset \\text{LALR}(1) \\subset \\text{CLR}(1)$.',
    ],
    formulas: [
      'Usable IPv4 hosts in `/p`: $2^{32-p} - 2$',
      'Stop-and-Wait Efficiency: $\\eta = \\frac{1}{1 + 2a}, \\quad a = \\frac{d/v}{L/B}$',
      'Every lossless-join + dependency-preserving decomposition is ALWAYS achievable up to 3NF (not always BCNF).',
    ],
    workedExample:
      'In a `/26` IPv4 subnet, host bits $= 32 - 26 = 6$, so usable host addresses $= 2^6 - 2 = 62$.',
    traps: [
      'BCNF is always lossless-join achievable, but NOT always dependency-preserving!',
    ],
  },

  // ================= GATE DA =================
  {
    id: 'gate_da_ml_ai',
    exams: ['GATE'],
    branches: ['DA'],
    subject: 'Machine Learning & AI',
    keywords: [
      'machine learning', 'data science', 'pca', 'svd', 'f1', 'precision', 'recall', 'confusion',
      'regression', 'ridge', 'lasso', 'svm', 'gradient', 'clustering', 'k-means', 'artificial intelligence',
      'search', 'minimax', 'alpha-beta', 'bayesian network',
    ],
    title: 'GATE DA: Machine Learning, PCA, Probability & AI',
    intuition:
      'PCA rotates your coordinate axes to align with the directions of maximum data variance (top-$k$ eigenvectors of covariance $\\Sigma = \\frac{1}{n}X^T X$). $F_1$-score takes the harmonic mean of Precision and Recall so a model cannot cheat by predicting all positive.',
    coreConcepts: [
      '**PCA & Spectral Theorem:** Top-$k$ principal components are orthonormal eigenvectors of $\\Sigma$ with largest eigenvalues; $\\text{rank}(\\Sigma) =$ number of strictly positive eigenvalues.',
      '**Classification Metrics:** $F_1 = \\frac{2PR}{P+R} = \\frac{2\\text{TP}}{2\\text{TP}+\\text{FP}+\\text{FN}}$.',
      '**Bias-Variance Trade-off:** High-capacity models have low bias and high variance (overfitting); L2 (Ridge) shrinks weights smoothly, L1 (Lasso) induces sparsity.',
    ],
    formulas: [
      '$\\text{Precision} = \\frac{\\text{TP}}{\\text{TP}+\\text{FP}}, \\quad \\text{Recall} = \\frac{\\text{TP}}{\\text{TP}+\\text{FN}}, \\quad F_1 = \\frac{2PR}{P+R}$',
      '$\\Sigma = \\frac{1}{n}X^T X \\succeq 0$ (all eigenvalues $\\lambda_i \\ge 0$)',
      'Gradient Descent: $\\theta_{t+1} = \\theta_t - \\eta \\nabla_\\theta J(\\theta_t)$',
    ],
    workedExample:
      'If $\\Sigma \\in \\mathbb{R}^{6\\times 6}$ has rank $4$, it has $4$ strictly positive eigenvalues and $6 - 4 = 2$ zero eigenvalues.',
    traps: [
      'Always mean-center $X$ before computing $\\Sigma = \\frac{1}{n}X^T X$ for PCA.',
    ],
  },

  // ================= GATE CORE (ME, CE, EE, EC, CH) =================
  {
    id: 'gate_me_thermo_fluid',
    exams: ['GATE'],
    branches: ['ME'],
    subject: 'Thermodynamics & Fluid Mechanics',
    keywords: ['otto', 'diesel', 'rankine', 'brayton', 'thermo', 'entropy', 'exergy', 'fluid', 'bernoulli', 'darcy', 'conduction', 'heat transfer', 'lmtd', 'som', 'vibration', 'casting', 'machining'],
    title: 'GATE ME: Thermodynamics, Cycles, Fluid Mechanics & Heat Transfer',
    intuition:
      'Air-standard cycles compress air by ratio $r$, add heat, and expand it to do work. Higher compression ratio $r$ boosts Otto efficiency $\\eta = 1 - r^{1-\\gamma}$ directly.',
    coreConcepts: [
      '**Otto vs Diesel:** For the same compression ratio $r$, $\\eta_{\\text{Otto}} > \\eta_{\\text{Diesel}}$.',
      '**Fluid Flow:** Laminar pipe flow ($Re < 2000$) has friction factor $f = 64/Re$ (Darcy) and parabolic velocity profile ($v_{\\max} = 2 v_{\\text{avg}}$).',
      '**Heat Transfer:** Lumped capacitance applies when Biot number $Bi = \\frac{hL_c}{k} < 0.1$.',
    ],
    formulas: [
      '$\\eta_{\\text{Otto}} = 1 - \\frac{1}{r^{\\gamma-1}}, \\quad \\eta_{\\text{Brayton}} = 1 - \\frac{1}{r_p^{(\\gamma-1)/\\gamma}}$',
      'Critical radius of insulation: $r_c = \\frac{k}{h}$ (cylinder), $r_c = \\frac{2k}{h}$ (sphere)',
    ],
    workedExample:
      'For Otto cycle ($r=8, \\gamma=1.4$), $\\eta = 1 - 8^{-0.4} \\approx 56.5\\%$.',
    traps: [
      'Distinguish Darcy friction factor $f = 64/Re$ from Fanning friction factor $C_f = 16/Re$ ($f = 4C_f$).',
    ],
  },
  {
    id: 'gate_ce_struct_geotech',
    exams: ['GATE'],
    branches: ['CE'],
    subject: 'Structural & Geotechnical Engineering',
    keywords: ['beam', 'bending', 'shear force', 'sfd', 'bmd', 'truss', 'rcc', 'steel', 'soil', 'void ratio', 'porosity', 'terzaghi', 'consolidation', 'bod', 'cod', 'highway', 'superelevation', 'surveying'],
    title: 'GATE CE: Structural Analysis, Soil Mechanics, Environmental & Highway',
    intuition:
      'Bending moment is the area under the shear force diagram; soil mechanics tracks solid-water-air ratios using void ratio $e = V_v / V_s$ and porosity $n = V_v / V$.',
    coreConcepts: [
      '**Beams:** Simply supported beam with UDL $w$ has $M_{\\max} = wL^2/8$ at midspan; cantilever with point load $P$ at tip has $M_{\\max} = PL$ at fixed end.',
      '**Three-Phase Soil Relations:** $n = \\frac{e}{1+e}$, $e = \\frac{n}{1-n}$, $S\\cdot e = w\\cdot G_s$.',
      '**Environmental:** $\\text{BOD}_t = L_0(1 - e^{-k_e t})$.',
    ],
    formulas: [
      '$M_{\\max, \\text{SSB-UDL}} = \\frac{wL^2}{8}, \\quad n = \\frac{e}{1+e}, \\quad S\\cdot e = w\\cdot G_s$',
      'Superelevation: $e + f = \\frac{v^2}{gR} = \\frac{V_{\\text{kmph}}^2}{127R}$',
    ],
    workedExample:
      'Soil with void ratio $e = 0.6$ has porosity $n = \\frac{0.6}{1 + 0.6} = 0.375$ ($37.5\\%$).',
    traps: [
      'Void ratio $e$ can exceed $1.0$, whereas porosity $n$ is always strictly between $0$ and $1$.',
    ],
  },
  {
    id: 'gate_ee_ec_signals_control',
    exams: ['GATE'],
    branches: ['EE', 'EC'],
    subject: 'Control Systems, Circuits, Signals & Communications',
    keywords: ['control', 'routh', 'root locus', 'bode', 'nyquist', 'sampling', 'signal', 'fourier', 'laplace', 'z-transform', 'mosfet', 'bjt', 'op-amp', 'modulation', 'power system', 'transformer', 'induction motor', 'chopper', 'rectifier'],
    title: 'GATE EE / EC: Control Systems, Signals, Sampling & Power/Analog',
    intuition:
      'A linear system is stable iff all characteristic poles lie strictly in the left half of the $s$-plane (no sign changes in Routh’s first column). To reconstruct a bandlimited signal without aliasing, sample faster than twice its highest frequency.',
    coreConcepts: [
      '**Routh-Hurwitz:** For $s^3 + a_2 s^2 + a_1 s + K = 0$, stability requires $a_2, a_1, K > 0$ and $a_2 a_1 > K$.',
      '**Nyquist Sampling:** Minimum sampling frequency $f_s = 2f_{\\max}$ (where $f_{\\max}$ is highest frequency in Hz).',
      '**Power Electronics / Machines:** Buck converter $V_o = D V_s$; Boost converter $V_o = \\frac{V_s}{1-D}$; Induction motor slip $s = \\frac{N_s - N_r}{N_s}$.',
    ],
    formulas: [
      'Routh stability (3rd order): $0 < K < a_2 a_1$ | Nyquist Rate: $f_s \\ge 2f_{\\max}$',
      'Shannon Capacity: $C = B \\log_2(1 + \\text{SNR})$',
      'Transformer efficiency max when Copper Loss $= $ Core Loss ($I^2 R = P_i$)',
    ],
    workedExample:
      'For $x(t) = \\cos(2000\\pi t) + 3\\sin(5000\\pi t)$, $f_1 = 1\\text{ kHz}$ and $f_2 = 2.5\\text{ kHz}$, so $f_s = 2\\times 2.5 = 5\\text{ kHz}$.',
    traps: [
      'Convert angular frequency $\\omega = 2\\pi f$ carefully: $5000\\pi t$ means $f = 2500\\text{ Hz}$, NOT $5000\\text{ Hz}$!',
    ],
  },
  {
    id: 'gate_ch_cre_transfer',
    exams: ['GATE'],
    branches: ['CH'],
    subject: 'Chemical Reaction Engineering & Transport',
    keywords: ['reaction', 'cstr', 'pfr', 'batch', 'damkohler', 'arrhenius', 'distillation', 'mccabe', 'mass transfer', 'heat exchanger', 'lmtd', 'raoult', 'fugacity'],
    title: 'GATE CH: Reaction Engineering (CSTR/PFR), Mass & Heat Transfer',
    intuition:
      'A CSTR immediately dilutes incoming reactants down to the exit concentration, so for positive-order reactions it needs a larger volume than a PFR for the same conversion.',
    coreConcepts: [
      '**Ideal Reactors (1st order):** $X_{\\text{CSTR}} = \\frac{k\\tau}{1 + k\\tau}$; $X_{\\text{PFR}} = 1 - e^{-k\\tau}$.',
      '**VLE & Raoult’s Law:** $y_i P = x_i P_i^{\\text{sat}}$ for ideal mixtures.',
      '**Mass Transfer:** McCabe-Thiele steps off equilibrium stages between operating lines and $y$-$x$ curve.',
    ],
    formulas: [
      '$Da = k\\tau, \\quad X_{\\text{CSTR}} = \\frac{Da}{1+Da}, \\quad X_{\\text{PFR}} = 1 - e^{-Da}$',
      '$\\text{LMTD} = \\frac{\\Delta T_1 - \\Delta T_2}{\\ln(\\Delta T_1 / \\Delta T_2)}$',
    ],
    workedExample:
      'First-order liquid reaction ($k=0.2\\text{ min}^{-1}$) in CSTR with $\\tau=5\\text{ min}$ gives $Da=1 \\implies X_A = \\frac{1}{1+1} = 50\\%$.',
    traps: [
      'For zero-order reactions, CSTR and PFR require identical volume for the same conversion.',
    ],
  },

  // ================= JEE / NEET PHYSICS =================
  {
    id: 'physics_electrostatics',
    exams: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
    branches: ['Physics'],
    subject: 'Physics',
    keywords: ['electrostatic', 'gauss', 'coulomb', 'electric field', 'potential', 'dipole', 'flux', 'capacit', 'dielectric'],
    title: 'Electrostatics, Gauss Law & Capacitance',
    intuition:
      'Electric charge creates a potential hill $V$ and field slope $\\vec{E} = -\\nabla V$. Gauss’s law counts net field lines poking out of a closed surface ($\\Phi = q_{\\text{enc}}/\\varepsilon_0$), while a capacitor stores charge $Q = CV$ whose energy jumps $K$ times when a dielectric is inserted with battery connected.',
    coreConcepts: [
      '**Gauss’s Law:** $\\Phi_E = \\oint \\vec{E}\\cdot d\\vec{A} = q_{\\text{enc}}/\\varepsilon_0$ depends ONLY on enclosed charge.',
      '**Dielectric in Capacitor:** Battery connected ($V$ const) $\\implies U\' = KU$; Battery disconnected ($Q$ const) $\\implies U\' = U/K$.',
      '**Electric Dipole:** $E_{\\text{axial}} = 2kp/r^3$, $E_{\\text{eq}} = kp/r^3$, torque $\\vec{\\tau} = \\vec{p}\\times\\vec{E}$.',
    ],
    formulas: [
      '$F = \\frac{kq_1q_2}{r^2}, \\quad V = \\frac{kq}{r}, \\quad \\Phi_E = \\frac{q_{\\text{enc}}}{\\varepsilon_0}$',
      '$C = \\frac{\\varepsilon_0 A}{d}, \\quad U = \\frac{1}{2}CV^2 = \\frac{Q^2}{2C}$',
    ],
    workedExample:
      'A capacitor charged to $V$ stays connected while dielectric $K=4$ is inserted: $V$ stays fixed and $C\'=4C$, so $U_f/U_i = 4:1$.',
    traps: [
      '$E=0$ does not mean $V=0$ (e.g. inside a charged hollow conducting sphere, $E=0$ but $V = kQ/R$).',
    ],
  },
  {
    id: 'physics_mechanics_rotation',
    exams: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
    branches: ['Physics'],
    subject: 'Physics',
    keywords: ['rotation', 'moment of inertia', 'rolling', 'torque', 'angular momentum', 'kinematic', 'projectile', 'newton', 'friction', 'work', 'energy', 'gravitation'],
    title: 'Mechanics, Rotational Dynamics & Rolling Motion',
    intuition:
      'Rotational dynamics mirrors linear mechanics: $m \\leftrightarrow I$, $v \\leftrightarrow \\omega$, $F \\leftrightarrow \\tau$. In pure rolling ($v = \\omega R$), static friction does zero net work.',
    coreConcepts: [
      '**Parallel & Perpendicular Axis Theorems:** $I = I_{\\text{cm}} + Md^2$; $I_z = I_x + I_y$ (2D lamina only).',
      '**Pure Rolling:** $K_{\\text{total}} = \\frac{1}{2}Mv^2(1 + \\frac{I}{MR^2})$.',
    ],
    formulas: [
      '$I_{\\text{ring}} = MR^2, \\quad I_{\\text{disc}} = \\frac{1}{2}MR^2, \\quad I_{\\text{solid sphere}} = \\frac{2}{5}MR^2$',
      '$R = \\frac{u^2\\sin 2\\theta}{g}, \\quad H_{\\max} = \\frac{u^2\\sin^2\\theta}{2g}$',
    ],
    workedExample:
      'For a solid sphere rolling without slipping, rotational KE fraction is $\\frac{2/5}{1 + 2/5} = \\frac{2}{7}$.',
    traps: [
      'Perpendicular axis theorem applies ONLY to flat 2D planar bodies.',
    ],
  },
  {
    id: 'physics_circuits_optics',
    exams: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
    branches: ['Physics'],
    subject: 'Physics',
    keywords: ['current', 'circuit', 'resistor', 'ohm', 'kirchhoff', 'wheatstone', 'optic', 'lens', 'mirror', 'refraction', 'slit', 'ydse', 'interference', 'diffraction', 'wave'],
    title: 'Current Electricity & Ray / Wave Optics',
    intuition:
      'Kirchhoff’s junction rule conserves charge and loop rule conserves energy. In optics, thin lenses obey $\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ and YDSE bright fringes repeat every $\\beta = \\frac{\\lambda D}{d}$.',
    coreConcepts: [
      '**Wheatstone Bridge:** Balanced when $R_1/R_2 = R_3/R_4$.',
      '**YDSE:** Path difference $d\\sin\\theta = n\\lambda$ for maxima, $(n-1/2)\\lambda$ for minima.',
    ],
    formulas: [
      '$\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}\\text{ (Lens)}, \\quad \\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}\\text{ (Mirror)}, \\quad \\beta = \\frac{\\lambda D}{d}$',
      '$P = VI = I^2R = \\frac{V^2}{R}$',
    ],
    workedExample:
      'Object at $u = -30\\text{ cm}$ before convex lens $f = +15\\text{ cm}$ gives $v = +30\\text{ cm}$.',
    traps: [
      'Watch mirror ($+$) vs lens ($-$) sign conventions carefully.',
    ],
  },
  {
    id: 'physics_thermo_modern',
    exams: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
    branches: ['Physics'],
    subject: 'Physics',
    keywords: ['thermo', 'carnot', 'entropy', 'ktg', 'ideal gas', 'bohr', 'atom', 'nuclei', 'photoelectric', 'dual nature', 'semiconductor', 'diode'],
    title: 'Thermodynamics, KTG & Modern Physics',
    intuition:
      'Thermodynamics balances heat $\\Delta Q$, internal energy $\\Delta U$, and work $W$. Modern physics quantizes light into photons ($E = h\\nu$) and atomic energy levels ($E_n \\propto -Z^2/n^2$).',
    coreConcepts: [
      '**First Law:** $\\Delta Q = \\Delta U + W$; $\\Delta U = nC_V\\Delta T$ for all ideal-gas processes.',
      '**Photoelectric Effect:** $eV_0 = h\\nu - \\phi_0$ depends on frequency, not intensity.',
    ],
    formulas: [
      '$PV = nRT, \\quad C_P - C_V = R, \\quad \\eta_{\\text{Carnot}} = 1 - \\frac{T_C}{T_H}$',
      '$E_n = -13.6\\frac{Z^2}{n^2}\\text{ eV}, \\quad K_{\\max} = h\\nu - \\phi_0$',
    ],
    workedExample:
      'Carnot engine between $600\\text{ K}$ and $300\\text{ K}$ has efficiency $1 - 300/600 = 50\\%$.',
    traps: [
      'Always convert Celsius to Kelvin before using Carnot efficiency.',
    ],
  },

  // ================= JEE / NEET CHEMISTRY =================
  {
    id: 'chem_core',
    exams: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
    branches: ['Chemistry'],
    subject: 'Chemistry',
    keywords: [
      'bond', 'vsepr', 'hybrid', 'equilibri', 'ph', 'acid', 'buffer', 'mole', 'stoichiom',
      'electrochem', 'faraday', 'nernst', 'redox', 'kinetic', 'half-life', 'gibbs',
      'enthalpy', 'entropy', 'solution', 'colligative', 'organic', 'goc', 'aldehyde', 'ketone',
    ],
    title: 'Chemistry: VSEPR Bonding, Equilibrium, Electrochemistry & Kinetics',
    intuition:
      'Electron pairs repel into VSEPR geometries; $\\Delta G = \\Delta H - T\\Delta S$ governs spontaneity; $E_{\\text{cell}}$ turns $\\Delta G$ into voltage; first-order kinetics keeps a constant half-life $t_{1/2} = 0.693/k$.',
    coreConcepts: [
      '**VSEPR:** $\\mathrm{XeF_4}$ ($sp^3d^2$, 4 BP + 2 LP) is square planar; $\\mathrm{SF_4}$ ($sp^3d$, 4 BP + 1 LP) is see-saw.',
      '**Electrochemistry:** $1\\text{ F} = 96500\\text{ C}$; $\\mathrm{MnO_4^-} \\to \\mathrm{Mn^{2+}}$ transfers $5\\text{ e}^-$ ($5\\text{ F}$).',
    ],
    formulas: [
      '$E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0591}{n}\\log_{10} Q, \\quad \\Delta G^\\circ = -nFE^\\circ$',
      '$t_{1/2} = \\frac{0.693}{k}, \\quad \\text{pH} = -\\log_{10}[\\mathrm{H^+}], \\quad \\Delta G = \\Delta H - T\\Delta S$',
    ],
    workedExample:
      'Reducing $1\\text{ mol } \\mathrm{MnO_4^-}$ to $\\mathrm{Mn^{2+}}$ in acidic medium requires $5\\text{ F}$.',
    traps: [
      'Convert $\\Delta S$ from $\\text{J}$ to $\\text{kJ}$ (divide by $1000$) before computing $\\Delta H - T\\Delta S$.',
    ],
  },

  // ================= JEE / GATE MATHEMATICS =================
  {
    id: 'math_calculus_algebra',
    exams: ['JEE_MAIN', 'JEE_ADV', 'GATE'],
    branches: ['Mathematics', 'CS', 'DA', 'ME', 'CE', 'EE', 'EC', 'CH'],
    subject: 'Mathematics',
    keywords: [
      'integr', 'calcul', 'limit', 'derivative', 'differential equation', 'king',
      'matric', 'determin', 'eigen', 'linear algebra', 'complex', 'quadratic',
      'permut', 'combin', 'probabil', 'bayes', 'sequen', 'series', 'binomial',
    ],
    title: 'Mathematics: Calculus, Matrices, Probability & Algebra',
    intuition:
      'King’s property flips definite integrals backward to cancel symmetric trig denominators; eigenvalues are scaling factors along invariant directions so $\\text{tr}(A) = \\sum \\lambda_i$ and $\\det(A) = \\prod \\lambda_i$.',
    coreConcepts: [
      '**King’s Property:** $\\int_a^b f(x)\\,dx = \\int_a^b f(a+b-x)\\,dx$.',
      '**Eigenvalues:** Real symmetric matrices have real eigenvalues and orthogonal eigenvectors.',
      '**Bayes’ Theorem:** $P(A|B) = \\frac{P(B|A)P(A)}{P(B)}$.',
    ],
    formulas: [
      '$\\text{tr}(A) = \\sum \\lambda_i, \\quad \\det(A) = \\prod \\lambda_i, \\quad \\det(kA_{n\\times n}) = k^n\\det(A)$',
      '$\\binom{n}{r} = \\frac{n!}{r!(n-r)!}, \\quad S_{\\text{GP}} = a\\frac{r^n - 1}{r - 1}$',
    ],
    workedExample:
      '$I = \\int_0^{\\pi/2}\\frac{\\sin^{3/2}x}{\\sin^{3/2}x+\\cos^{3/2}x}\\,dx = \\frac{\\pi}{4}$ via King’s property.',
    traps: [
      'Remember $\\det(kA) = k^n \\det(A)$ (not $k\\det(A)$).',
    ],
  },

  // ================= NEET BIOLOGY =================
  {
    id: 'bio_genetics_physiology',
    exams: ['NEET'],
    branches: ['Biology (Botany)', 'Biology (Zoology)', 'Biology'],
    subject: 'Biology',
    keywords: [
      'photosynth', 'c4', 'c3', 'pepcase', 'rubisco', 'respir', 'glycoly', 'atp',
      'neural', 'depolar', 'ecg', 'dna', 'inherit', 'chargaff', 'hardy', 'evolution', 'plant', 'cell', 'biotech',
    ],
    title: 'NEET Biology: Photosynthesis, Neurophysiology, Genetics & DNA',
    intuition:
      'In $C_4$ plants, PEPcase captures $\\mathrm{CO_2}$ in mesophyll cells to prevent photorespiration around bundle-sheath RuBisCO. In DNA, Chargaff’s rule pairs $A=T$ and $G=C$.',
    coreConcepts: [
      '**C4 Pathway:** Mesophyll uses **PEPcase**; bundle-sheath uses **RuBisCO**.',
      '**Action Potential:** Depolarization is driven by rapid $\\mathrm{Na^+}$ influx ($-70\\text{ mV} \\to +30\\text{ mV}$).',
      '**Genetics:** Chargaff ($A=T, G=C$) and Hardy-Weinberg ($p^2 + 2pq + q^2 = 1$).',
    ],
    formulas: [
      '$[A]=[T], \\quad [G]=[C], \\quad A+G = T+C = 50\\%$',
      '$p + q = 1, \\quad p^2 + 2pq + q^2 = 1$',
    ],
    workedExample:
      'If $A = 28\\%$ in dsDNA, $T = 28\\%$, leaving $44\\%$ split equally as $G = C = 22\\%$.',
    traps: [
      'PEPcase has no oxygenase activity and fixes $\\mathrm{CO_2}$ as $\\mathrm{HCO_3^-}$ into 4C OAA.',
    ],
  },

  // ================= CAT / MAT / XAT =================
  {
    id: 'mba_quant_dilr_dm',
    exams: ['CAT', 'MAT', 'XAT'],
    branches: ['VARC', 'DILR', 'QA', 'VALR', 'Decision Making', 'QADI', 'Language Comprehension', 'Mathematical Skills', 'Data Analysis & Sufficiency', 'Intelligence & Critical Reasoning', 'Economic & Business Environment', 'General Knowledge'],
    subject: 'Management Aptitude',
    keywords: [
      'speed', 'distance', 'time', 'work', 'pipe', 'percent', 'profit', 'loss',
      'interest', 'venn', 'set', 'dilr', 'varc', 'decision making', 'ethical', 'stakeholder', 'ratio', 'mixture',
    ],
    title: 'CAT, MAT & XAT: Quant, DILR & Decision Making',
    intuition:
      'For equal distances, average speed is the harmonic mean $\\frac{2v_1 v_2}{v_1 + v_2}$ because more time is spent at the slower speed. In XAT Decision Making, choose ethical, transparent, practical actions that protect long-term stakeholder trust.',
    coreConcepts: [
      '**Harmonic Mean Speed:** $v_{\\text{avg}} = \\frac{2v_1 v_2}{v_1 + v_2}$.',
      '**Successive % Change:** $a + b + \\frac{ab}{100}\\%$.',
      '**2-Set Venn:** $|A \\cup B| = |A| + |B| - |A \\cap B| = \\text{Total} - \\text{Neither}$.',
    ],
    formulas: [
      '$v_{\\text{avg}} = \\frac{2v_1 v_2}{v_1 + v_2}, \\quad \\Delta\\% = a + b + \\frac{ab}{100}, \\quad T_{\\text{work}} = \\frac{AB}{A+B}$',
    ],
    workedExample:
      'Successive $+20\\%$ then $-20\\%$ yields $20 - 20 - 4 = -4\\%$ ($4\\%$ net decrease).',
    traps: [
      'A $+x\\%$ increase then $-x\\%$ decrease always yields a net loss of $x^2/100\\%$, never $0\\%$.',
    ],
  },
];

module.exports = { KNOWLEDGE_ENTRIES };
