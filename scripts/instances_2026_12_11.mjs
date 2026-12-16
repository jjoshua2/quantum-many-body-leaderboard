// Generator of passes/rows/sweep-rows-2026-12-11-watchinstances.json: the new instances that the qmbl-watch
// weekly review of 2026-12-10 grouped and recommended, with the rows of the papers that print their energies.
// Each paper's Hamiltonian, couplings, boundary, filling and cluster were read in its own text (2026-12-11);
// the daily watch reader had proposed the same values. Every number below is copied from the committed
// source text as printed, and this script stops unless it finds the printed string on (or within three lines
// of) its cited line of sources/<arxiv>.txt (line numbers as grep -n counts them).
//
// Instances: Heisenberg chain_8_P, chain_12_P, chain_24_P, kagome-14x14_588_P, triangular_300_P,
// triangular_768_P, triangular_1200_P, triangular_1728_P; J1J2/rectangular-8x16_128_PO_0.5;
// TFIsing chain_8_P_0.5, chain_8_P_2, square_9_O_0.5; Hubbard chain_4_O_2_4, chain_10_P_5_4.
//
// Not created, with the reason:
// - Impurity/FeHeme-AIM_10 (arXiv:2611.36816): the paper prints the diagonal one-body parameters (Table I) and
//   only the largest hybridisation elements (App. A: 'The three largest are ...'), and of the off-diagonal
//   impurity elements only that their 'magnitudes [are] of at most 0.10 eV'. The Hamiltonian is not printed in
//   full, so the instance is not fully specified (RULES.md 2). Impurity rows also have no per-site energy, which
//   add_allresults_rows.mjs needs.
//
// Held, with the reason:
// - arXiv:2610.26646, Table I, EExact -0.444535 (L = 24): Fig. 1 calls it 'the exact result from DMRG' and the
//   paper states neither a bond dimension nor an extrapolation, so its bound type is not printed (RULES.md 9,
//   'DMRG is not one bound_type').
//
// Rows added by ruling (2026-12-11), each first held above:
// - arXiv:2611.35581, Table V test 1, the Lieb-Wu value -5.8343226: an exact calculation of its own; the paper
//   attributes its offset from ED (8.5e-7, 'constant in U') 'to the tolerance of the root search'. No defect flag.
// - arXiv:2611.16115, Sec. II A, E_g = -14.6044 at N = 8: the same value as arXiv:2611.04198 (three shared
//   authors); the paper diagonalizes exactly itself (Sec. II B, App. A) and does not attribute the value, so it is
//   a row of its own (independent_exact, RULES.md 6).
// - arXiv:2611.32388, App. D, -1.38310 per site on 3 x 3: second-order perturbation theory, Eq. (D6), stored as
//   approximate (RULES.md 4).
// - arXiv:2611.19801, Sec. V, -63.428584: the D = 3072 state after two further sweeps with tighter local solves,
//   printed separately from the -63.428586 of the same bond dimension.
//
// Rows added 2026-12-16: arXiv:2610.20791, App. G, Table I, the two disordered-phase rows (J = 0.5, h = 1, Sec. IV A
// after Eq. (63)): 0.5 times QMBL's TFIsing Hamiltonian at h = 2, so they carry scale 0.5 on TFIsing/chain_8_P_2.
//
// usage: node scripts/instances_2026_12_11.mjs   (writes the pass file; the build applies it)
import fs from "node:fs";

const OUT = "passes/rows/sweep-rows-2026-12-11-watchinstances.json";

// Authors and titles from the arXiv API (2026-12-11), journal reference where arXiv lists one.
const REF = {
  "2610.20791": "Gómez-Lurbe, Ion, Acevedo & Anglés-Castillo, Sparse-QITE: Discovering Compact Generators for Quantum Imaginary-Time Evolution via Regularization Methods, arXiv:2610.20791 (2026)",
  "2611.16115": "Shen, Jin, Yi & Guo, Phase Interference and Transverse Catalysts Govern the Noise Fragility of Long-Range Variational Quantum Circuits, arXiv:2611.16115 (2026)",
  "2611.04198": "Shen, Jin & Guo, Initialization-controlled fault sensitivity and force-balance plateaus in noisy variational quantum optimization, arXiv:2611.04198 (2026)",
  "2610.16915": "Pankeaw & Kalasuwan, Mutual information across the commensurate-incommensurate crossover and near the Kosterlitz-Thouless point of the spin-1/2 J1-J2 Heisenberg chain, arXiv:2610.16915 (2026)",
  "2610.26646": "Brodie, Shilcusky & Feiguin, Variational Block Correlated Coupled Cluster Monte Carlo, The Journal of Chemical Physics 165, 154106 (2026), doi:10.1063/5.0351856, arXiv:2610.26646",
  // The string the rows of this paper on the other kagome tori carry (passes/rows/sweep-rows-2026-11-26-qrec.json).
  "2611.18840": "Gapless Nature of Spin Liquid in the $S=1/2$ Kagome Heisenberg Antiferromagnet with Neural-Network Quantum States, arXiv:2611.18840",
  "2612.08449": "Baldelli & Vicentini, Large scale spectroscopy of quantum matter with quasiparticle neural quantum states, arXiv:2612.08449 (2026)",
  "2611.19801": "Shrivastava & Basu, Exact environment checkpointing for memory-limited DMRG and TDVP, arXiv:2611.19801 (2026)",
  "2611.32388": "Tüysüz, Deconihout, Rinaldi & Grossi, Thermal state preparation with shallow quantum circuits, arXiv:2611.32388 (2026)",
  "2611.29835": "Nakata, The replication-energy limit of PQG reduced-density-matrix theory from a single-fragment semidefinite program, arXiv:2611.29835 (2026)",
  "2611.35581": "Tomita & Takahashi, Time-dependent resonating Hartree-Fock theory for correlated electron-lattice dynamics: a nonorthogonal multiconfiguration variational approach, arXiv:2611.35581 (2026)",
};
const PEER = { "2610.26646": true };
const VERSION = a => PEER[a]
  ? "version read: arXiv v1 text (pdftotext of the arXiv PDF, sources/2610.26646.txt); the journal version (J. Chem. Phys. 165, 154106) was not read"
  : `version read: arXiv v1 text (pdftotext of the arXiv PDF, sources/${a}.txt), the only version; arXiv lists no journal reference (2026-12-11)`;

const CONV = {
  "2610.20791": "Sec. IV A, Eq. (63): H_TFIM = -J sum_i Z_i Z_{i+1} - h sum_i X_i with Z_{N+1} := Z_1, 'J = 1 and h = 0.5 in the ordered phase' (Pauli operators, QMBL's TFIsing form, stored as the Pauli total), 'and J = 0.5 and h = 1 in the disordered phase' (-0.5 sum Z Z - sum X = 0.5 (-sum Z Z - 2 sum X): QMBL's form at h = 2 times 0.5); Eq. (64): H_Heis = J sum_i (X_i X_{i+1} + Y_i Y_{i+1} + Z_i Z_{i+1}) 'with periodic boundary conditions and J = 1': the Pauli form, 4 times the S.S Hamiltonian; Tables I and V print the total energy E(tau_f) of the N = 8 ring and Delta E_f = |E(tau_f) - E_0| (E_0 = -8.50908 and -14.6044 follow, the ordered-phase TFIM and the 8-site Heisenberg ring; the disordered-phase rows give E_0 = -8.50908 too, -8.504246 - 4.84e-3 and -8.506449 - 2.63e-3)",
  "2611.04198": "Sec. II, Eq. (1): H = sum_<i,j> in E (X_i X_j + Y_i Y_j + Z_i Z_j), 'X_i, Y_i, Z_i are Pauli operators, E denotes the nearest-neighbor ring bonds', 'an even-N periodic spin-1/2 chain': the Pauli form, 4 times the S.S Hamiltonian; 'Exact diagonalization gives the ground-state energy E_gs < 0 (E_gs = -14.6044 at N = 8)', a total; -14.6044 / 32 = -0.456386 per site in S.S",
  "2611.16115": "Sec. II A, Eq. (1): H = sum_{j=1}^{N} (X_j X_{j+1} + Y_j Y_{j+1} + Z_j Z_{j+1}), 'N in {4, 6, 8} qubits on a periodic ring' (Pauli operators): the Pauli form, 4 times the S.S Hamiltonian; 'exact ground-state energy Eg (Eg = -14.6044 at N = 8)', a total; -14.6044 / 32 = -0.456386 per site in S.S",
  "2610.16915": "Sec. II.1, Eq. (1): H = J1 sum S_i.S_{i+1} + J2 sum S_i.S_{i+2} with spin operators, 'set J1 = 1'; App. J: 'Exact diagonalization reproduces the ground-state energy of the N = 12 Heisenberg ring (-5.387390917445)' (J2 = 0, a total in the S.S form; -0.448949 per site)",
  "2610.26646": "Sec. II, Eq. (1): H_XXZ = sum_<ij> Delta S^z_i S^z_j + (1/2)(S^+_i S^-_j + S^-_i S^+_j) with S = 1/2, the S.S Heisenberg model at Delta = 1 (J = 1); Table I: 'L = 24(4)', 'L = 24(6)', the chain of length 24 with block sizes 4 and 6; Fig. 1 and Table II captions: 'periodic boundary conditions'; energies per site (EExact -0.444535 per site in the same table)",
  "2611.18840": "Eq. (1): H = J sum_<ij> S_i.S_j with spin-1/2 operators, nearest neighbours; 'fully periodic L x L clusters with N = 3L^2 spins'; Table I prints the variational energy per site in the S.S convention, as on the L = 4 to 12 and 16 tori that carry this paper's rows",
  "2612.08449": "Eq. (14) and 'Triangular lattice Heisenberg model': H = J sum_<ij> S_i.S_j, nearest neighbours, J > 0; 'tori of N = 3L^2 sites, with L up to 24'; Table I (End Matter) prints the energy per site E/N in units of J in the S.S form",
  "2611.19801": "Sec. II: H = J1 sum_<i,j> S_i.S_j + J2 sum_<<i,j>> S_i.S_j with spin operators, 'we set J1 = 1', 'On the square lattice we take J2/J1 = 0.5'; 'Cylinders are open along their length and periodic around the circumference', 'nearest-neighbour bond direction along the circumference (YC)'; 'square YC8 (N = 128, W = 26)' (W the MPO bond dimension) and 'the square YC8 cylinder (16 x 8, J2 = 0.5)': circumference 8, length 16, VarBench's rectangular-8x16 with PO periodic along the 8; energies are totals in the S.S form ('a bulk energy of -0.4985 per site' after subtracting an 8 x 8 cylinder)",
  "2611.32388": "App. D c, Eq. (D5): H_2D = J sum_<i,j> Z_i Z_j + h_x sum_i X_i, J = -1, h_x = -0.5 (Pauli operators): -sum Z Z - 0.5 sum X, QMBL's TFIsing form at h = 0.5; the 3 x 3 lattice has open boundaries (Eq. (D6) counts the bonds and the coordinations z_i = 2, 3, 4 of the 7 x 7 open square and 'On 3 x 3, the same expression gives -1.38310 per site, compared with the exact value -1.38324'): energy per site, Pauli form",
  "2611.29835": "Sec. IX.3, Eq. (63): 'The fragment is the open four-site Hubbard chain', H_F = -t sum_{i=1}^{3} sum_sigma (a+_{i sigma} a_{i+1 sigma} + h.c.) + U sum_{i=1}^{4} n_up n_dn, 'with U/t = 4, r = 8, and N_F = 4' (four electrons, half filling; the k columns are 'global-singlet values', N_up = N_dn = 2); Table XI: 'Dimensionless energy per four-site Hubbard fragment (t = 1, U = 4)', the FCI row is the total energy of one fragment, the same at k = 1, 2, 3",
  "2611.35581": "Sec. II, Eq. (1): the extended Hubbard model with SSH phonons on 'a ring of N sites', -t0 sum [1 + alpha(q_l - q_{l+1})](a+ a + h.c.) + U sum n_up n_dn + V sum n_l n_{l+1} + lattice energy; 'Throughout this paper the system is at half filling, with N/2 electrons of each spin ... and periodic boundary conditions', 'units in which hbar = t0 = 1'; Table V test 1: 'N = 10, U = 4, V = 0', the ED ground-state energy compared with the 'Lieb-Wu equations, finite ring' of 'the one-dimensional Hubbard model' (App. B.2), so the electrons alone: the plain Hubbard ring, N_up = N_dn = 5, total energy",
};

// Instances, VarBench naming (RULES.md 2.1).
const rhombicKagome = L => `rhombic torus of ${L} x ${L} three-site unit cells, edge vectors ${L} a1 and ${L} a2 (a1, a2 the triangular Bravais vectors, 60 degrees apart), the pattern of kagome-12x12_432_P and kagome-16x16_768_P. Defined by arXiv:2611.18840: 'fully periodic L x L clusters with N = 3L^2 spins', L = ${L} in Table I; the same paper's rows are on the 4x4 to 12x12 and 16x16 tori of this family`;
const triangularTorus = L => `torus of N = 3L^2 = ${3 * L * L} sites (L = ${L}) with the full 60-degree rotation symmetry: edge vectors ${L}(a1 + a2) and ${L}(2 a2 - a1), each of length ${L} sqrt(3) (a1, a2 the triangular Bravais vectors, 60 degrees apart). arXiv:2612.08449 prints 'tori of N = 3L^2 sites, with L up to 24' and evaluates every energy on the state projected with the 60-degree rotation R (Supplemental Material Eq. (S4), 'RK has order 6'), so R maps the torus onto itself. A torus invariant under R has edge vectors (a, b) and R(a, b) in the basis a1, a2 and a^2 + ab + b^2 sites; for N = ${3 * L * L} the only solution up to a reflection is a = b = ${L} (2 and 5 are inert in the Eisenstein integers, 3 ramifies), so the cluster is the one printed by implication (RULES.md 8, implied facts, 2026-11-26)`;
const I = {
  chain8: { id: "Heisenberg/chain_8_P", model: "Heisenberg", lattice: "chain", n_sites: 8, boundary: "P", params: {} },
  chain12: { id: "Heisenberg/chain_12_P", model: "Heisenberg", lattice: "chain", n_sites: 12, boundary: "P", params: {} },
  chain24: { id: "Heisenberg/chain_24_P", model: "Heisenberg", lattice: "chain", n_sites: 24, boundary: "P", params: {} },
  kagome14: { id: "Heisenberg/kagome-14x14_588_P", model: "Heisenberg", lattice: "kagome-14x14", n_sites: 588, boundary: "P", params: {}, cluster: rhombicKagome(14) },
  ...Object.fromEntries([10, 16, 20, 24].map(L => [`tri${L}`, { id: `Heisenberg/triangular_${3 * L * L}_P`, model: "Heisenberg", lattice: "triangular", n_sites: 3 * L * L, boundary: "P", params: {}, cluster: triangularTorus(L) }])),
  yc8: { id: "J1J2/rectangular-8x16_128_PO_0.5", model: "J1J2", lattice: "rectangular-8x16", n_sites: 128, boundary: "PO", params: { J2: 0.5 },
    cluster: "square-lattice YC8 cylinder: 8 sites around the periodic circumference, 16 along the open length, nearest-neighbour bonds along the circumference (arXiv:2611.19801, Sec. II: 'square YC8 (N = 128 ...)', 'the square YC8 cylinder (16 x 8, J2 = 0.5)'); the cluster of Heisenberg/rectangular-8x16_128_PO" },
  tfi8: { id: "TFIsing/chain_8_P_0.5", model: "TFIsing", lattice: "chain", n_sites: 8, boundary: "P", params: { h: 0.5 } },
  tfi8d: { id: "TFIsing/chain_8_P_2", model: "TFIsing", lattice: "chain", n_sites: 8, boundary: "P", params: { h: 2 } },
  tfi9: { id: "TFIsing/square_9_O_0.5", model: "TFIsing", lattice: "square", n_sites: 9, boundary: "O", params: { h: 0.5 },
    cluster: "3 x 3 square lattice, open boundaries in both directions (arXiv:2611.32388, App. D c: Eq. (D5) on the square lattice, Eq. (D6) counts the open-boundary coordinations, 'On 3 x 3, the same expression gives ...')" },
  hub4: { id: "Hubbard/chain_4_O_2_4", model: "Hubbard", lattice: "chain", n_sites: 4, boundary: "O", params: { Nf: 2, U: 4 } },
  hub10: { id: "Hubbard/chain_10_P_5_4", model: "Hubbard", lattice: "chain", n_sites: 10, boundary: "P", params: { Nf: 5, U: 4 } },
};

// Options: div = what the printed number is divided by to give the source's energy per site (the site
// count for a total); scale = the factor between the source's Hamiltonian and the instance's (RULES.md 2.1:
// the loader divides by it and records it); why = a bound_type_reason where the generic one does not fit.
const PAULI = { scale: 4, couplings: "Pauli form, J = 1: sum (X X + Y Y + Z Z) = 4 sum S.S" };
const TFIM_DIS = { scale: 0.5, couplings: "J = 0.5, h = 1 (Eq. (63), disordered phase): -0.5 sum Z Z - sum X = 0.5 (-sum Z Z - 2 sum X), 0.5 times the instance's Hamiltonian at h = 2" };
const QITE_WHY = "energy of the normalised state that the (Sparse-)QITE circuit prepares, in a classical simulation that also prints its fidelity with the exact ground state (Tables I and V): an upper bound (assigned during source reading)";
const R = [
  // Heisenberg/chain_8_P
  ["chain8", "2610.20791", 2168, "−14.580891", "QITE, domain size D = 6", "variational", "App. H, Table V, row QITE, column E(tau_f) (N = 8, D = 6, Delta tau = 0.05, 100 steps; FGS = 0.997156)", { div: 8, ...PAULI, why: QITE_WHY }],
  ["chain8", "2610.20791", 2170, "−14.573858", "Sparse-QITE, domain size D = 6, λ = 0.03", "variational", "App. H, Table V, row Sparse-QITE, column E(tau_f) (N = 8, D = 6, lambda = 0.03; FGS = 0.996287)", { div: 8, ...PAULI, why: QITE_WHY }],
  ["chain8", "2611.04198", 129, "−14.6044", "Exact diagonalization", "exact", "Sec. II, after Eq. (2): 'Exact diagonalization gives the ground-state energy E_gs < 0 (E_gs = -14.6044 at N = 8)'", { div: 8, ...PAULI, exact: true }],
  ["chain8", "2611.16115", 89, "−14.6044", "exact ground-state energy Eg", "exact", "Sec. II A: 'with exact ground-state energy Eg (Eg = -14.6044 at N = 8)'; the paper diagonalizes exactly itself (Sec. II B and App. A: exact-diagonalization checks to 9 x 10^-15 at N = 8) and does not attribute the value; its companion paper arXiv:2611.04198 [45], three shared authors, prints the same number", { div: 8, ...PAULI, exact: true, indep: true }],
  // Heisenberg/chain_12_P
  ["chain12", "2610.16915", 2659, "−5.387390917445", "Exact diagonalization", "exact", "App. J, 'Exact checks': 'Exact diagonalization reproduces the ground-state energy of the N = 12 Heisenberg ring (-5.387390917445)' (p. 53)", { div: 12, exact: true }],
  // Heisenberg/chain_24_P
  ["chain24", "2610.26646", 605, "-0.4433(5)", "BCCC3 (block size 4)", "variational", "Table I, row 'L = 24(4)', column EVar (BCCC3, 234 diagrams, 11828 parameters); Sec. IV: 'block size N0 = 4 (6 blocks of size 4)', converged after 5000 minimization steps (Fig. 1)", {}],
  ["chain24", "2610.26646", 606, "-0.4444(3)", "BCCC3 (block size 6)", "variational", "Table I, row 'L = 24(6)', column EVar (BCCC3, 22 diagrams, 256064 parameters); Sec. IV: 'increasing the block size to N0 = 6'", {}],
  ["chain24", "2610.26646", 636, "-0.4342(1)", "BCCC3 (block size 4), 6 lowest block eigenstates", "variational", "Table II, row Delta = 1, column 'eigenstates d = 6' ('The block basis is truncated to d lowest energy eigenstates', L = 24, N0 = 4, periodic)", {}],
  ["chain24", "2610.26646", 636, "-0.4362(2)", "BCCC3 (block size 4), 6 density-matrix eigenstates", "variational", "Table II, row Delta = 1, column 'density matrix truncation d = 6' ('or the d eigenstates of the reduced density matrix with the largest eigenvalues', L = 24, N0 = 4, periodic)", {}],
  ["chain24", "2610.26646", 636, "-0.4387(2)", "BCCC3 (block size 4), 8 density-matrix eigenstates", "variational", "Table II, row Delta = 1, column 'density matrix truncation d = 8' (L = 24, N0 = 4, periodic); its d = 16 column, 'no truncation', is the Table I value -0.4433(5)", {}],
  // Heisenberg/kagome-14x14_588_P (method strings as on this paper's other tori)
  ["kagome14", "2611.18840", 565, "−0.435749(2)", "ViT (transformer) nl=8, h=12, d=72, time-reversal symmetric, C6v A1 projected", "variational", "End Matter, Table I, row L = 14, column 'Energy per site' (ViT states optimized in the (Gamma, S^z = 0, P = +1) sector, then 300 steps in the A1 irrep of C6v); variance per site 0.00390(2), Veven 0.0205(1)", { variance: "0.00390(2) per site (Table I)" }],
  ["kagome14", "2611.18840", 688, "−0.43903(44)", "ViT (transformer) nl=4,6,8 layers, linear zero-variance extrapolation", "extrapolated", "main text: 'The extrapolated energies for L = 10 and 14 are -0.43837(29), and -0.43903(44), respectively.' (the L = 10 value is a row on kagome-10x10_300_P)", {}],
  // Heisenberg/triangular_3L^2_P
  ...[[10, 545, "−0.5516909"], [16, 546, "−0.5515531"], [20, 547, "−0.5515283"], [24, 548, "−0.5515250"]].map(([L, line, p]) =>
    [`tri${L}`, "2612.08449", line, p, "ViT + backflow string bond state, rotation and spin-flip projected", "variational",
      `End Matter, Table I, row L = ${L}, N = ${3 * L * L}, column E/N ('computed with Ns = 131 072 samples', 'Statistical errors, when not shown, are less than the least significant digit reported'); Supplemental Material Sec. I-II: ViT encoder (F = 72, 12 heads, 8 layers 'for the largest simulations', each size initialised from the weights of the smaller one) with a backflow string bond state head (D = 4, Fig. S1) and the Huse-Elser phase (Eq. (S3)), trained without lattice symmetries, energies evaluated on the projection of Eq. (S4); variance per site ${["6.53", "6.25", "6.40", "6.39"][[10, 16, 20, 24].indexOf(L)]} x 10^-4`,
      { variance: `${["6.53", "6.25", "6.40", "6.39"][[10, 16, 20, 24].indexOf(L)]} x 10^-4 per site (Table I, sigma^2/N)` }]),
  // J1J2/rectangular-8x16_128_PO_0.5
  ["yc8", "2611.19801", 685, "−63.428586", "DMRG, D = 3072, checkpointed environments", "variational", "Sec. IV: 'For the square YC8 cylinder (16 x 8, J2 = 0.5) the energy at D = 3072 is -63.428586, changing by 7.7 x 10^-8 per sweep' (one H200, Davidson-4 solver; two further sweeps with tighter local solves give -63.428584)", { div: 128 }],
  ["yc8", "2611.19801", 689, "−63.428584", "DMRG, D = 3072, two further sweeps with tighter local solves", "variational", "Sec. V: 'Two further sweeps with tighter local solves (up to 24 matrix-vector products per solve ...) shift the energy by +2.15 x 10^-6, to -63.428584'", { div: 128 }],
  ["yc8", "2611.19801", 697, "−63.436 ± 0.001", "DMRG, linear extrapolation in the truncation error (four largest D, up to 3072)", "extrapolated", "Sec. IV: 'A linear fit over the largest bond dimensions gives E0 = -63.436 +- 0.001, where the uncertainty is the spread of fits starting at D = 1024, 1536 and 2048 (Fig. 5). This fit spread is not a rigorous error bound.'", { div: 128 }],
  // TFIsing/chain_8_P_0.5
  ["tfi8", "2610.20791", 2097, "−8.509061", "QITE, domain size D = 6", "variational", "App. G, Table I, row 'Ordered QITE', column E(tau_f) (N = 8, D = 6; FGS = 0.999995)", { div: 8, why: QITE_WHY }],
  ["tfi8", "2610.20791", 2099, "−8.506222", "Sparse-QITE, domain size D = 6, λ = 0.002", "variational", "App. G, Table I, row 'Ordered Sparse-QITE', column E(tau_f) (N = 8, D = 6, lambda = 0.002; FGS = 0.999315)", { div: 8, why: QITE_WHY }],
  // TFIsing/chain_8_P_2
  ["tfi8d", "2610.20791", 2101, "−8.504246", "QITE, domain size D = 4", "variational", "App. G, Table I, row 'Disordered QITE', column E(tau_f) (N = 8, D = 4; FGS = 0.999245)", { div: 8, ...TFIM_DIS, why: QITE_WHY }],
  ["tfi8d", "2610.20791", 2102, "−8.506449", "Sparse-QITE, domain size D = 4, λ = 0.0015", "variational", "App. G, Table I, row 'Disordered Sparse-QITE', column E(tau_f) (N = 8, D = 4, lambda = 0.0015; FGS = 0.999445)", { div: 8, ...TFIM_DIS, why: QITE_WHY }],
  // TFIsing/square_9_O_0.5
  ["tfi9", "2611.32388", 1648, "−1.38324", "exact value (method not named)", "exact", "App. D c, after Eq. (D6): 'On 3 x 3, the same expression gives -1.38310 per site, compared with the exact value -1.38324' (p. 26)", { exact: true }],
  ["tfi9", "2611.32388", 1648, "−1.38310", "second-order perturbation theory about the zero-field ferromagnetic limit (Eq. D6)", "approximate", "App. D c, Eq. (D6) and text: 'On 3 x 3, the same expression gives -1.38310 per site, compared with the exact value -1.38324' (p. 26)", { why: "second-order perturbation theory about the zero-field ferromagnetic state (Eq. D6), finite-order perturbation theory: error of unknown sign (RULES.md 4; assigned during source reading)" }],
  // Hubbard/chain_4_O_2_4
  ["hub4", "2611.29835", 1728, "−1.9531453", "FCI", "exact", "Sec. IX.3, Table XI, row FCI, column k = 1 (the same value at k = 2, 3)", { div: 4, exact: true }],
  // Hubbard/chain_10_P_5_4
  ["hub10", "2611.35581", 2032, "−5.8343226", "Lieb–Wu equations, finite ring (numerical root search)", "exact", "App. B.2, Table V, test 1 'Ground-state energy', N = 10, U = 4, V = 0: '-5.8343218 vs -5.8343226', the second value from the Lieb-Wu equations for the finite ring, solved numerically (App. B.2); 8.5 x 10^-7 above ED, 'attributed to the tolerance of the root search'", { div: 10, exact: true, indep: true }],
  ["hub10", "2611.35581", 2032, "−5.8343218", "Exact diagonalization", "exact", "App. B.2, Table V, test 1 'Ground-state energy', N = 10, U = 4, V = 0: '-5.8343218 vs -5.8343226' (ED against the Lieb-Wu equations for the finite ring, difference 8.5 x 10^-7 'attributed to the tolerance of the root search'); the ED code was checked against independent programs (tests 3-5)", { div: 10, exact: true }],
];

const clean = s => s.replace(/[−–]/g, "-").replace(/\s+/g, "");
const lines = {};
const linesOf = f => (lines[f] ??= fs.readFileSync(`sources/${f}.txt`, "utf8").split("\n"));
const out = [];
for (const [key, a, at0, printed, method, bound, where, o] of R) {
  const def = I[key];
  const L = linesOf(a), want = clean(printed).replace(/^E0=/, "");
  const at = [0, -1, 1, -2, 2, -3, 3].map(d => at0 + d).find(k => clean(L[k - 1] ?? "").includes(want));
  if (at == null) throw new Error(`${a}: '${printed}' not found at line ${at0}`);
  // -0.4433(5), -63.436±0.001, or a bare number
  const m = want.match(/^(-?\d*\.(\d+))(?:\((\d+)\)|±(\d*\.\d+))?$/);
  if (!m) throw new Error(`cannot parse ${printed}`);
  const dec = m[2].length, div = o.div ?? 1;
  const sigma = m[3] != null ? +m[3] * 10 ** -dec : m[4] != null ? +m[4] : null;
  const row = {
    instance_id: def.id, eps: +(+m[1] / div).toPrecision(12), tol: +(0.51 * 10 ** -dec / div).toPrecision(2),
    sigma_per_site: sigma == null ? null : +(sigma / div).toPrecision(6), var_per_site: null,
    arxiv: a, peer_reviewed: PEER[a] ?? false, origin: "own", bound_type: bound, ...(o.why ? { bound_type_reason: o.why } : {}), method,
    reference: REF[a], evidence: `${where}; sources/${a}.txt line ${at}; ${VERSION(a)}`,
    convention_check: CONV[a], reported_as: printed, confidence: "high",
    verified_by: "the qmbl-watch daily reader and the weekly review grouping (2026-12-10), then a reading of the cited passage, the Hamiltonian, boundary, filling and cluster in the paper's text (2026-12-11)",
    variance_as_reported: o.variance ?? null, defect: null,
    create: { model: def.model, lattice: def.lattice, n_sites: def.n_sites, boundary: def.boundary, params: def.params, ...(def.cluster ? { cluster: def.cluster } : {}) },
  };
  if (o.scale) Object.assign(row, { scale: o.scale, source_couplings: o.couplings });
  // One unit in the last printed digit (DATA.md `precision`), for exact rows that print no error bar.
  // a second exact calculation of an energy the instance already carries is a row of its own (RULES.md 6)
  if (o.indep) row.independent_exact = true;
  if (o.exact) row.precision_per_site = +(10 ** -dec / div).toPrecision(6);
  out.push(row);
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`${out.length} rows on ${new Set(out.map(r => r.instance_id)).size} instances -> ${OUT}`);
