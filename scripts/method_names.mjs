// Every published method string, mapped to a short name, the detail that tells rows of the
// same method apart, and the method family. The published string stays
// on the row as `method_as_published`; nothing here changes an energy or a bound_type.
//
// `method` is the name alone. `detail` carries what distinguishes a row: architecture size,
// symmetry projection, Lanczos steps, trial state, what an extrapolation sends to zero. It
// never repeats another field: not the kind (exact, variational, extrapolated), not the
// instance (lattice, size, boundary, couplings, filling), not the provenance (this work,
// quoted, reference numbers), and not a number that lives in `compute` (bond dimension,
// parameter count, samples). Numbers the string states approximately ("~3200") stay in
// the detail, since compute holds only what was stated exactly.
//
// Entry: [method, detail, extra], extra = { family, bond_dimension, parameters, samples,
// sector, extrapolated, instance_detail }. `extrapolated` replaces the detail on the row VarBench
// printed as an extrapolation inside a DMRG string (emit.mjs), which shares the string with its
// finite-bond-dimension row. `instance_detail` ({ instance: detail }) replaces it on the instances
// named, where one printed label names different networks: a corrected published string quotes
// the source's label, and what tells the rows apart is the detail.
//
// Symmetry and extrapolation are written in slots, after the free text and separated from it
// and from each other by "; ", in this order:
//   symmetric: <groups>     built into the ansatz or the tensors, or named without saying how
//   projected: <groups>     projected onto, as the source says
//   extrapolated: <X → 0 or χ → ∞> (<how>)
// Groups come from SYMMETRY_TERMS. "unspecified" is a source that names no group; after a
// named group it means further groups the source does not name. validate.mjs holds every
// row to this (detailIssue).

const LANCZOS = n => n === 1 ? "1 Lanczos step" : `${n} Lanczos steps`;

export const SYMMETRY_TERMS = new Set(["SU(2)", "U(1) charge", "U(1) spin", "translations", "K = 0",
  "momentum", "spin parity", "spin parity (even)", "point group", "point group (simplified)", "A1", "C3",
  "C4", "C4v", "C6v", "sublattice", "full symmetry group", "unspecified",
  "unspecified (symmetry optimization)", "unspecified (symmetrized variants)",
  "time reversal"]); // time reversal: the kagome ViT of arXiv:2611.18840 (2026-12-09)
const SLOTS = ["symmetric", "projected", "extrapolated"];
const EXTRAPOLATION = /^(?:(?:variance|truncation error|Δτ|1\/M|1\/τ³|T|θ|1\/C) → 0|χ → ∞)(?: \([^()]+\))?$/; // 1/M: the one-particle basis size (track 2); 1/τ³: the projection time of nVAFQMC (arXiv:2611.16430); T: the temperature of PIMC (arXiv: none, PRB 96, 205445); θ: the flux inserted through the triangles of the kagome lattice (arXiv:1105.0341); 1/C: the loop size of a loop cluster expansion (arXiv:2510.05647)
// Symmetry or extrapolation wording outside a slot. A Gutzwiller projection removes double
// occupancy; it is part of the state, not a symmetry.
// An antisymmetric layer is the fermion statistics, not a symmetry (atoms and molecules, 2026-11-12).
const LOOSE = /(?<!anti)symmetr|projection|(?<!Gutzwiller)-projected|→ [0∞]|extrapolat/i;

// Why a detail breaks the slot convention, or null.
export function detailIssue(detail) {
  const parts = detail ? detail.split("; ") : [];
  let last = -1;
  for (const part of parts) {
    const key = SLOTS.find(s => part.startsWith(`${s}: `));
    if (!key) {
      if (last >= 0) return `free text "${part}" after a slot`;
      if (LOOSE.test(part)) return `symmetry or extrapolation outside a slot: "${part}"`;
      continue;
    }
    const k = SLOTS.indexOf(key);
    if (k <= last) return `slot "${key}" repeated or out of order`;
    last = k;
    const value = part.slice(key.length + 2);
    if (key === "extrapolated") { if (!EXTRAPOLATION.test(value)) return `extrapolated: "${value}" is not X → 0 or χ → ∞`; continue; }
    const unknown = value.split(", ").filter(t => !SYMMETRY_TERMS.has(t));
    if (unknown.length) return `${key}: unknown group ${unknown.map(t => `"${t}"`).join(", ")}`;
  }
  return null;
}

export const NAMES = {
  // qmbl-watch, refresh-2026-12-16: published strings of the rows of passes/rows/sweep-rows-2026-12-15-watch.json
  "complex RBM, alpha=8, 512 parameters, Marshall sign (translation-symmetric)": ["RBM", "complex, α = 8, Marshall sign rule; symmetric: translations", { parameters: 512 }], // arXiv:2612.17286 p. 28 (App. E 2 a: translation-symmetric complex RBM without point-group projection, α = 8, 512 independent parameters, Marshall sign; weight sharing per App. A 1 b, p. 15-16). The row's quoted αx = 1 is the auxiliary TDVP RBM, not this ground state.
  // qmbl-watch new instances (2026-12-11 rulings): published strings of four rows added to PR 6
  "exact ground-state energy Eg": ["ED", "the source calls it the exact ground-state energy and does not name the method", { family: "other" }],
  "Lieb–Wu equations, finite ring (numerical root search)": ["Exact solution", "Bethe ansatz (Lieb–Wu equations), numerical root search", { family: "other" }],
  "second-order perturbation theory about the zero-field ferromagnetic limit (Eq. D6)": ["PT2", "about the zero-field ferromagnetic state", { family: "other" }],
  "DMRG, D = 3072, two further sweeps with tighter local solves": ["DMRG", "two-site, dense tensors without quantum numbers, two further sweeps with tighter local solves", { bond_dimension: 3072 }],
  // qmbl-watch, 2026-12-10: published strings of the rows of passes/rows/sweep-rows-2026-12-10-watch.json
  "SSE QMC, L=36 torus, betaJ=36": ["SSE QMC", "βJ = 36"], // arXiv:2611.27076 App. C p. 18
  "SSE QMC, L=36 torus, betaJ=48": ["SSE QMC", "βJ = 48"], // arXiv:2611.27076 App. C p. 18
  "BCCC3 (2x2 plaquettes)": ["BCCC", "BCCC3 (up to triples), 2 × 2 plaquettes", { family: "classic VMC", parameters: 32415 }], // arXiv:2610.26646 Table I; parameter count as in J. Chem. Phys. 165, 154106 (2026), Table I
  "BCCC2 (2x2 plaquettes)": ["BCCC", "BCCC2 (singles and doubles), 2 × 2 plaquettes", { family: "classic VMC", parameters: 915 }], // arXiv:2610.26646 Table I
  "BCCC3(9) (2x2 plaquettes)": ["BCCC", "BCCC3 (up to triples), at most 9 excitors, 2 × 2 plaquettes", { family: "classic VMC", parameters: 119828 }], // arXiv:2610.26646 Table I; parameter count as in J. Chem. Phys. 165, 154106 (2026), Table I
  "BCCC3(6) (2x2 plaquettes)": ["BCCC", "BCCC3 (up to triples), at most 6 excitors, 2 × 2 plaquettes", { family: "classic VMC", parameters: 119828 }], // arXiv:2610.26646 Table I; parameter count as in J. Chem. Phys. 165, 154106 (2026), Table I
  "BCCC2(9) (2x2 plaquettes)": ["BCCC", "BCCC2 (singles and doubles), at most 9 excitors, 2 × 2 plaquettes", { family: "classic VMC", parameters: 1703 }], // arXiv:2610.26646 Table I; parameter count as in J. Chem. Phys. 165, 154106 (2026), Table I
  "NNBF (det backflow)": ["NNBF", "determinant backflow; projected: translations, point group (simplified), spin parity", { family: "backflow / Pfaffian" }], // arXiv:2610.30321 Table S4
  "PBF, unpaired stripe mean-field, Nc=5, h=32": ["Propagator backflow", "unpaired stripe mean-field state, N_c = 5, h = 32", { family: "backflow / Pfaffian", parameters: 1432 }], // arXiv:2612.11302 Table SIII
  "PBF, uniform unpaired mean-field, Nc=5, h=16": ["Propagator backflow", "uniform unpaired mean-field state, N_c = 5, h = 16", { family: "backflow / Pfaffian", parameters: 566 }], // arXiv:2612.11302 Table SII
  "exact diagonalization (ref [8])": ["ED", ""], // arXiv:2612.11302 Table SII
  "PBF, unpaired stripe mean-field, Nc=2, h=32": ["Propagator backflow", "unpaired stripe mean-field state, N_c = 2, h = 32", { family: "backflow / Pfaffian", parameters: 758 }], // arXiv:2612.11302 Table SIII
  "PBF, uniform paired mean-field, Nc=8, h=32": ["Propagator backflow", "uniform paired mean-field state, N_c = 8, h = 32", { family: "backflow / Pfaffian" }], // arXiv:2612.11302 Table SI
  "PBF, uniform paired mean-field, Nc=5, h=32": ["Propagator backflow", "uniform paired mean-field state, N_c = 5, h = 32", { family: "backflow / Pfaffian", parameters: 1706 }], // arXiv:2612.11302 Table SI
  // ---------------------------------------------------------------- exact
  "Exact diagonalization": ["ED", ""],
  "Exact Diagonalization": ["ED", ""],
  "Exact diagonalization (Lanczos)": ["ED", ""],
  "ED": ["ED", ""],
  "ED (this work)": ["ED", ""],
  "Exact Solution": ["Exact solution", ""],
  "Bethe ansatz": ["Exact solution", "Bethe ansatz"],
  "Bethe ansatz (Karbach, Hu & Muller 1998)": ["Exact solution", "Bethe ansatz, Karbach, Hu & Müller (1998)"],
  "Bethe ansatz (Mei & Bolech 2017)": ["Exact solution", "Bethe ansatz, Mei & Bolech (2017)"],
  "QMC": ["QMC", "loop algorithm, ALPS, T = 1e-4, converged in T"],
  "QMC (loop algorithm, ALPS library, T = 1e-4)": ["QMC", "loop algorithm, ALPS, T = 1e-4, converged in T"], // Lubasch, Cirac & Bañuls Table III, 14x14 to 20x20
  "SRRVB (exact diagonalization in the non-orthogonal nearest-neighbour dimer-covering subspace)": ["SRRVB", "exact diagonalization in the nearest-neighbour dimer-covering subspace"], // Mambrini & Mila Table 3
  "QMC (stochastic series expansion)": ["SSE QMC", ""],
  "SSE QMC (stochastic series expansion), T -> 0 converged at beta/L = 32 and 64": ["SSE QMC", ""],
  "SSE QMC (stochastic series expansion), T -> 0 converged at beta/L = 64": ["SSE QMC", ""], // L > 30 in Sandvik's Table 1
  "SSE QMC (stochastic series expansion), T -> 0 converged at beta/L = 32": ["SSE QMC", ""], // arXiv:2601.20189 Sec. IV: the open L x L and L x 2L tables ran at beta/L = 32 only
  "QMC (continuous-time expansion)": ["CT-QMC", "ground-state projector, Θ = 40, free-fermion trial state; LCT-INT of PRB 91, 235151"],
  "AFQMC (Metropolis), numerically exact": ["AFQMC", ""],
  "AFQMC (Metropolis, Trotter error extrapolated), numerically exact": ["AFQMC", "extrapolated: Δτ → 0"],
  "AFQMC, sign-problem-free at half filling (tau = 0.01, Trotter error below the statistical error)": ["AFQMC", "Δτ = 0.01"],

  // ---------------------------------------------------------------- projected
  "AFQMC (constrained-path)": ["CP-AFQMC", ""],
  "CP AFQMC with Constraint Release; no strict upper bound property": ["CP-AFQMC", "constraint release"],
  "ACE (16 conv layers) trial state + fixed-node GFMC": ["Fixed-node GFMC", "trial state: ACE, 16 conv layers", { family: "AFQMC / GFMC" }],
  "ACE+GFMC (GFMC projection on the ACE trial state)": ["Fixed-node GFMC", "trial state: ACE", { family: "AFQMC / GFMC" }],
  "SCALE (1 conv layer) trial state + fixed-node GFMC": ["Fixed-node GFMC", "trial state: SCALE, 1 conv layer", { family: "AFQMC / GFMC" }],
  "SCALE+GFMC (GFMC projection on the SCALE trial state)": ["Fixed-node GFMC", "trial state: SCALE", { family: "AFQMC / GFMC" }],
  // "FN on the state above": resolved per row from VarBench's row order (apply_method_names.mjs).

  // ---------------------------------------------------------------- tensor networks
  "DMRG": ["DMRG", ""],
  // A deterministic energy needs no sigma (RULES.md 6); a bracket its source prints goes to the detail.
  "DMRG (8x4)": ["DMRG", "truncation error ~1e-5; printed -0.736329(9) per site"], // PRB 113, 245104, Fig. 2 caption: "a bond dimension of 8000 with maximum truncation error of ≃1×10−5"; Table I
  "DMRG keeping 4096 states": ["DMRG", "", { bond_dimension: 4096 }],
  "DMRG on the L x L torus, 4096 SU(2) states": ["DMRG", "symmetric: SU(2)", { bond_dimension: 4096 }],
  "DMRG on the L x L torus, 6144 SU(2) states": ["DMRG", "symmetric: SU(2)", { bond_dimension: 6144 }],
  "DMRG on the L x L torus, 8192 SU(2) states": ["DMRG", "symmetric: SU(2)", { bond_dimension: 8192 }],
  "DMRG, extrapolated in the truncation error (4096-8192 SU(2) states)": ["DMRG", "symmetric: SU(2); extrapolated: truncation error → 0 (4096 to 8192 states)"],
  "DMRG (∞)": ["DMRG", "symmetric: SU(2); extrapolated: truncation error → 0 (up to 8192 states)"], // arXiv:1311.5962 Table I column, L = 6 and 8 (the paper states the fit points for L = 10 only)
  "DMRG, truncation-error extrapolated (Torus 4)": ["DMRG", "extrapolated: truncation error → 0"],
  "DMRG, truncation-error extrapolated (Torus 6)": ["DMRG", "extrapolated: truncation error → 0"],
  "SU(2) DMRG, extrapolated (χ→∞, linear fit vs two-site variance), snake path": ["DMRG", "snake path; symmetric: SU(2); extrapolated: χ → ∞ (linear in two-site variance)"],
  "DMRG on TPU (bond dimension = 32768)": ["DMRG", "on TPUs; printed -3.18197(2) per site", { bond_dimension: 32768 }], // PRX Quantum 4, 010317, Fig. 3 caption
  "DMRG (max truncation error ~ 1.0E-12)": ["DMRG", "truncation error ~1e-12"],
  "DMRG (max truncation error ~ 1.0E-13)": ["DMRG", "truncation error ~1e-13"],
  "DMRG (max truncation error ~ 1.0E-14)": ["DMRG", "truncation error ~1e-14"],
  "DMRG (max truncation error ~ 2.8E-12)": ["DMRG", "truncation error ~2.8e-12"],
  "DMRG (MaxTruncError ~1.87E-6, MaxBondDim=10000, Extrapolated Energy = - 251.4628 +/- 0.0019)": ["DMRG", "truncation error ~1.9e-6", { bond_dimension: 10000, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (maxbonddim = 1550, extrapolated energy -12.266149729 +/- 5E-8)": ["DMRG", "", { bond_dimension: 1550, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxBondDim = 1550, Extrap Energy = -12.762823 +/- 2.e-6)": ["DMRG", "", { bond_dimension: 1550, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxBondDim ~1500, Extrap Eng = -9.9450941 +/- 2.9e-7)": ["DMRG", "bond dimension ~1500", { extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxLinkDim = 10000, MaxTruncErr~2.0E-05, extrap energy -48.073 +/- 0.004)": ["DMRG", "truncation error ~2e-5", { bond_dimension: 10000, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxLinkDim = 12000, MaxTruncErr~6.6E-06, extrap energy -23.5658 +/- 0.0003)": ["DMRG", "truncation error ~6.6e-6", { bond_dimension: 12000, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxLinkDim=10000, MaxTruncErr ~ 3.4E-5, Extrap Energy -32.0027 +/- 0.0206)": ["DMRG", "truncation error ~3.4e-5", { bond_dimension: 10000, extrapolated: "extrapolated: truncation error → 0" }],
  "DMRG (MaxBondDim ~ 3200)": ["DMRG", "bond dimension ~3200"],
  "DMRG (MaxBondDim ~3200)": ["DMRG", "bond dimension ~3200"],
  "DMRG (MaxBondDim ~1500)": ["DMRG", "bond dimension ~1500"],
  "DMRG (MaxLinkDim ~ 3200)": ["DMRG", "bond dimension ~3200"],
  "Finite PEPS, gradient optimization": ["PEPS", "gradient optimization"],
  "PEPS (bond dimension = 10)": ["PEPS", "", { bond_dimension: 10 }],
  "PEPS, GO method, D=10, Dc=20": ["PEPS", "Dc = 20, gradient optimization", { bond_dimension: 10 }],
  // Schwarz thesis (Cambridge 2017), ch. 7: PEPS optimised by the projector QMC method for non-linear ansatzes
  "PEPS (D = 2, general pairing reference, sampled contraction)": ["PEPS", "general pairing reference, sampled contraction", { bond_dimension: 2 }],
  "PEPS, GO method, D=8, Dc=16": ["PEPS", "Dc = 16, gradient optimization", { bond_dimension: 8 }],
  "PEPS, gradient optimization (GO) after SU initialization, D=10, Dc=20 (finite, open-boundary 6x6 cluster)": ["PEPS", "Dc = 20, gradient optimization after simple update", { bond_dimension: 10 }],
  "PEPS, gradient optimization (GO) after SU initialization, D=8, Dc=16 (finite, open-boundary 10x10 cluster)": ["PEPS", "Dc = 16, gradient optimization after simple update", { bond_dimension: 8 }],
  "PEPS, gradient optimization (GO) after SU initialization, D=8, Dc=16 (finite, open-boundary 6x6 cluster)": ["PEPS", "Dc = 16, gradient optimization after simple update", { bond_dimension: 8 }],
  "PEPS, simple-update (SU) imaginary-time evolution, D=10, Dc=20 (finite, open-boundary 10x10 cluster)": ["PEPS", "Dc = 20, simple update", { bond_dimension: 10 }],
  "PEPS+D. CNN": ["PEPS + CNN", "deep CNN", { family: "tensor network" }],
  "PEPS+S. CNN": ["PEPS + CNN", "shallow CNN", { family: "tensor network" }],
  "CNN-MPS": ["CNN-MPS", ""],
  "CNN-MPS (h,D,l)=(32,15,20)": ["CNN-MPS", "h = 32, l = 20; symmetric: C4v", { bond_dimension: 15 }], // arXiv:2603.14425 p. 4: C4v enforced for the last 10,000 of 15,000 steps
  "CNN-MPS (h,D,l)=(32,20,20), Marshall sign transformation": ["CNN-MPS", "h = 32, l = 20, Marshall sign", { bond_dimension: 20 }],
  "T-MPS": ["T-MPS", ""],

  // ---------------------------------------------------------------- RNN
  "1D MPS-RNN (bond dimension = 40)": ["1D MPS-RNN", "", { bond_dimension: 40, family: "RNN" }],
  "1D MPS-RNN (bond dimension = 64)": ["1D MPS-RNN", "", { bond_dimension: 64, family: "RNN" }],
  "2D MPS-RNN (bond dimension = 40)": ["2D MPS-RNN", "", { bond_dimension: 40, family: "RNN" }],
  "2D MPS-RNN (bond dimension = 64)": ["2D MPS-RNN", "", { bond_dimension: 64, family: "RNN" }],
  "Tensor-RNN (bond dimension = 40)": ["Tensor-RNN", "", { bond_dimension: 40 }],
  "Tensor-RNN (bond dimension = 64)": ["Tensor-RNN", "", { bond_dimension: 64 }],
  "1D LRU (linear recurrent unit) NQS, iterative retraining from cold start": ["LRU", "iterative retraining from a cold start", { family: "RNN" }],
  "1DRNN (3-layer GRU, 100 memory units)": ["RNN", "3-layer GRU, 100 memory units"],
  "2D Gated RNN": ["2D RNN", "gated"],
  "2D Recurrent Neural Network (2DRNN)": ["2D RNN", ""],
  "2D RNN wavefunction (best variational)": ["2D RNN", ""],
  "2D RNN wavefunction (iterative retraining, s=4.0, r=0.158)": ["2D RNN", "iterative retraining, s = 4.0, r = 0.158"],
  "2D RNN wavefunction, zero-variance extrapolation": ["2D RNN", "extrapolated: variance → 0"],
  "2D tensorized-GRU RNN wavefunction, best variational": ["2D RNN", "tensorized GRU"],
  "2D tensorized-GRU RNN, zero-variance extrapolation": ["2D RNN", "tensorized GRU; extrapolated: variance → 0"],
  "2D minGRU (ours)": ["minGRU", "6 layers, d_h = 512, b = 2; symmetric: C4v"], // arXiv:2605.13807 Table 4: the cold-start network
  "2D minGRU, 3 layers, c4v symmetry, iterative retraining (PSR-NQS)": ["minGRU", "3 layers, d_h = 256, b = 2, iterative retraining; symmetric: C4v"], // Table 5
  "2D pRNN wave function (Marshall-sign-rotated, GRU cell, d_h=200) + Adam optimizer": ["pRNN", "GRU, hidden dimension 200, Marshall sign, Adam"],
  "2D pRNN wave function (Marshall-sign-rotated, GRU cell, d_h=200) + minSR optimizer (regularized)": ["pRNN", "GRU, hidden dimension 200, Marshall sign, MinSR"],
  "Adaptive RNN (hidden dim 32->256, doubling)": ["Adaptive RNN", "hidden dimension 32 → 256"],
  "Adaptive RNN with Early Stopping (hidden dim 2->256)": ["Adaptive RNN", "hidden dimension 2 → 256, early stopping"],
  "Static RNN (hidden dim 256)": ["RNN", "hidden dimension 256"],
  "LSTM": ["LSTM", ""],
  "RNN": ["RNN", ""],
  "RNN (zero-variance)": ["2D RNN", "extrapolated: variance → 0"], // arXiv:2502.17144 Table III: the paper's 2D RNN, as its other rows
  "RNN + translational symmetry": ["RNN", "symmetric: translations"],

  // ---------------------------------------------------------------- transformer / ViT
  "ViT": ["ViT", ""],
  "ViT with Spatial Attention, zero-variance extrapolation": ["ViT", "spatial attention, b = 4; extrapolated: variance → 0"], // arXiv:2602.02665 Sec. V.2: "b = 4 for the square lattice"
  "ViT with symmetry restoration": ["ViT", "spatial attention, b = 4; projected: translations, C4v"], // arXiv:2602.02665 Sec. IV: "full point-group (C4v) symmetry [-0.496732(1)]"
  "ViT with Spatial Attention, translations + C6v projection": ["ViT", "spatial attention, b = 3; projected: translations, C6v"], // arXiv:2602.02665 Table 1 (triangular)
  "ViT with Spatial Attention, zero-variance extrapolation (triangular)": ["ViT", "spatial attention, b = 3; extrapolated: variance → 0"],
  "Deep ViT": ["ViT", "factored attention, h = 12, d = 72, b = 2, 8 layers; projected: translations, C4v, spin parity"], // Rende et al., Commun. Phys. 7, 260, Sec. II and Eq. (12)
  "Factored attention (ViT, h=10,d=60,b=2,nl=4)": ["ViT", "factored attention, h = 10, d = 60, b = 2, 4 layers"],
  "Decoupled attention (ViT, h=10,d=60,b=2,nl=4)": ["ViT", "decoupled attention, h = 10, d = 60, b = 2, 4 layers"],
  "T5 attention (ViT, h=10,d=60,b=2,nl=4)": ["ViT", "T5 attention, h = 10, d = 60, b = 2, 4 layers"],
  "Factored-attention transformer (improved, Ns = 2^14, Np = 434760)": ["ViT", "factored attention, improved", { parameters: 434760, samples: 16384 }],
  "Convolutional transformer wave function (CTWF)": ["CTWF", ""],
  "Holographic Quantum Transformer (HQT)": ["HQT", ""],
  "Holographic Quantum Transformer (HQT), zero-shot 8x8->10x10 transfer": ["HQT", "8x8-trained model transferred to 10x10, then 50 iterations with the backbone frozen and 60 with it unfrozen on 10x10 (110 iterations, Fig. 3)"],
  "HQT (Ours)": ["HQT", ""],
  "HQT (Ours), Cold Start": ["HQT", "cold start"],
  "HQT, coarse phase scan": ["HQT", "coarse phase scan"], // arXiv:2607.00398 Table 2 (rows flagged in scripts/defects.mjs)
  // The held low-confidence rows of the 2026-11-29 screen, landed 2026-12-02.
  "PEPS D = 2": ["PEPS", "exact summation over all configurations", { bond_dimension: 2 }], // arXiv:1908.09359 Table III, 12-site kagome torus: gradient optimization with the energy summed exactly, no Monte Carlo sampling (Sec. III.B)
  "PEPS D = 3": ["PEPS", "exact summation over all configurations", { bond_dimension: 3 }],
  "PEPS D = 4": ["PEPS", "exact summation over all configurations", { bond_dimension: 4 }],
  "PEPS D = 5": ["PEPS", "exact summation over all configurations", { bond_dimension: 5 }],
  "PEPS D = 6": ["PEPS", "exact summation over all configurations", { bond_dimension: 6 }],
  "PEPS D = 7": ["PEPS", "exact summation over all configurations", { bond_dimension: 7 }],
  "PEPS D = 8": ["PEPS", "exact summation over all configurations", { bond_dimension: 8 }],
  "CNN (3531 parameters)": ["CNN", "", { parameters: 3531 }], // arXiv:2108.13830 Sec. 4.3
  "CNN (16249 parameters)": ["CNN", "", { parameters: 16249 }],
  "CNN (106529 parameters)": ["CNN", "", { parameters: 106529 }],
  "CNN (6x6, no symmetry)": ["CNN", ""],
  "DMRG (bond dimension chi up to 600)": ["DMRG", "χ up to 600"], // arXiv:2211.05504 Fig. 2 caption
  "tensor-backflow p=1 (one Lanczos step)": ["Tensor backflow", LANCZOS(1)], // arXiv:2609.22618 Table I
  "tensor-backflow, C4 rotation projection R with lambda_G = +1, no Lanczos step": ["Tensor backflow", "λ_G = +1; projected: C4"], // arXiv:2609.22618 Sec. III.B
  "tensor-backflow, C4 rotation projection R with lambda_G = -1, no Lanczos step": ["Tensor backflow", "λ_G = -1; projected: C4"],
  "Gutzwiller-projected SL-[pi,pi], VMC, theta -> 0 limit": ["VMC", "SL-[π,π]; extrapolated: θ → 0 (θ-flux insertion)"], // arXiv:1105.0341
  "PITQS": ["PITQS", ""],
  "TQS": ["TQS", ""],
  "Transformer backflow": ["Transformer backflow", ""],
  "Transformer backflow + MARCH optimizer": ["Transformer backflow", "MARCH"],
  "Transformer backflow + MARCH optimizer, zero-variance extrapolation": ["Transformer backflow", "MARCH; extrapolated: variance → 0"],
  "NQS (transformer-based backflow ansatz)": ["Transformer backflow", ""],
  "Det": ["Transformer backflow", "Slater determinant", { family: "transformer / ViT" }],
  "Det, T": ["Transformer backflow", "Slater determinant; projected: translations", { family: "transformer / ViT" }],
  "Det-PH": ["Transformer backflow", "particle-hole determinant", { family: "transformer / ViT" }],
  "Pfaffian": ["Transformer backflow", "Pfaffian", { family: "transformer / ViT" }],
  // PRB 113, 245104 (arXiv:2510.11710), Appendix E Table I: every row is a ViT-parametrised state;
  // Symm-ViT is projected onto a space-group irrep, Symm-ViT-Ti is the translation-invariant sum
  // (Eq. 11). Architecture (h = 8, d = 64, b = 2, 2 layers) is common to all rows and left out.
  "HFDS-ViT, 8x8 torus": ["HFDS-ViT", "22 hidden fermions"],
  "HFDS Symm-ViT-Ti, 8x8 torus": ["HFDS-ViT", "ViT-Ti, 22 hidden fermions, k = (π/2, π/2); symmetric: translations"],
  "JBf-ViT (vision transformer backflow), 8x8 torus": ["JBf-ViT", "1 determinant"],
  "JBf Symm-ViT-Ti, 8x8 torus": ["JBf-ViT", "ViT-Ti, 1 determinant, k = (π/2, π/2); symmetric: translations"],

  // ---------------------------------------------------------------- CNN / ResNet
  "CNN": ["CNN", ""],
  "CNN (Choo et al.)": ["CNN", ""], // 8 x 8 values of Choo, Neupert & Carleo, first printed in arXiv:2104.14869 Table I
  "CNN (Li et al. 2022, sunway supercomputer)": ["CNN", ""],
  "CNN1": ["CNN", `CNN1, ${LANCZOS(1)}`], // Liang et al., MLST 4, 015035, Table 1 caption: "achieved by CNN1 with 106 529 parameters ... the Lanczos step with p = 1"
  "CNN NQS with symmetry projections": ["CNN", "projected: unspecified"],
  "CQNS": ["CNN", "M = 128, K = 9, replica-exchange MD"], // arXiv:1807.09422 Table I ("calculated by CQNS"; M = 128, K = 9), Sec. III
  "CNN1 (VMC, 100 SR steps)": ["CNN", "100 SR steps"],
  "CNN amplitude+phase NQS, O-tilde method (SR), Eq.(22)": ["CNN", "amplitude and phase, Õ method with SR"],
  "NQS (CNN+FCN sign-structure ansatz, 2745 parameters, 2000 MC samples), best-performing O-tilde method (Eq.22) with SR": ["CNN", "FCN sign structure, Õ method with SR", { parameters: 2745, samples: 2000, family: "CNN / ResNet" }],
  "Deep CNN": ["CNN", "deep"],
  "Shallow CNN": ["CNN", "shallow"],
  "S. CNN": ["CNN", "shallow"],
  "A5 residual-CNN, LR=0.002, seed 9 (HPO-selected)": ["ResNet", "A5, learning rate 0.002, seed 9"],
  "A5 residual-CNN, LR=0.005, seed 8 (HPO-selected)": ["ResNet", "A5, learning rate 0.005, seed 8"],
  "A9 residual-CNN (wide-shallow), LR=0.008, seed 9 (HPO-selected)": ["ResNet", "A9 wide-shallow, learning rate 0.008, seed 9"],
  // Chen & Heyl, Nat. Phys. 20, 1476 (arXiv:2302.01941): layers and channels from the authors' MinSR
  // examples/measure.py and figure data (ResNet1 146,320 parameters; ResNet2 1,071,488 and 34,944).
  "ResNet1 (MinSR)": ["ResNet", "64 conv layers, 16 channels, MinSR"],
  // One printed label, two networks: the legend "ResNet2 (MinSR)" is the 16x16 network in Fig. 2c and the 10x10
  // one (more than one million parameters, p. 3) in Fig. 2b.
  "ResNet2 (MinSR)": ["ResNet", "16 conv layers, 16 channels, MinSR", { instance_detail: { "J1J2/square_100_P_0.5": "30 conv layers, 64 channels, more than one million parameters, MinSR" } }],
  // The 34,944-parameter ResNet2 on 10x10, labelled as in the authors' figure data (data/Fig2b.csv), which is
  // where its energy is printed; Rende et al. quote it as a 146,320-parameter "Deep CNN".
  "ResNet2": ["ResNet", "16 conv layers, 16 channels, MinSR"],
  "ResNet2 MinSR, zero-variance extrapolation": ["ResNet", "MinSR; extrapolated: variance → 0"],
  "ConvNext (6,3,3)[2,2], 2.6e5 params": ["ConvNeXt", "(6,3,3)[2,2]", { parameters: 2.6e5 }],
  "aCNN(C4)": ["aCNN", "symmetric: C4"],
  "aCNN(C4v)": ["aCNN", "symmetric: C4v"],
  "aCNN, sign structure fixed to the exact (ED) one": ["aCNN", "sign structure from ED"],
  "aCNN": ["aCNN", "sign structure from ED"], // arXiv:2308.09664v2 Table 4 row "aCNN"; caption: "The aCNN is optimized with the exact sign structure from ED."
  "GCNN": ["GCNN", ""],
  "GCNN (6 layers, 6 feature maps), symmetric ansatz": ["GCNN", "6 layers, 6 feature maps; symmetric: unspecified"],
  "GCNN (deep group-convolutional network)": ["GCNN", ""],
  "GCNN (deep group-equivariant CNN)": ["GCNN", ""],
  "GCNN + Lanczos step": ["GCNN", LANCZOS(1)],
  "GCNN, spinon pair-density-wave state (chi0, P_Z2 = -1, q = (pi, pi/sqrt3))": ["GCNN", "spinon pair-density-wave state (χ0, P_Z2 = −1, q = (π, π/√3))"],
  "Group CNN": ["GCNN", ""],
  // QMBL: Open Problems entries (scripts/import_open_problems.mjs): the published string is the entry's system.
  "GCNN with Marshall-sign prefactor (Claude Code)": ["GCNN", "Marshall-sign prefactor; symmetric: translations, point group"],
  "Group CNN (deep, symmetry-projected)": ["GCNN", "deep; projected: unspecified"],
  "Lattice Convolutional Network": ["LCN", "", { family: "CNN / ResNet" }],
  "NAQS": ["NAQS", ""],
  "ACE (16 conv layers) + full symmetry projection": ["ACE", "16 conv layers; projected: full symmetry group"],
  "ACE (16 conv layers), no explicit symmetry": ["ACE", "16 conv layers"],
  "ACE (16 conv layers), no symmetry projection": ["ACE", "16 conv layers"],
  "ACE (Accurate Convolutional ansatz for lattice Electrons; deep convolutional backflow NQS)": ["ACE", ""],
  "SCALE (1 conv layer), no symmetry projection": ["SCALE", "1 conv layer"],
  "SCALE (Sparse Convolutional Ansatz for Lattice Electrons; efficient backflow NQS)": ["SCALE", ""],

  // ---------------------------------------------------------------- RBM
  "RBM (alpha = 1)": ["RBM", "α = 1"],
  // Lin, He & Lu, Chin. Phys. B 31, 080203 (2022): complex RBM by SR, and fixed-node GFMC guided by its
  // real part (PCA); alpha = n_f, the hidden-to-visible ratio, is printed for 4 x 4 and 6 x 6 only
  "RBM (alpha = 2)": ["RBM", "α = 2"],
  "RBM (alpha = 12)": ["RBM", "α = 12"],
  "RBM (VMC, stochastic reconfiguration)": ["RBM", ""],
  "Fixed-node GFMC (RBM guiding function)": ["Fixed-node GFMC", "trial state: RBM", { family: "AFQMC / GFMC" }],
  "Fixed-node GFMC (RBM guiding function, alpha = 2)": ["Fixed-node GFMC", "trial state: RBM, α = 2", { family: "AFQMC / GFMC" }],
  "Fixed-node GFMC (RBM guiding function, alpha = 12)": ["Fixed-node GFMC", "trial state: RBM, α = 12", { family: "AFQMC / GFMC" }],
  // Chen, Hendry, Weinberg & Feiguin (arXiv:2206.14307) use psi_KL in every run: an RBM made even
  // under spin flip by dropping its biases (Eq. 3), projected on momentum and C4v (Eqs. 4-6).
  "RBM wave function": ["RBM", "symmetric: spin parity (even); projected: momentum, C4v"],
  "RBM wave function, no Lanczos": ["RBM", "symmetric: spin parity (even); projected: momentum, C4v"],
  "RBM wave function + 1-step Lanczos recursion": ["RBM", `${LANCZOS(1)}; symmetric: spin parity (even); projected: momentum, C4v`],
  "RBM wave function + 2-step Lanczos recursion": ["RBM", `${LANCZOS(2)}; symmetric: spin parity (even); projected: momentum, C4v`],
  "RBM with symmetry projections": ["RBM", "projected: unspecified"],
  // Nomura's uploads count one half of the network: every RBM of the paper has M/2 complex- and
  // M/2 real-parameter hidden units, and the stored energies are the M = 144 and 192 states of Fig. 3.
  "RBM with momentum (K=0), spin-parity (even S), and point-group (A1) projections, 72 hidden units": ["RBM", "144 hidden units (72 complex, 72 real); projected: K = 0, spin parity (even), A1"],
  "RBM with momentum (K=0), spin-parity (even S), and point-group (A1) projections, 96 hidden units": ["RBM", "192 hidden units (96 complex, 96 real); projected: K = 0, spin parity (even), A1"],
  "RBM+PP with momentum (K=0), spin-parity (even S), and point-group (A1) projections, 16 hidden units": ["RBM + PP", "16 hidden units; projected: K = 0, spin parity (even), A1"],
  "RBM+PP (momentum, spin-parity and simplified point-group projections, 16 hidden units, no sublattice structure)": ["RBM + PP", "16 hidden units, no sublattice structure; projected: momentum, spin parity, point group (simplified)"],
  "RBM+PP": ["RBM + PP", "4x4 sublattice structure; projected: momentum, spin parity, point group (simplified)"], // arXiv:2005.14142v1-v3 Table I, "Raw data of RBM+PP ground-state energy in Fig. 10", 8 x 8 with the 4 x 4 sublattice structure
  "RBM-fermionic": ["RBM", "fermionic"],
  "mVMC + RBM (as quoted)": ["mVMC + RBM", ""],
  "many-variable Gutzwiller-projected spinon-mean-field + RBM (mVMC, Ref. [7])": ["mVMC + RBM", ""],
  "mVMC-RBM (PP + RBM, spin-parity even)": ["mVMC + RBM", "projected: spin parity (even)"],
  "spin-parity mVMC-RBM/Lanczos (PP + RBM + 1st Lanczos step, spin-parity even, random initial state)": ["mVMC + RBM", "1 Lanczos step, random initial state; projected: spin parity (even)"],
  "mVMC (PP + RBM + 1st step Lanczos, spin-parity projection, Number of RBM neurons: 128)": ["mVMC + RBM", "1 Lanczos step, 128 RBM neurons; projected: spin parity"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos (Ncond = 214), alpha = 1, with 4x4 RBM subspace": ["mVMC + RBM", "Lanczos steps, α = 1, 4x4 RBM subspace; projected: SU(2), K = 0"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos (Ne = 214), alpha = 2, with 1x1 RBM subpsace": ["mVMC + RBM", "Lanczos steps, α = 2, 1x1 RBM subspace; projected: SU(2), K = 0"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=4), alpha = 4": ["mVMC + RBM", "Lanczos steps, α = 4; projected: SU(2), K = 0"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=4), alpha = 8 with 1x1 RBM subspace": ["mVMC + RBM", "Lanczos steps, α = 8, 1x1 RBM subspace; projected: SU(2), K = 0"],
  // The computing group's overview (VarBench Hubbard/supplements/Imada_group_overview.md) and run
  // inputs (varbench/methods scripts/Hubbard/.../mVMC/dat_input_makedef.txt) give the network sizes.
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=8)": ["mVMC + RBM", "Lanczos steps, α = 2, 4x4 RBM subspace; projected: SU(2), K = 0"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=8) (Ne = 64), alpha = 8 with 1x1 RBM-subspace": ["mVMC + RBM", "Lanczos steps, α = 4; projected: SU(2), K = 0"], // the string's alpha = 8 belongs to the earlier run the number replaced
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=8), alpha = 1": ["mVMC + RBM", "Lanczos steps, α = 1; projected: SU(2), K = 0"],
  "mVMC with SU(2) and momentum projections (gamma point) + RBM + Lanczos, (U=8), alpha = 8 with 1x1 RBM subspace": ["mVMC + RBM", "Lanczos steps, α = 8, 1x1 RBM subspace; projected: SU(2), K = 0"],

  // ---------------------------------------------------------------- classic VMC
  "mVMC (PP + 1st step Lanczos, spin-parity projection, C3 point-group projection)": ["mVMC", "1 Lanczos step; projected: spin parity, C3"],
  "mVMC (PP, spin-parity even, C3 projection), max.-flippable dimer initial state": ["mVMC", "max.-flippable dimer initial state; projected: spin parity (even), C3"],
  "mVMC (PP, spin-parity even, C3 projection), random initial state": ["mVMC", "random initial state; projected: spin parity (even), C3"],
  "mVMC (PP, spin-parity even), max.-flippable dimer initial state": ["mVMC", "max.-flippable dimer initial state; projected: spin parity (even)"],
  "mVMC (PP, spin-parity even), random initial state": ["mVMC", "random initial state; projected: spin parity (even)"],
  "mVMC/Lanczos (PP + 1st Lanczos step, spin-parity even, C3 projection), random initial state": ["mVMC", "1 Lanczos step, random initial state; projected: spin parity (even), C3"],
  "mVMC/Lanczos (PP + 1st Lanczos step, spin-parity even), max.-flippable dimer initial state": ["mVMC", "1 Lanczos step, max.-flippable dimer initial state; projected: spin parity (even)"],
  "mVMC/Lanczos (PP + 1st Lanczos step, spin-parity even), random initial state": ["mVMC", "1 Lanczos step, random initial state; projected: spin parity (even)"],
  "mVMC and mVMC/Lanczos, extrapolated in the variance": ["mVMC", "Lanczos steps; extrapolated: variance → 0"],
  "mVMC variance extrapolation (max. flip. initial state)": ["mVMC", "max.-flippable dimer initial state; extrapolated: variance → 0"],
  "mVMC variance extrapolation (random initial state)": ["mVMC", "random initial state; extrapolated: variance → 0"],
  "mVMC with SU(2) and point group projection": ["mVMC", "projected: SU(2), point group"],
  "mVMC with SU(2) and symmetry projections": ["mVMC", "projected: SU(2), unspecified"],
  // Liu, Zhai, Peng, Gu & Chan, PRL 134, 256502 (arXiv:2502.13454): fPEPS by simple update (SU) and gradient
  // optimisation (GO) at each D, SU(2) DMRG at each m and extrapolated in the truncated weight (2026-11-09)
  "fPEPS (D = 4), simple update": ["fPEPS", "D = 4, simple update", { bond_dimension: 4 }],
  "fPEPS (D = 4), gradient optimization": ["fPEPS", "D = 4, gradient optimization", { bond_dimension: 4 }],
  "DMRG (SU(2), m = 500)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 500 }],
  "fPEPS (D = 6), simple update": ["fPEPS", "D = 6, simple update", { bond_dimension: 6 }],
  "fPEPS (D = 6), gradient optimization": ["fPEPS", "D = 6, gradient optimization", { bond_dimension: 6 }],
  "DMRG (SU(2), m = 1000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 1000 }],
  "fPEPS (D = 8), simple update": ["fPEPS", "D = 8, simple update", { bond_dimension: 8 }],
  "fPEPS (D = 8), gradient optimization": ["fPEPS", "D = 8, gradient optimization", { bond_dimension: 8 }],
  "DMRG (SU(2), m = 1500)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 1500 }],
  "fPEPS (D = 10), simple update": ["fPEPS", "D = 10, simple update", { bond_dimension: 10 }],
  "fPEPS (D = 10), gradient optimization": ["fPEPS", "D = 10, gradient optimization", { bond_dimension: 10 }],
  "DMRG (SU(2), m = 2000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 2000 }],
  "fPEPS (D = 12), simple update": ["fPEPS", "D = 12, simple update", { bond_dimension: 12 }],
  "fPEPS (D = 12), gradient optimization": ["fPEPS", "D = 12, gradient optimization", { bond_dimension: 12 }],
  "DMRG (SU(2), m = 2500)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 2500 }],
  "fPEPS (D = 14), simple update": ["fPEPS", "D = 14, simple update", { bond_dimension: 14 }],
  "fPEPS (D = 14), gradient optimization": ["fPEPS", "D = 14, gradient optimization", { bond_dimension: 14 }],
  "DMRG (SU(2)), extrapolated in the truncated weight": ["DMRG", "symmetric: SU(2); extrapolated: truncation error → 0"],
  "fPEPS (D = 16), simple update": ["fPEPS", "D = 16, simple update", { bond_dimension: 16 }],
  "fPEPS (D = 16), gradient optimization": ["fPEPS", "D = 16, gradient optimization", { bond_dimension: 16 }],
  "DMRG (SU(2), m = 16000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 16000 }],
  "DMRG (SU(2), m = 8000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 8000 }],
  "DMRG (SU(2), m = 18000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 18000 }],
  "DMRG (SU(2), m = 9000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 9000 }],
  "DMRG (SU(2), m = 20000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 20000 }],
  "DMRG (SU(2), m = 10000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 10000 }],
  "DMRG (SU(2), m = 22000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 22000 }],
  "DMRG (SU(2), m = 11000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 11000 }],
  "DMRG (SU(2), m = 24000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 24000 }],
  "DMRG (SU(2), m = 12000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 12000 }],
  "fPEPS (D = 18), simple update": ["fPEPS", "D = 18, simple update", { bond_dimension: 18 }],
  "fPEPS (D = 18), gradient optimization": ["fPEPS", "D = 18, gradient optimization", { bond_dimension: 18 }],
  "fPEPS (D = 20), simple update": ["fPEPS", "D = 20, simple update", { bond_dimension: 20 }],
  "fPEPS (D = 20), gradient optimization": ["fPEPS", "D = 20, gradient optimization", { bond_dimension: 20 }],
  "DMRG (SU(2), m = 32000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 32000 }],
  "DMRG (SU(2), m = 28000)": ["DMRG", "symmetric: SU(2)", { bond_dimension: 28000 }],
  "fPEPS (D = 24), simple update": ["fPEPS", "D = 24, simple update", { bond_dimension: 24 }],
  "fPEPS (D = 28), simple update": ["fPEPS", "D = 28, simple update", { bond_dimension: 28 }],
  "fPEPS (D = 4, diagonal stripe), simple update": ["fPEPS", "D = 4, diagonal stripe, simple update", { bond_dimension: 4 }],
  "fPEPS (D = 6, diagonal stripe), simple update": ["fPEPS", "D = 6, diagonal stripe, simple update", { bond_dimension: 6 }],
  "fPEPS (D = 8, diagonal stripe), simple update": ["fPEPS", "D = 8, diagonal stripe, simple update", { bond_dimension: 8 }],
  "fPEPS (D = 10, diagonal stripe), simple update": ["fPEPS", "D = 10, diagonal stripe, simple update", { bond_dimension: 10 }],
  "fPEPS (D = 12, diagonal stripe), simple update": ["fPEPS", "D = 12, diagonal stripe, simple update", { bond_dimension: 12 }],
  "fPEPS (D = 14, diagonal stripe), simple update": ["fPEPS", "D = 14, diagonal stripe, simple update", { bond_dimension: 14 }],
  "fPEPS (D = 16, diagonal stripe), simple update": ["fPEPS", "D = 16, diagonal stripe, simple update", { bond_dimension: 16 }],
  "fPEPS (D = 18, diagonal stripe), simple update": ["fPEPS", "D = 18, diagonal stripe, simple update", { bond_dimension: 18 }],
  "fPEPS (D = 20, diagonal stripe), simple update": ["fPEPS", "D = 20, diagonal stripe, simple update", { bond_dimension: 20 }],
  "fPEPS (D = 24, diagonal stripe), simple update": ["fPEPS", "D = 24, diagonal stripe, simple update", { bond_dimension: 24 }],
  "fPEPS (D = 4, vertical stripe), simple update": ["fPEPS", "D = 4, vertical stripe, simple update", { bond_dimension: 4 }],
  "fPEPS (D = 4, horizontal stripe), simple update": ["fPEPS", "D = 4, horizontal stripe, simple update", { bond_dimension: 4 }],
  "fPEPS (D = 6, vertical stripe), simple update": ["fPEPS", "D = 6, vertical stripe, simple update", { bond_dimension: 6 }],
  "fPEPS (D = 6, horizontal stripe), simple update": ["fPEPS", "D = 6, horizontal stripe, simple update", { bond_dimension: 6 }],
  "fPEPS (D = 8, vertical stripe), simple update": ["fPEPS", "D = 8, vertical stripe, simple update", { bond_dimension: 8 }],
  "fPEPS (D = 8, horizontal stripe), simple update": ["fPEPS", "D = 8, horizontal stripe, simple update", { bond_dimension: 8 }],
  "fPEPS (D = 10, vertical stripe), simple update": ["fPEPS", "D = 10, vertical stripe, simple update", { bond_dimension: 10 }],
  "fPEPS (D = 10, horizontal stripe), simple update": ["fPEPS", "D = 10, horizontal stripe, simple update", { bond_dimension: 10 }],
  "fPEPS (D = 12, vertical stripe), simple update": ["fPEPS", "D = 12, vertical stripe, simple update", { bond_dimension: 12 }],
  "fPEPS (D = 12, horizontal stripe), simple update": ["fPEPS", "D = 12, horizontal stripe, simple update", { bond_dimension: 12 }],
  "fPEPS (D = 14, vertical stripe), simple update": ["fPEPS", "D = 14, vertical stripe, simple update", { bond_dimension: 14 }],
  "fPEPS (D = 14, horizontal stripe), simple update": ["fPEPS", "D = 14, horizontal stripe, simple update", { bond_dimension: 14 }],
  "fPEPS (D = 16, vertical stripe), simple update": ["fPEPS", "D = 16, vertical stripe, simple update", { bond_dimension: 16 }],
  "fPEPS (D = 16, horizontal stripe), simple update": ["fPEPS", "D = 16, horizontal stripe, simple update", { bond_dimension: 16 }],
  "fPEPS (D = 18, vertical stripe), simple update": ["fPEPS", "D = 18, vertical stripe, simple update", { bond_dimension: 18 }],
  "fPEPS (D = 18, horizontal stripe), simple update": ["fPEPS", "D = 18, horizontal stripe, simple update", { bond_dimension: 18 }],
  "fPEPS (D = 20, vertical stripe), simple update": ["fPEPS", "D = 20, vertical stripe, simple update", { bond_dimension: 20 }],
  "fPEPS (D = 20, horizontal stripe), simple update": ["fPEPS", "D = 20, horizontal stripe, simple update", { bond_dimension: 20 }],
  "fPEPS (D = 24, vertical stripe), simple update": ["fPEPS", "D = 24, vertical stripe, simple update", { bond_dimension: 24 }],
  "fPEPS (D = 24, horizontal stripe), simple update": ["fPEPS", "D = 24, horizontal stripe, simple update", { bond_dimension: 24 }],
  "fPEPS (D = 28, vertical stripe), simple update": ["fPEPS", "D = 28, vertical stripe, simple update", { bond_dimension: 28 }],
  "fPEPS (D = 28, horizontal stripe), simple update": ["fPEPS", "D = 28, horizontal stripe, simple update", { bond_dimension: 28 }],
  "VMC": ["VMC", ""],
  "VMC (p = 2)": ["VMC", LANCZOS(2)],
  "VMC, p = 0 Lanczos steps": ["VMC", ""],
  "VMC + 1 Lanczos step": ["VMC", LANCZOS(1)],
  "VMC + 2 Lanczos steps": ["VMC", LANCZOS(2)],
  "VMC + Lanczos steps, extrapolated in the variance": ["VMC", "Lanczos steps; extrapolated: variance → 0"],
  "VMC with Dirac spin liquid + Jastrow": ["VMC", "Dirac spin liquid + Jastrow"],
  "VMC with Dirac+field+Jastrow": ["VMC", "Dirac spin liquid + field + Jastrow"],
  "VMC with fermions (flux+neel+Jastrow)": ["VMC", "fermions, flux + Néel + Jastrow"],
  "VMC with projected BCS (Z2 spin liquid)": ["VMC", "projected BCS, Z2 spin liquid"],
  "Gutzwiller-projected 120° magnetic state (π-flux hopping)": ["VMC", "120° order, π-flux hopping"], // arXiv:1512.03356 Table I
  "Gutzwiller-projected U(1) Dirac spin liquid": ["VMC", "U(1) Dirac spin liquid"],
  "Jastrow-Gutzwiller": ["VMC", "Jastrow-Gutzwiller"], // as arXiv:2602.02665 Table 1 prints it
  "p-BCS (projected BCS + spin Jastrow)": ["VMC", "projected BCS + spin Jastrow"],
  "RVB wave function": ["VMC", "RVB"],
  "pBCS (projected BCS, Delta_AF = 0, no Jastrow factor)": ["VMC", "projected BCS, Δ_AF = 0, no Jastrow factor"], // arXiv:0905.4854 Table 1.1
  "Entangled-plaquette state (EPS), 16-site plaquettes": ["EPS", "16-site plaquettes", { family: "classic VMC" }],
  "VMC with projected fermions + Jastrow": ["VMC", "projected fermions + Jastrow"],
  "VMC, Gutzwiller-projected U(1) Dirac spin liquid (NN hopping, [0,pi] flux, no Jastrow), periodic-antiperiodic spinon boundary conditions": ["VMC", "U(1) Dirac spin liquid, [0,π] flux, periodic-antiperiodic spinon boundaries"],
  "VMC, Gutzwiller-projected U(1) Dirac spin liquid (NN hopping, [0,pi] flux, no Jastrow), periodic-periodic spinon boundary conditions": ["VMC", "U(1) Dirac spin liquid, [0,π] flux, periodic spinon boundaries"],
  "VMC, Gutzwiller-projected U(1) Dirac spin liquid SL-[0,pi], mixed spinon boundary conditions": ["VMC", "U(1) Dirac spin liquid, [0,π] flux, mixed spinon boundaries"],
  "DSL": ["VMC", `Gutzwiller-projected fermions (Dirac spin liquid), ${LANCZOS(2)}`], // arXiv:1601.06018 Table III, L = 12, column group DSL, 2-LS
  "Gutzwiller-projected mean field fermionic VMC": ["VMC", "Gutzwiller-projected fermions"],
  "AF + d+ + SFL/J/1Ls": ["VMC", `Gutzwiller-projected AF + d+id + staggered-flux mean field, spin Jastrow, ${LANCZOS(1)}`, { family: "classic VMC" }], // cond-mat/0509520 Table I: "our best wave-function"
  "Projected mean field ansatz": ["VMC", "projected mean field"],
  "Generalized RVB ansatz, unrestricted VMC optimization (no quantum-number projection)": ["VMC", "generalized RVB"],
  "EPS": ["EPS", "entangled-plaquette states, VMC", { family: "classic VMC" }], // arXiv:0905.3898 Tables II and IV, column "This work"; "Entangled-Plaquette States (EPS)"
  "Jastrow baseline": ["Jastrow", ""],
  "VMC Determinant Slater-Jastrow (RBM) Ansatz": ["Slater-Jastrow", "RBM Jastrow"],
  "VMC Determinant Slater-Jastrow (RBM) Ansatz with K=0 projections (symmetric wrt translations)": ["Slater-Jastrow", "RBM Jastrow; projected: K = 0"],
  "VMC Determinant Slater-Backflow-Jastrow (RBM) Ansatz with K=0 projections (symmetric wrt translations)": ["Slater-backflow-Jastrow", "RBM Jastrow; projected: K = 0"],
  "VMC stripe length=8 (+Jastrow and backflow)": ["VMC", "stripe λ = 8 + Jastrow + backflow"],
  "VMC uniform state (+Jastrow and backflow)": ["VMC", "uniform + Jastrow + backflow"],
  "VMC with Neel AF (+Jastrow and backflow)": ["VMC", "Néel + Jastrow + backflow"],
  "VMC with stripe of wavelength 6 (+Jastrow and backflow)": ["VMC", "stripe λ = 6 + Jastrow + backflow"],
  "VMC with stripe of wavelength 8 (+Jastrow and backflow)": ["VMC", "stripe λ = 8 + Jastrow + backflow"],
  "VMC with uniform BCS (+Jastrow and backflow)": ["VMC", "uniform BCS + Jastrow + backflow"],
  "VMC with uniform BCS pairing (+Jastrow and backflow)": ["VMC", "uniform BCS + Jastrow + backflow"],
  "VMC with uniform BCS pairing and Neel AF (+Jastrow and backflow)": ["VMC", "uniform BCS + Néel + Jastrow + backflow"],
  "VMC with uniform pairing (+Jastrow and backflow)": ["VMC", "uniform BCS + Jastrow + backflow"],

  // ---------------------------------------------------------------- mean field
  "HF": ["Hartree-Fock", ""],
  "HB K = 0 (HF)": ["Hartree-Fock", ""],
  "HB K = 0": ["Hartree-Fock", ""], // arXiv:2606.00924 text, "(HB K = 0)": the depth-0 state is Hartree-Fock

  // ---------------------------------------------------------------- backflow / Pfaffian
  "HB K = 1": ["Hierarchical backflow", "K = 1"],
  "HB K=1": ["Hierarchical backflow", "K = 1"],
  "Hierarchical Backflow (HB) VMC, path depth K=1": ["Hierarchical backflow", "K = 1"],
  "HB K = 2": ["Hierarchical backflow", "K = 2"],
  "HB K=2": ["Hierarchical backflow", "K = 2"],
  "Hierarchical Backflow (HB) VMC, path depth K=2": ["Hierarchical backflow", "K = 2"],
  "Residual Hierarchical Backflow (RHB) VMC (HB K=2 backbone + FNN, Ndet=5, Nneuron=100)": ["Residual hierarchical backflow", "K = 2 + FNN, 5 determinants, 100 neurons"],
  "RHB (hierarchical backflow K = 2 + nonlocal FNN factor, Ndet = 5, Nneuron = 100)": ["Residual hierarchical backflow", "K = 2 + FNN, 5 determinants, 100 neurons"],
  "RHB (HB K=2 backbone + FNN)": ["Residual hierarchical backflow", "K = 2 + FNN"],
  "BW1 (p=1)": ["Tensor backflow", "BW1, 1 Lanczos step"],
  "BW2 (p=1)": ["Tensor backflow", "BW2, 1 Lanczos step"],
  "Tensor-Backflow": ["Tensor backflow", ""],
  "Tensor-Backflow (E_p=0, no Lanczos step)": ["Tensor backflow", ""],
  "Tensor-Backflow (E_p=1, one Lanczos step)": ["Tensor backflow", LANCZOS(1)],
  "Tensor-Backflow + Lanczos": ["Tensor backflow", LANCZOS(1)],
  "Tensor-Backflow (NN backflow, direct optimization, Ep = 0)": ["Tensor backflow", "NN backflow, direct optimization"],
  "Tensor-Backflow + 1 Lanczos step (NN backflow, direct optimization, Ep = 1)": ["Tensor backflow", "NN backflow, direct optimization, 1 Lanczos step"],
  "Tensor-Backflow (no Lanczos step, Ep=0), direct optimization, 10x10 lattice, PBC": ["Tensor backflow", "direct optimization"],
  "Tensor-Backflow (no Lanczos step, Ep=0), direct optimization, 12x12 lattice, PBC": ["Tensor backflow", "direct optimization"],
  "Tensor-Backflow (no Lanczos step, Ep=0), direct optimization, 8x8 lattice, PBC": ["Tensor backflow", "direct optimization"],
  "Tensor-Backflow + 1 Lanczos step (Ep=1), direct optimization, 10x10 lattice, PBC": ["Tensor backflow", "direct optimization, 1 Lanczos step"],
  "Tensor-Backflow + 1 Lanczos step (Ep=1), direct optimization, 12x12 lattice, PBC": ["Tensor backflow", "direct optimization, 1 Lanczos step"],
  "Tensor-Backflow + 1 Lanczos step (Ep=1), direct optimization, 8x8 lattice, PBC": ["Tensor backflow", "direct optimization, 1 Lanczos step"],
  "Tensor-Backflow family, zero-variance extrapolation, PBC": ["Tensor backflow", "extrapolated: variance → 0"],
  // PRB 113, 155121 Tables V and VI at t' = -0.2: next-nearest-neighbour backflow, and the UHF start of Table VI
  "Tensor-Backflow (NNN backflow, direct optimization, Ep = 0)": ["Tensor backflow", "NNN backflow, direct optimization"],
  "Tensor-Backflow + 1 Lanczos step (NNN backflow, direct optimization, Ep = 1)": ["Tensor backflow", "NNN backflow, direct optimization, 1 Lanczos step"],
  "Tensor-Backflow (NNN backflow, UHF converged at U_UHF = 0, Ep = 0)": ["Tensor backflow", "NNN backflow, UHF start at U = 0"],
  "Tensor-Backflow + 1 Lanczos step (NNN backflow, UHF converged at U_UHF = 0, Ep = 1)": ["Tensor backflow", "NNN backflow, UHF start at U = 0, 1 Lanczos step"],
  "Tensor-Backflow (NNN backflow, UHF converged at U_UHF = 4, Ep = 0)": ["Tensor backflow", "NNN backflow, UHF start at U = 4"],
  "Tensor-Backflow + 1 Lanczos step (NNN backflow, UHF converged at U_UHF = 4, Ep = 1)": ["Tensor backflow", "NNN backflow, UHF start at U = 4, 1 Lanczos step"],
  "HFPS (hidden-fermion Pfaffian state)": ["HFPS", ""],
  "HFPS (initialized without a pairing field, metastable state)": ["HFPS", "no pairing field at initialization, metastable"],
  "HFPS + CNN Jastrow, VMC": ["HFPS", "CNN Jastrow"],
  "HFPS + sublattice-symmetric CNN Jastrow (VMC)": ["HFPS", "CNN Jastrow; symmetric: sublattice"],
  "HFPS + sublattice-symmetric CNN Jastrow, VMC": ["HFPS", "CNN Jastrow; symmetric: sublattice"],
  "HFPS + symmetry projection": ["HFPS", "projected: unspecified"],
  "Hidden-Fermion Pfaffian State (HFPS) + CNN Jastrow, VMC, small-scale (no sublattice symmetry) benchmark, ~150K parameters": ["HFPS", "CNN Jastrow, ~150K parameters"],
  // PRB 113, 245104 (arXiv:2510.11710), Table I left half: the Symm-ViT states, projected onto the
  // lowest space-group irrep (8x4: k_y = π with point group and spin parity; 8x8: k = (π/2, π/2)).
  "Hidden-fermion determinant state (HFDS), 8x4 cylinder": ["HFDS-ViT", "18 hidden fermions, k_y = π irrep; projected: translations, point group, spin parity"],
  "Hidden-fermion determinant state (HFDS), 8x8 torus": ["HFDS-ViT", "22 hidden fermions, k = (π/2, π/2); projected: translations"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 10. Single hidden layer fully connected net with alpha = 64). C4 and K = 0 projections": ["HFDS", "10 hidden fermions, 1-layer FFN with α = 64; projected: K = 0, C4"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 16, fully parametrized hidden sub-matrix, hidden-unit density alpha = 1)": ["HFDS", "16 hidden fermions, full hidden sub-matrix, α = 1"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 16. Single hidden layer fully connected net with alpha = 1). Soft mean-field constraint for Neel order.": ["HFDS", "16 hidden fermions, 1-layer FFN with α = 1, Néel mean-field constraint"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 16. Single hidden layer fully connected net with alpha = 14). Soft mean-field constraint for lambda = 8 stripe order.": ["HFDS", "16 hidden fermions, 1-layer FFN with α = 14, stripe λ = 8 mean-field constraint"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 16. Single hidden layer fully connected net with alpha = 6). Soft mean-field constraint for lambda = 8 stripe order.": ["HFDS", "16 hidden fermions, 1-layer FFN with α = 6, stripe λ = 8 mean-field constraint"],
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 8, fully parametrized hidden sub-matrix, hidden-unit density alpha = 78)": ["HFDS", "8 hidden fermions, full hidden sub-matrix, α = 78"],
  "hidden fermion determinant state with a fully parametrized hidden sub-matrix": ["HFDS", "8 hidden fermions, full hidden sub-matrix, α = 78"], // PNAS 119, e2122059119, SI Table 5 caption; the 6 x 6 network (SI Sec. 6). The 4 x 4 and 8 x 8 values share the caption with other sizes
  "VMC Hidden Fermion Determinant State Ansatz (N_hidden = 8. Single hidden layer fully connected net with alpha = 32)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 32"],
  "Jastrow-backflow (JBf), 8x4 cylinder": ["JBf-ViT", "1 determinant, k_y = π irrep; projected: translations, point group, spin parity"],
  "Jastrow-backflow (JBf), 8x8 torus": ["JBf-ViT", "1 determinant, k = (π/2, π/2); projected: translations"],
  "NNBF, 32 determinants + free projection to the fully symmetric state": ["NNBF", "32 determinants; projected: full symmetry group"],
  "NNBF, symmetry optimization with 32 determinants": ["NNBF", "32 determinants; symmetric: unspecified (symmetry optimization)"],
  "MLP-NNBF, 128 determinants, symmetry-optimized+projected": ["NNBF", "MLP, 128 determinants; symmetric: unspecified (symmetry optimization); projected: unspecified"],
  "MLP-NNBF, 4 determinants (symmetry-optimized)": ["NNBF", "MLP, 4 determinants; symmetric: unspecified (symmetry optimization)"],
  "MLP-NNBF, n_h=8192 (2-layer)": ["NNBF", "MLP, 2 layers, n_h = 8192"],
  "base MLP-NNBF, n_h=128": ["NNBF", "MLP, n_h = 128"],
  "NNB": ["NNBF", "backflow on a Slater determinant (Ψ_SN)", { family: "backflow / Pfaffian" }], // Luo & Clark, PRL 122, 226401, SM Table III
  "zero-variance extrapolation (NNBF + symmetrized variants)": ["NNBF", "symmetric: unspecified (symmetrized variants); extrapolated: variance → 0", { family: "backflow / Pfaffian" }],
  "VAFQMC": ["VAFQMC", ""],
  "VAFQMC (N_l=4)": ["VAFQMC", "N_l = 4"],
  "VAFQMC stripe length 8": ["VAFQMC", "stripe λ = 8"],
  "VAFQMC stripe length 8 APBC along the stripe": ["VAFQMC", "stripe λ = 8"],
  "VAFQMC stripe length=7": ["VAFQMC", "stripe λ = 7"],
  "VAFQMC stripe length=8": ["VAFQMC", "stripe λ = 8"],

  // ---------------------------------------------------------------- other NQS
  "arSJVMC (this work)": ["arSJVMC", ""],
  "GNN": ["GNN", ""],
  "GNN-2": ["GNN", "separate network per output (GNN-2)"],
  "MLP": ["MLP", ""],
  "Symmetric FFN, Relu, 32 features per translation": ["FFN", "ReLU, 32 features per translation; symmetric: unspecified"],
  "NN + Gutzwiller": ["Neural Gutzwiller", "", { family: "other NQS" }],
  "ClebschTree": ["ClebschTree", ""],
  "Grassmann Variational Monte Carlo (GVMC): CNN (ConvNeXt-style) backflow + complex RBM neural wave function, Grassmannian Stochastic Reconfiguration (SPRING/Woodbury), ground state |E0> in the (qx,qy,qsf)=(0,0,0) sector": ["GVMC", "ConvNeXt backflow + complex RBM, Grassmannian SR"],
  "Grassmann Variational Monte Carlo (GVMC): CNN backflow + complex RBM neural wave function, Grassmannian Stochastic Reconfiguration (SPRING/Woodbury), ground state |E0> in the (qx,qy,qsf)=(0,0,0)=Gamma sector": ["GVMC", "CNN backflow + complex RBM, Grassmannian SR"],

  // ---------------------------------------------------------------- VQE / circuit
  "VQE + symm. circuit (64 pars., exact grad, statevector)": ["VQE", "exact gradients, statevector; symmetric: unspecified", { parameters: 64 }],
  "VQE + symm. circuit (64 pars., 2^14 samples/grad)": ["VQE", "2^14 samples per gradient; symmetric: unspecified", { parameters: 64 }],
  "VQE + symm. circuit (96 pars., exact grads & metric, statevector)": ["VQE", "exact gradients and metric, statevector; symmetric: unspecified", { parameters: 96 }],
  "VQE + symm. circuit (96 pars., Ns = 2^14 per par, statevector)": ["VQE", "2^14 samples per parameter, statevector; symmetric: unspecified", { parameters: 96 }],
  "VQE (SR + symm. + 108 variational pars)": ["VQE", "SR; symmetric: unspecified", { parameters: 108 }],
  "VQE (SR + symm. + 64 par)": ["VQE", "SR; symmetric: unspecified", { parameters: 64 }],
  "VQE HV (d = 24)": ["VQE", "Hamiltonian variational, depth 24"],
  "VQE R-CX (d = 10)": ["VQE", "R-CX, depth 10"],
};

// A short name whose rows all belong to one family, so the family never depends on which
// published spelling a row carries (by spelling alone, "Exact diagonalization (Lanczos)" would be
// classic VMC, "CNN1 (VMC, 100 SR steps)" classic VMC, "2D Recurrent Neural Network (2DRNN)" other
// NQS). Names missing here
// ("VMC", split between classic and backflow states) keep the family views.mjs gives the
// published string.
export const FAMILY = {
  "ED": "other", "Exact solution": "other", "QMC": "other", "SSE QMC": "other", "CT-QMC": "other", "DQMC": "AFQMC / GFMC",
  "CNN": "CNN / ResNet", "2D RNN": "RNN", "RNN": "RNN", "HFPS": "backflow / Pfaffian", "ClebschTree": "other NQS", "NAQS": "other NQS",
};

// Pass sweep-rows-2026-11-11-ketboard: papers behind lattice results another leaderboard lists.
const PROJ_TMZ = "projected: translations, point group (simplified), spin parity"; // arXiv:2610.30321: translations x mirrors M_x, M_y x spin inversion Z
const BF = { family: "backflow / Pfaffian" }, TF = { family: "transformer / ViT" };
Object.assign(NAMES, {
  "ResNet": ["ResNet", "", { family: "CNN / ResNet" }],
  "KagomeResNet c=n=32": ["KagomeResNet", "c = n = 32", { family: "CNN / ResNet" }],
  "KagomeResNet c=n=40": ["KagomeResNet", "c = n = 40", { family: "CNN / ResNet" }],
  "NQS with explicit phase ansatz (convolutional amplitude network)": ["CNN", "convolutional amplitude network, explicit phase ansatz"],
  "A5 (c=3, k=5, b=14), LR=0.0013, seed 8": ["ResNet", "A5 (c = 3, k = 5, b = 14), learning rate 0.0013, seed 8", { family: "CNN / ResNet" }],
  "A5 (c=3, k=5, b=14), LR=0.002, seed 9": ["ResNet", "A5 (c = 3, k = 5, b = 14), learning rate 0.002, seed 9", { family: "CNN / ResNet" }],
  "A5 (c=3, k=5, b=14), LR=0.001265, seed 8": ["ResNet", "A5 (c = 3, k = 5, b = 14), learning rate 0.001265, seed 8", { family: "CNN / ResNet" }],
  "A9 (c=11, k=3, b=3), LR=0.020, seed 10": ["ResNet", "A9 (c = 11, k = 3, b = 3), learning rate 0.020, seed 10", { family: "CNN / ResNet" }],
  "A9 (c=11, k=3, b=3), LR=0.0126, seed 12": ["ResNet", "A9 (c = 11, k = 3, b = 3), learning rate 0.0126, seed 12", { family: "CNN / ResNet" }],
  "CNN-MPS (D = 20)": ["CNN-MPS", "", { bond_dimension: 20 }],
  "CNN-MPS, D=20": ["CNN-MPS", "", { bond_dimension: 20 }],
  "CNN-MPS, (h,D,l)=(32,15,20), 5,000 steps without imposed symmetry": ["CNN-MPS", "h = 32, l = 20, 5,000 steps", { bond_dimension: 15 }],
  "pure CNN, (h,l)=(32,20) (CNN-MPS with D=1)": ["CNN", "h = 32, l = 20 (CNN-MPS at D = 1)"],
  "2D pRNN (single layer 2D vanilla RNN, 100 memory units)": ["2D RNN", "positive, vanilla, 1 layer, 100 memory units"],
  "1D pRNN (three layers of GRUs, 100 memory units)": ["RNN", "positive, 3-layer GRU, 100 memory units"],
  "unbiased quantum Monte Carlo (QMC)": ["QMC", ""],
  "HB K = 3": ["Hierarchical backflow", "K = 3"],
  "RHB": ["Residual hierarchical backflow", "", BF],
  "RHB (Ndet = 5, Nneuron = 16)": ["Residual hierarchical backflow", "5 determinants, 16 neurons", BF],
  "RHB (Ndet = 5, Nneuron = 100)": ["Residual hierarchical backflow", "5 determinants, 100 neurons", BF],
  "RHB (Ndet = 5, Nneuron = 160)": ["Residual hierarchical backflow", "5 determinants, 160 neurons", BF],
  "RHB (Ndet = 16, Nneuron = 80)": ["Residual hierarchical backflow", "16 determinants, 80 neurons", BF],
  "ACE": ["ACE", ""],
  "SCALE": ["SCALE", ""],
  "GFMC (ACE-guided)": ["Fixed-node GFMC", "trial state: ACE", { family: "AFQMC / GFMC" }],
  "GFMC (SCALE-guided)": ["Fixed-node GFMC", "trial state: SCALE", { family: "AFQMC / GFMC" }],
  "NN-fPEPS": ["NN-fPEPS", "", { family: "tensor network" }],
  "NN-fPEPS with symmetry projection": ["NN-fPEPS", PROJ_TMZ, { family: "tensor network" }],
  "NN-fPEPS (extrapolated)": ["NN-fPEPS", "extrapolated: variance → 0", { family: "tensor network" }],
  "BCS backflow": ["BCS backflow", "", BF],
  "BCS backflow with symmetry projection": ["BCS backflow", PROJ_TMZ, BF],
  "Pfaffian backflow": ["Pfaffian backflow", "", BF],
  "Pfaffian backflow with symmetry projection": ["Pfaffian backflow", PROJ_TMZ, BF],
  // arXiv:2610.30321 SM Sec. VII: "The pure fPEPS rows are the simple-update" calculations, contracted on finite clusters.
  "fPEPS (D = 16)": ["fPEPS", "simple update", { bond_dimension: 16, family: "tensor network" }],
  "fPEPS (extrapolated)": ["fPEPS", "simple update; extrapolated: χ → ∞ (D → ∞)", { family: "tensor network" }],
});
for (const b of ["0.5", "1.0", "2.0", "3.0", "4.0"]) NAMES[`TQS beta=${b}`] = ["TQS", `β = ${b}`, TF];
for (const dt of ["0.1", "1.0"]) NAMES[`TQS L=4 dt=${dt}`] = ["TQS", `L = 4, dt = ${dt}`, TF];
for (const [s, d] of [["(Lie-Trotter) beta=1.0", "Lie-Trotter, β = 1.0"], ["(Lie-Trotter) beta=2.0", "Lie-Trotter, β = 2.0"],
  ["(Lie-Trotter) beta=3.0", "Lie-Trotter, β = 3.0"], ["(Lie-Trotter) beta=4.0", "Lie-Trotter, β = 4.0"],
  ["(Strang) beta=2.0", "Strang, β = 2.0"], ["(Suzuki) beta=2.0", "Suzuki, β = 2.0"], ["(Blanes-Moan) beta=2.0", "Blanes-Moan, β = 2.0"],
  ["(Lie-Trotter, RK2) beta=1.0", "Lie-Trotter, RK2, β = 1.0"], ["(Lie-Trotter, RK2) beta=2.0", "Lie-Trotter, RK2, β = 2.0"], ["(Lie-Trotter, RK2) beta=4.0", "Lie-Trotter, RK2, β = 4.0"],
  ["(Strang) d=108 nh=18 L=8 dt=0.5", "Strang, d = 108, nh = 18, L = 8, dt = 0.5"],
  ["(Lie-Trotter) L=4 dt=0.1", "Lie-Trotter, L = 4, dt = 0.1"], ["(Lie-Trotter) L=4 dt=1.0", "Lie-Trotter, L = 4, dt = 1.0"],
  ["(Strang) L=4 dt=0.1", "Strang, L = 4, dt = 0.1"], ["(Suzuki) L=4 dt=0.1", "Suzuki, L = 4, dt = 0.1"],
  ["(Blanes-Moan) L=4 dt=0.1", "Blanes-Moan, L = 4, dt = 0.1"], ["(Blanes-Moan) L=4 dt=1.0", "Blanes-Moan, L = 4, dt = 1.0"],
  ["parallel formulation (Euler) beta=1.0", "parallel formulation, Euler, β = 1.0"], ["parallel formulation (Euler) beta=2.0", "parallel formulation, Euler, β = 2.0"],
  ["parallel formulation (Euler) beta=3.0", "parallel formulation, Euler, β = 3.0"], ["parallel formulation (Euler) beta=4.0", "parallel formulation, Euler, β = 4.0"]])
  NAMES[`PITQS ${s}`] = ["PITQS", d, TF];

// Primaries of the 2026-11-11 quoted rows. Iqbal, Becca, Sorella & Poilblanc, PRB 87, 060405 Table I and
// Iqbal, Poilblanc & Becca, PRB 89, 020407 (S = 0 sector): the U(1) Dirac state with p Lanczos steps, by VMC
// and by fixed-node Monte Carlo on it, and the zero-variance extrapolation over p = 0, 1, 2.
const DIRAC = "U(1) Dirac spin liquid";
for (const p of [0, 1, 2]) {
  const steps = p ? `, ${LANCZOS(p)}` : "";
  NAMES[`${DIRAC}, ${p}-LS (VMC)`] = ["VMC", `${DIRAC}${steps}`];
  NAMES[`${DIRAC}, ${p}-LS (VMC, S=0)`] = ["VMC", `${DIRAC}, S = 0${steps}`];
  NAMES[`${DIRAC}, ${p}-LS + FN`] = ["Fixed-node GFMC", `trial state: ${DIRAC}${steps}`, { family: "AFQMC / GFMC" }];
}
const NNB_SN = "backflow on a Slater determinant (Ψ_SN)";
Object.assign(NAMES, {
  "Zero-variance extrapolation of VMC (0,1,2 Lanczos steps)": ["VMC", `${DIRAC}; extrapolated: variance → 0 (p = 0, 1, 2)`],
  "Zero-variance extrapolation (quadratic fit of p=0,1,2)": ["VMC", `${DIRAC}, S = 0; extrapolated: variance → 0 (quadratic fit, p = 0, 1, 2)`],
  // Mezzacapo, Schuch, Boninsegni & Cirac, New J. Phys. 11, 083026, as "EPS" above
  "Entangled-Plaquette States (EPS) VMC": ["EPS", "entangled-plaquette states, VMC", { family: "classic VMC" }],
  "Entangled-Plaquette States (EPS) VMC, 2x2 plaquettes (l1 x l2 = 4 column label as printed)": ["EPS", "entangled-plaquette states, VMC, 2 × 2 plaquettes", { family: "classic VMC" }],
  // Sandvik, PRB 56, 11678 (1997), Table I
  "SSE QMC (beta = 8L)": ["SSE QMC", "β = 8L"],
  // Luo & Clark, PRL 122, 226401, Table III and the text, as "NNB" above
  "Slater-Jastrow": ["Slater-Jastrow", ""],
  "NNB (neural network backflow, SN)": ["NNBF", NNB_SN, BF],
  "NNB on Slater determinant, nh=8": ["NNBF", `${NNB_SN}, n_h = 8`, BF],
  "NNB on Slater determinant, nh=256": ["NNBF", `${NNB_SN}, n_h = 256`, BF],
  "NNB variance extrapolation": ["NNBF", `${NNB_SN}; extrapolated: variance → 0`, BF],
});

// QMBL's own cost-to-reproduce runs (checks/cost/README.md): the detail says whose
// implementation and budget the number is, since a "ViT" row here runs QMBL's code.
const QMBL_RUN = ", QMBL cost-to-reproduce run";
Object.assign(NAMES, {
  ["RBM (alpha = 1)" + QMBL_RUN]: ["RBM", "α = 1, QMBL run"],
  ["RBM, translation-symmetric (alpha = 4)" + QMBL_RUN]: ["RBM", "α = 4, QMBL run; symmetric: translations"],
  ["GCNN (translations, 4 layers, 8 features)" + QMBL_RUN]: ["GCNN", "4 layers, 8 features, QMBL run; symmetric: translations", { family: "CNN / ResNet" }],
  ["ViT (factored attention, 2x2 patches, d = 60, 4 layers, 10 heads)" + QMBL_RUN]: ["ViT", "factored attention, b = 2, d = 60, 4 layers, 10 heads, QMBL implementation"],
});
// The same runs on the size ladder's H100 (checks/cost/README.md, amendment v1.5): a second device, so
// the detail says so; their hours compare only with each other.
const LADDER = ", H100 size ladder";
for (const k of Object.keys(NAMES).filter(k => k.endsWith(QMBL_RUN))) {
  const [name, detail, extra] = NAMES[k];
  const [head, ...slots] = detail.split("; ");
  NAMES[k + LADDER] = [name, [head + LADDER, ...slots].join("; "), ...(extra ? [extra] : [])];
}

// Rows of sweep-rows-2026-10-07-records.json (SWEEP.md): the strings its generator writes.
Object.assign(NAMES, {
  "RBM+PP (6 x 6 sublattice structure)": ["RBM + PP", "6x6 sublattice structure; projected: momentum, spin parity, point group (simplified)"], // arXiv:2005.14142 note [73], 18 x 18
  "CP-AFQMC (half-filled stripe, λ = 6, fully periodic, no pinning fields)": ["CP-AFQMC", "trial state: half-filled stripe, λ = 6", { family: "AFQMC / GFMC" }],
  "CP-AFQMC (2/3-filled stripe, λ = 8, fully periodic, no pinning fields)": ["CP-AFQMC", "trial state: 2/3-filled stripe, λ = 8", { family: "AFQMC / GFMC" }],
  "CP-AFQMC (filled stripe, λ = 12, fully periodic, no pinning fields)": ["CP-AFQMC", "trial state: filled stripe, λ = 12", { family: "AFQMC / GFMC" }],
  // arXiv:2502.01264 Table IV: ResNet-v2 sign and amplitude networks; SLL = supervised-learning Lanczos,
  // VMCL = the Lanczos superposition with its amplitude networks re-optimised by VMC
  "NQS Lanczos SLL (p = 0)": ["ResNet", "amplitude network with the Marshall sign (initial state, no Lanczos step)", { family: "CNN / ResNet" }],
  "CNN model with 106529 variational parameters": ["CNN", "", { parameters: 106529 }], // arXiv:2108.13830 p. 2, the paper's own label
  "NQS Lanczos SLL (p = 1)": ["ResNet", `sign and amplitude networks, supervised-learning Lanczos, ${LANCZOS(1)}`, { family: "CNN / ResNet" }],
  "NQS Lanczos SLL (p = 2)": ["ResNet", `sign and amplitude networks, supervised-learning Lanczos, ${LANCZOS(2)}`, { family: "CNN / ResNet" }],
  "NQS Lanczos VMCL (p = 1, ANet1)": ["ResNet", `sign and amplitude networks, VMC-optimised Lanczos, ${LANCZOS(1)}`, { family: "CNN / ResNet" }],
  "NQS Lanczos VMCL (p = 2, ANet1)": ["ResNet", `sign and amplitude networks, VMC-optimised Lanczos, ${LANCZOS(2)}`, { family: "CNN / ResNet" }],
  "NQS Lanczos VMCL (p = 2, ANet1 & ANet2)": ["ResNet", `sign and amplitude networks, VMC-optimised Lanczos, ${LANCZOS(2)}, both amplitude networks optimised`, { family: "CNN / ResNet" }],
  // arXiv:1112.3331 Table I: D = 9 tensors on the L x L torus, finite-size energies extrapolated linearly in 1/Dc^2
  "TPS (D = 9) on the L x L torus, contraction dimension extrapolated": ["TPS", "extrapolated: χ → ∞ (contraction dimension Dc, quadratic in 1/Dc²)", { bond_dimension: 9, family: "tensor network" }],
  // arXiv:2111.04623 Tables 1 and 2 (Tocchio's VMC code)
  "VMC, stripe λ = 6 (Jastrow + backflow)": ["VMC", "stripe λ = 6 + Jastrow + backflow"],
  "VMC, stripe λ = 8 (Jastrow + backflow)": ["VMC", "stripe λ = 8 + Jastrow + backflow"],
  "VMC, stripe λ = 5 (Jastrow + backflow)": ["VMC", "stripe λ = 5 + Jastrow + backflow"],
  "VMC, stripe λ = 12 (Jastrow + backflow)": ["VMC", "stripe λ = 12 + Jastrow + backflow"],
  "VMC, uniform state (Jastrow + backflow)": ["VMC", "uniform + Jastrow + backflow"],
});
// arXiv:2406.12207 Tables I and III: the PEPS trial state's own energy and the fixed-node GFMC energy on it
for (let D = 2; D <= 7; D++) {
  NAMES[`PEPS (D = ${D}), trial state of the PEPS-GFMC approach`] = ["PEPS", "trial state of PEPS-GFMC; iPEPS tensors (2 x 2 cell) optimised in the thermodynamic limit and tiled on the torus, no finite-size optimisation", { bond_dimension: D, family: "tensor network" }];
  NAMES[`PEPS (D = ${D}) + fixed-node GFMC`] = ["Fixed-node GFMC", `trial state: PEPS, D = ${D}`, { family: "AFQMC / GFMC" }];
}

// Rows of sweep-rows-2026-10-16-nqspapers.json (SWEEP.md): the labels its generator writes. arXiv:2606.25600 (hyperbolic RNNs on the
// open-boundary TFIM), 2111.10420 App. H, 2101.08787 Table II, 2609.22618 (tensor backflow; PF = the pinning field
// used while optimising), 2608.12465 (SBP), 2507.10705, 2604.21978 (T = translations, R = C4 rotations), 2604.25775,
// 2511.07566 Table V.
Object.assign(NAMES, {
  "Euclidean 2DRNN": ["2D RNN", "Euclidean cells"],
  "Lorentz 2DRNN (L_max = 2.0)": ["2D RNN", "Lorentz (hyperbolic) cells, L_max = 2.0"],
  "DMRG (not exact)": ["DMRG", ""],
  "Lorentz 2DRNN (L_max = 5.0)": ["2D RNN", "Lorentz (hyperbolic) cells, L_max = 5.0"],
  "Lorentz 2DRNN (L_max = 6.0)": ["2D RNN", "Lorentz (hyperbolic) cells, L_max = 6.0"],
  "Lorentz 2DRNN (L_max = 1.5)": ["2D RNN", "Lorentz (hyperbolic) cells, L_max = 1.5"],
  "Euclidean RNN (1D, unrolled 2D lattice)": ["RNN", "Euclidean cells, 1D on the unrolled lattice"],
  "Poincare RNN (1D, unrolled 2D lattice)": ["RNN", "Poincaré (hyperbolic) cells, 1D on the unrolled lattice"],
  "Lorentz RNN (1D, unrolled 2D lattice)": ["RNN", "Lorentz (hyperbolic) cells, 1D on the unrolled lattice"],
  "Euclidean GRU (1D, unrolled 2D lattice)": ["RNN", "GRU, Euclidean cells, 1D on the unrolled lattice"],
  "Poincare GRU (1D, unrolled 2D lattice)": ["RNN", "GRU, Poincaré (hyperbolic) cells, 1D on the unrolled lattice"],
  "Lorentz GRU (1D, unrolled 2D lattice)": ["RNN", "GRU, Lorentz (hyperbolic) cells, 1D on the unrolled lattice"],
  "HFDS (8 hidden fermions, single hidden layer, α = 0.5)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 0.5"],
  "HFDS (8 hidden fermions, single hidden layer, α = 1)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 1"],
  "HFDS (8 hidden fermions, single hidden layer, α = 2)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 2"],
  "HFDS (8 hidden fermions, single hidden layer, α = 4)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 4"],
  "HFDS (8 hidden fermions, single hidden layer, α = 8)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 8"],
  "HFDS (8 hidden fermions, single hidden layer, α = 16)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 16"],
  "HFDS (8 hidden fermions, single hidden layer, α = 32)": ["HFDS", "8 hidden fermions, 1-layer FFN with α = 32"],
  "USD (Table II)": ["Hartree-Fock", "unrestricted Slater determinant"],
  "USD (Gutzwiller) (Table II)": ["Slater-Jastrow", "unrestricted Slater determinant + Gutzwiller factor"],
  "USD (Jastrow) (Table II)": ["Slater-Jastrow", "unrestricted Slater determinant + Jastrow factor"],
  "USD (RBM) (Table II)": ["RBM", "unrestricted Slater determinant × RBM"],
  "Gutzwiller inspired CF (Table II)": ["HFDS", "Gutzwiller-inspired constraint function"],
  "Unrestricted hidden spin (Table II)": ["HFDS", "unrestricted hidden-spin constraint function"],
  "Unrestricted hidden spin": ["HFDS", "unrestricted hidden-spin constraint function"],
  "Jastrow inspired CF (Table II)": ["HFDS", "Jastrow-inspired constraint function"],
  "Gutzwiller inspired CF(RBM) (Table II)": ["HFDS", "Gutzwiller-inspired constraint function + RBM in the augmented space"],
  "Unrestricted hid. spin(RBM) (Table II)": ["HFDS", "unrestricted hidden-spin constraint function + RBM in the augmented space"],
  "HFDS (10 hidden fermions, α = 64)": ["HFDS", "10 hidden fermions, 1-layer FFN with α = 64"],
  "HFDS (10 hidden fermions, α = 64) + C4": ["HFDS", "10 hidden fermions, 1-layer FFN with α = 64; projected: C4"],
  "HFDS (10 hidden fermions, α = 64) + K = 0": ["HFDS", "10 hidden fermions, 1-layer FFN with α = 64; projected: K = 0"],
  "HFDS (10 hidden fermions, α = 64) + (C4 ∩ K = 0)": ["HFDS", "10 hidden fermions, 1-layer FFN with α = 64; projected: K = 0, C4"],
  "HFDS (fully parametrized hidden sub-matrix)": ["HFDS", "full hidden sub-matrix"],
  "mVMC (Table II)": ["mVMC", ""],
  "NQS CNN (Table II)": ["CNN", ""],
  "Tensor backflow (p = 0, No Sym)": ["Tensor backflow", ""],
  "Tensor backflow (p = 1, No Sym)": ["Tensor backflow", "1 Lanczos step"],
  "Tensor backflow (p = 0, T)": ["Tensor backflow", "projected: translations"],
  "Tensor backflow (p = 1, T)": ["Tensor backflow", "1 Lanczos step; projected: translations"],
  "Tensor backflow (p = 0, R)": ["Tensor backflow", "projected: C4"],
  "Tensor backflow (p = 1, R)": ["Tensor backflow", "1 Lanczos step; projected: C4"],
  "Tensor backflow (p = 0, T+R)": ["Tensor backflow", "projected: translations, C4"],
  "Tensor backflow (p = 1, T+R)": ["Tensor backflow", "1 Lanczos step; projected: translations, C4"],
  "Tensor backflow, zero-variance extrapolation": ["Tensor backflow", "extrapolated: variance → 0 (linear)"],
  "Tensor backflow (p = 0, PF1, U_UHF = 4, 2484 steps)": ["Tensor backflow", "pinning field PF1 in the optimisation only, UHF orbitals at U = 4, 2484 steps after its removal"],
  "Tensor backflow (p = 1, PF1, U_UHF = 4, 2484 steps)": ["Tensor backflow", "pinning field PF1 in the optimisation only, UHF orbitals at U = 4, 2484 steps after its removal, 1 Lanczos step"],
  "Tensor backflow (p = 0, PF2, U_UHF = 4, 2152 steps)": ["Tensor backflow", "pinning field PF2 in the optimisation only, UHF orbitals at U = 4, 2152 steps after its removal"],
  "Tensor backflow (p = 1, PF2, U_UHF = 4, 2152 steps)": ["Tensor backflow", "pinning field PF2 in the optimisation only, UHF orbitals at U = 4, 2152 steps after its removal, 1 Lanczos step"],
  "Tensor backflow (p = 0, PF2, U_UHF = 0, 2020 steps)": ["Tensor backflow", "pinning field PF2 in the optimisation only, UHF orbitals at U = 0, 2020 steps after its removal"],
  "Tensor backflow (p = 1, PF2, U_UHF = 0, 2020 steps)": ["Tensor backflow", "pinning field PF2 in the optimisation only, UHF orbitals at U = 0, 2020 steps after its removal, 1 Lanczos step"],
  "Tensor backflow (p = 0, PF3, U_UHF = 4, 1925 steps)": ["Tensor backflow", "pinning field PF3 in the optimisation only, UHF orbitals at U = 4, 1925 steps after its removal"],
  "Tensor backflow (p = 1, PF3, U_UHF = 4, 1925 steps)": ["Tensor backflow", "pinning field PF3 in the optimisation only, UHF orbitals at U = 4, 1925 steps after its removal, 1 Lanczos step"],
  "Tensor backflow (p = 0, PF3, U_UHF = 4, 9013 steps)": ["Tensor backflow", "pinning field PF3 in the optimisation only, UHF orbitals at U = 4, 9013 steps after its removal"],
  "Tensor backflow (p = 1, PF3, U_UHF = 4, 9013 steps)": ["Tensor backflow", "pinning field PF3 in the optimisation only, UHF orbitals at U = 4, 9013 steps after its removal, 1 Lanczos step"],
  "SBP (symmetry-preserving backflow-Pfaffian)": ["SBP", "symmetric: unspecified", { family: "backflow / Pfaffian" }],
  "SBP (transfer learning from 20x20)": ["SBP", "transfer-learned from 20x20; symmetric: unspecified", { family: "backflow / Pfaffian" }],
  "HFPS (with sublattices)": ["HFPS", "sublattice structure"],
  "HFPS + GCNN (Table IV)": ["HFPS", "GCNN"],
  "Det (transformer backflow), no projection": ["Transformer backflow", "Slater determinant"],
  "Det (transformer backflow), T": ["Transformer backflow", "Slater determinant; projected: translations"],
  "Det (transformer backflow), T+R": ["Transformer backflow", "Slater determinant; projected: translations, C4"],
  "Det-PH (transformer backflow), no projection": ["Transformer backflow", "particle-hole transformed determinant"],
  "Det-PH (transformer backflow), T": ["Transformer backflow", "particle-hole transformed determinant; projected: translations"],
  "Det-PH (transformer backflow), T+R": ["Transformer backflow", "particle-hole transformed determinant; projected: translations, C4"],
  "Pfaffian (transformer backflow), no projection": ["Transformer backflow", "Pfaffian"],
  "Pfaffian (transformer backflow), T": ["Transformer backflow", "Pfaffian; projected: translations"],
  "Pfaffian (transformer backflow), T+R": ["Transformer backflow", "Pfaffian; projected: translations, C4"],
  "Pfaffian (transformer backflow), zero-variance extrapolation": ["Transformer backflow", "Pfaffian; extrapolated: variance → 0 (linear)"],
  "HFPS (half-filled stripe, no SC, Table V)": ["HFPS", "half-filled stripe, no d-wave superconductivity"],
  "HFPS (half-filled stripe + SC, Table V)": ["HFPS", "half-filled stripe + d-wave superconductivity"],
  "HFPS (filled stripe, Table V)": ["HFPS", "filled stripe"],
});

// Rows of sweep-rows-2026-10-16-heg.json (SWEEP.md), track 2: the labels its generator writes for arXiv:2202.04622 (WAP-net), 2305.07240
// (MP-NQS), 2604.15888, 2607.08616, 2607.25872 (Fermi Sets), 2201.03156, 2202.05183 and 2203.15472 (DeepSolid).
Object.assign(NAMES, {
  "WAP-net (n_d = 1)": ["WAP-net", "n_d = 1", { family: "other NQS" }],
  "WAP-net (n_d = 8)": ["WAP-net", "n_d = 8", { family: "other NQS" }],
  "IB-VMC (iterative backflow, single determinant)": ["Iterative backflow", "single determinant"],
  "IB-DMC (fixed-node DMC on the iterative-backflow state)": ["Fixed-node DMC", "trial state: iterative backflow", { family: "DMC" }],
  "MP-NQS (plane-wave orbitals)": ["MP-NQS", "plane-wave orbitals", { family: "other NQS" }],
  "FN-DMC (Slater-Jastrow trial state)": ["Fixed-node DMC", "trial state: Slater-Jastrow", { family: "DMC" }],
  "MP-NQS (Gaussian orbitals on bcc sites)": ["MP-NQS", "Gaussian orbitals on bcc sites", { family: "other NQS" }],
  "FermiNet (n_det = 1), before basis transformation": ["FermiNet", "1 determinant", { family: "other NQS" }],
  "FermiNet (n_det = 1), after basis transformation": ["FermiNet", "1 determinant, Gaussian basis transformation", { family: "other NQS" }],
  "FermiNet (n_det = 4), before basis transformation": ["FermiNet", "4 determinants", { family: "other NQS" }],
  "FermiNet (n_det = 4), after basis transformation": ["FermiNet", "4 determinants, Gaussian basis transformation", { family: "other NQS" }],
  "FermiNet (n_det = 16), before basis transformation": ["FermiNet", "16 determinants", { family: "other NQS" }],
  "FermiNet (n_det = 16), after basis transformation": ["FermiNet", "16 determinants, Gaussian basis transformation", { family: "other NQS" }],
  "FermiNet (n_det = 1), basis transformation + step III": ["FermiNet", "1 determinant, Gaussian basis transformation, step III re-optimisation", { family: "other NQS" }],
  "FermiNet (n_det = 4), basis transformation + step III": ["FermiNet", "4 determinants, Gaussian basis transformation, step III re-optimisation", { family: "other NQS" }],
  "FermiNet (n_det = 16), basis transformation + step III": ["FermiNet", "16 determinants, Gaussian basis transformation, step III re-optimisation", { family: "other NQS" }],
  "MPNN (1 message-passing iterations, plane-wave reference), before basis transformation": ["MP-NQS", "1 message-passing iterations, plane-wave reference", { family: "other NQS" }],
  "MPNN (1 message-passing iterations, plane-wave reference), after basis transformation": ["MP-NQS", "1 message-passing iterations, plane-wave reference, Gaussian basis transformation", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, plane-wave reference), before basis transformation": ["MP-NQS", "2 message-passing iterations, plane-wave reference", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, plane-wave reference), after basis transformation": ["MP-NQS", "2 message-passing iterations, plane-wave reference, Gaussian basis transformation", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, plane-wave reference, α fixed across the scan), before basis transformation": ["MP-NQS", "2 message-passing iterations, plane-wave reference, α fixed across the scan", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, plane-wave reference, α fixed across the scan), after basis transformation": ["MP-NQS", "2 message-passing iterations, plane-wave reference, α fixed across the scan, Gaussian basis transformation", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, Gaussian-orbital reference, α fixed across the scan), before basis transformation": ["MP-NQS", "2 message-passing iterations, Gaussian-orbital reference, α fixed across the scan", { family: "other NQS" }],
  "MPNN (2 message-passing iterations, Gaussian-orbital reference, α fixed across the scan), after basis transformation": ["MP-NQS", "2 message-passing iterations, Gaussian-orbital reference, α fixed across the scan, Gaussian basis transformation", { family: "other NQS" }],
  "SJB-VMC (Slater-Jastrow-backflow)": ["Slater-Jastrow-backflow", ""],
  "SJB-DMC (fixed-node DMC on the SJB nodes)": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow; extrapolated: Δτ → 0", { family: "DMC" }],
  "NN-VMC (self-attention wave function)": ["Self-attention NQS", "spatially weighted particle attention", { family: "transformer / ViT" }],
  "VMC (TorFormer, translation-equivariant neural network, total momentum K = 0)": ["TorFormer", "edge-attention (EVE) backbone, 4 layers; symmetric: momentum", { family: "transformer / ViT" }], // arXiv:2609.10186 Secs. II-III
  "Fermi Sets VMC (2.5e4 parameters)": ["Fermi Sets", "4 determinants, 2.5e4 parameters", { family: "other NQS" }],
  "Fermi Sets fixed-phase DMC (2.5e4 parameters)": ["Fixed-phase DMC", "trial state: Fermi Sets, 2.5e4 parameters", { family: "DMC" }],
  "Fermi Sets VMC (3.7e4 parameters)": ["Fermi Sets", "4 determinants, 3.7e4 parameters", { family: "other NQS" }],
  "Fermi Sets fixed-phase DMC (3.7e4 parameters)": ["Fixed-phase DMC", "trial state: Fermi Sets, 3.7e4 parameters", { family: "DMC" }],
  "Fermi Sets VMC (5.0e4 parameters)": ["Fermi Sets", "4 determinants, 5.0e4 parameters", { family: "other NQS" }],
  "Fermi Sets fixed-phase DMC (5.0e4 parameters)": ["Fixed-phase DMC", "trial state: Fermi Sets, 5.0e4 parameters", { family: "DMC" }],
  "Neural canonical transformation (ground state)": ["Neural canonical transformation", "normalizing-flow backflow on a plane-wave determinant", { family: "other NQS" }],
  "FermiNet (16 dense determinants)": ["FermiNet", "16 dense determinants, 4 layers 512/64", { family: "other NQS" }],
  "SJB-VMC (gas)": ["Slater-Jastrow-backflow", "plane-wave determinant"],
  "Slater-Jastrow-backflow (Claude Code)": ["Slater-Jastrow-backflow", "plane-wave determinant"], // QMBL: Open Problems entries
  "SJB-DMC (gas trial state)": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow, plane-wave determinant", { family: "DMC" }],
  "SJB-VMC (crystal)": ["Slater-Jastrow-backflow", "Gaussian-orbital (crystal) determinant"],
  "SJB-DMC (crystal trial state)": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow, Gaussian-orbital (crystal) determinant", { family: "DMC" }],
  "DeepSolid (1 determinant)": ["DeepSolid", "1 determinant, 3 layers 256/32", { family: "other NQS" }],
});

// Rows of sweep-rows-2026-10-17-heglit.json (SWEEP.md), track 2: arXiv:0801.0518 (López Ríos et al.), cond-mat/9803092 (Kwon, Ceperley
// & Martin), 1109.2635 (Shepherd et al., FCIQMC), 2103.03176 (Liao et al., CC and transcorrelated CC).
Object.assign(NAMES, {
  "i-FCIQMC (2M = 2838 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 2838 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC, 1/M extrapolation": ["FCIQMC", "initiator (n_add = 3); extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "VMC of the Hartree-Fock determinant": ["Hartree-Fock", "plane-wave determinant, VMC estimate"],
  "VMC, SJ": ["Slater-Jastrow", ""],
  "DMC, SJ nodes": ["Fixed-node DMC", "trial state: Slater-Jastrow; extrapolated: Δτ → 0", { family: "DMC" }],
  "VMC, SJ3": ["Slater-Jastrow", "three-electron Jastrow"],
  "VMC, BF": ["Slater-Jastrow-backflow", "homogeneous backflow"],
  "DMC, BF nodes": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow; extrapolated: Δτ → 0", { family: "DMC" }],
  "DMC, SJ3 nodes": ["Fixed-node DMC", "trial state: Slater-Jastrow + three-electron Jastrow; extrapolated: Δτ → 0", { family: "DMC" }],
  "VMC, BF3": ["Slater-Jastrow-backflow", "homogeneous backflow + three-electron Jastrow"],
  "DMC, BF3 nodes": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow + three-electron Jastrow; extrapolated: Δτ → 0", { family: "DMC" }],
  "VMC SJ": ["Slater-Jastrow", ""],
  // Kwon, Ceperley & Martin 1993 (PRB 48, 12037), Tables II and III: Gaskell's RPA Jastrow, three-body (3BD) and backflow (BF)
  // correlations, and fixed-node GFMC on the SJ and SJ+3BD+BF trial functions
  "VMC, SJ (RPA Jastrow)": ["Slater-Jastrow", "RPA Jastrow"],
  "VMC, SJ+3BD": ["Slater-Jastrow", "RPA Jastrow + three-body correlation"],
  "VMC, SJ+BF": ["Slater-Jastrow-backflow", "RPA Jastrow"],
  "VMC, SJ+3BD+BF": ["Slater-Jastrow-backflow", "RPA Jastrow + three-body correlation"],
  "FN-GFMC, SJ trial function": ["Fixed-node GFMC", "trial state: Slater-Jastrow", { family: "AFQMC / GFMC" }],
  "FN-GFMC, SJ+3BD+BF trial function": ["Fixed-node GFMC", "trial state: Slater-Jastrow-backflow + three-body correlation", { family: "AFQMC / GFMC" }],
  // Kwon, Ceperley & Martin 1996 (PRB 53, 7376), Table I: Ceperley-Bernu transient-estimate projection, no nodal constraint;
  // Lambda_0(0) is the basis function's variational energy, Lambda_0(t1) the lowest estimate before the error grows
  "Transient-estimate MC, Lambda_0(0), Slater-Jastrow basis": ["Slater-Jastrow", "RPA Jastrow, transient-estimate Λ0(0)"],
  "Transient-estimate MC, Lambda_0(0), backflow basis": ["Slater-Jastrow-backflow", "transient-estimate Λ0(0)"],
  "Transient-estimate MC, Lambda_0(t1), Slater-Jastrow basis": ["Transient-estimate MC", "trial state: Slater-Jastrow, imaginary time t1 = 0.18 Ry⁻¹", { family: "AFQMC / GFMC" }],
  "Transient-estimate MC, Lambda_0(t1), backflow basis": ["Transient-estimate MC", "trial state: Slater-Jastrow-backflow, imaginary time t1 = 0.18 Ry⁻¹", { family: "AFQMC / GFMC" }],
  // Tanatar & Ceperley 1989 (PRB 39, 5005): Slater-Jastrow with Gaskell's RPA pseudopotential, and fixed-node GFMC on it
  // Pass 2026-11-10-held: arXiv:2604.25775 Table IV DQMC row at U = -2; projector at T = 0 per Y.-Y. He's mail of 2026-11-10
  "DQMC, ground-state projector (PQMC, T = 0), sign-problem-free (spin-balanced attractive Hubbard model)": ["DQMC", "ground-state projector (PQMC, T = 0), sign-problem-free (spin-balanced attractive U); data of Y.-Y. He and H. Du"],
  // Pass 2026-10-22-instances: arXiv:2511.07566 Tables II, III, VII, VIII and arXiv:2609.22618 Sec. III.C (OBC)
  "Tensor backflow (p = 0, OBC, from the PF3 PBC state, 1324 steps)": ["Tensor backflow", "wave function of the PBC run with pinning field PF3, re-optimised 1324 steps with open boundaries"],
  "Tensor backflow (p = 1, OBC, from the PF3 PBC state, 1324 steps)": ["Tensor backflow", "wave function of the PBC run with pinning field PF3, re-optimised 1324 steps with open boundaries, 1 Lanczos step"],
  "SCALE (1 conv layer), horizontal filled stripe λ = 8": ["SCALE", "1 conv layer, horizontal filled stripe λ = 8"],
  "SCALE (1 conv layer), horizontal half-filled stripe λ = 4": ["SCALE", "1 conv layer, horizontal half-filled stripe λ = 4"],
  "SCALE (1 conv layer), vertical filled stripe λ = 8": ["SCALE", "1 conv layer, vertical filled stripe λ = 8"],
  "SCALE (1 conv layer), vertical half-filled stripe λ = 4": ["SCALE", "1 conv layer, vertical half-filled stripe λ = 4"],
  "SCALE (1 conv layer) trial state + fixed-node GFMC, horizontal filled stripe λ = 8": ["Fixed-node GFMC", "trial state: SCALE, 1 conv layer, horizontal filled stripe λ = 8", {family: "AFQMC / GFMC"}],
  "SCALE (1 conv layer) trial state + fixed-node GFMC, horizontal half-filled stripe λ = 4": ["Fixed-node GFMC", "trial state: SCALE, 1 conv layer, horizontal half-filled stripe λ = 4", {family: "AFQMC / GFMC"}],
  "SCALE (1 conv layer) trial state + fixed-node GFMC, vertical filled stripe λ = 8": ["Fixed-node GFMC", "trial state: SCALE, 1 conv layer, vertical filled stripe λ = 8", {family: "AFQMC / GFMC"}],
  "SCALE (1 conv layer) trial state + fixed-node GFMC, vertical half-filled stripe λ = 4": ["Fixed-node GFMC", "trial state: SCALE, 1 conv layer, vertical half-filled stripe λ = 4", {family: "AFQMC / GFMC"}],
  "HFPS + GCNN (initialised at Δ0 = 0.0, U0 = 1; d-wave superconductor, Table II)": ["HFPS", "GCNN; initialised at Δ0 = 0.0, U0 = 1; d-wave superconductor"],
  "HFPS + GCNN (initialised at Δ0 = 0.2, U0 = 3; d-wave superconductor, Table II)": ["HFPS", "GCNN; initialised at Δ0 = 0.2, U0 = 3; d-wave superconductor"],
  "HFPS + GCNN (initialised at Δ0 = 0.5, U0 = 3; d-wave superconductor, Table II)": ["HFPS", "GCNN; initialised at Δ0 = 0.5, U0 = 3; d-wave superconductor"],
  "HFPS + GCNN (initialised at Δ0 = 1.0, U0 = 3; d-wave superconductor, Table II)": ["HFPS", "GCNN; initialised at Δ0 = 1.0, U0 = 3; d-wave superconductor"],
  "HFPS + GCNN (initialised at Δ0 = 0.0, U0 = 3; stripe, Table II)": ["HFPS", "GCNN; initialised at Δ0 = 0.0, U0 = 3; stripe"],
  "HFPS + GCNN (filled stripe, Table III)": ["HFPS", "GCNN; filled stripe"],
  "HFPS + GCNN (superconductor, Table III)": ["HFPS", "GCNN; d-wave superconductor"],
  "HFPS + GCNN (lowest-energy state, Table VII)": ["HFPS", "GCNN; lowest energy over the initialisations tried"],
  "HFPS + GCNN (lowest-energy state, Table VIII)": ["HFPS", "GCNN; lowest energy over the initialisations tried"],
  "VMC (Slater-Jastrow, RPA pseudopotential)": ["Slater-Jastrow", "RPA (Gaskell) pseudopotential"],
  "Fixed-node GFMC (Slater-Jastrow trial state)": ["Fixed-node GFMC", "trial state: Slater-Jastrow", { family: "DMC" }],
  "VMC SJ+3BD": ["Slater-Jastrow", "three-body correlation"],
  "VMC SJ+BF": ["Slater-Jastrow-backflow", ""],
  "VMC SJ+3BD+BF": ["Slater-Jastrow-backflow", "three-body correlation"],
  "DMC SJ": ["Fixed-node DMC", "trial state: Slater-Jastrow", { family: "DMC" }],
  "DMC SJ+3BD+BF": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow + three-body", { family: "DMC" }],
  "CCD, complete-basis limit": ["CCD", "extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "DCD, complete-basis limit": ["DCD", "extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = 1), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = 1 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = 1), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = 1 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = √2), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = √2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = √2), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = √2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = 2), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = 2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = 2), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = 2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = √6), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = √6 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = √6), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = √6 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = √5), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = √5 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = √5), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = √5 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = 2√2), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = 2√2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = 2√2), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = 2√2 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = 3), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = 3 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = 3), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = 3 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-CCD (k_c = 4), complete-basis limit": ["TC-CCD", "correlator cutoff k_c = 4 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "TC-DCD (k_c = 4), complete-basis limit": ["TC-DCD", "correlator cutoff k_c = 4 × 2π/L; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
});

// Rows of sweep-rows-2026-10-19-hegcorr.json (SWEEP.md), track 2: correlation energies stored as QMBL Hartree-Fock + E_c (RULES.md 12.3):
// arXiv:2202.05183 Tables I and III, 1201.4691 (FCIQMC), 1202.4990 (MP2), 1511.05752 (stochastic CC).
Object.assign(NAMES, {
  "SJB-VMC (N = 14 table)": ["Slater-Jastrow-backflow", "single determinant"],
  "SJB-DMC (N = 14 table)": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow; extrapolated: Δτ → 0", { family: "DMC" }],
  "FermiNet (1 dense determinant, N = 14 table)": ["FermiNet", "1 dense determinant, 4 layers 256/32", { family: "other NQS" }],
  "FermiNet (16 dense determinants, N = 14 table)": ["FermiNet", "16 dense determinants, 4 layers 256/32", { family: "other NQS" }],
  "FermiNet (1 block determinant, N = 14 table)": ["FermiNet", "1 block determinant, 4 layers 256/32", { family: "other NQS" }],
  "FermiNet (16 block determinants, N = 14 table)": ["FermiNet", "16 block determinants, 4 layers 256/32", { family: "other NQS" }],
  "i-FCIQMC (M = 114 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 114 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC (M = 186 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 186 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC (M = 358 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 358 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC (M = 778 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 778 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC (M = 1850 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 1850 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC (M = 2368 spin orbitals)": ["FCIQMC", "initiator (n_add = 3), 2368 spin orbitals", { family: "FCIQMC / CC" }],
  "i-FCIQMC, single-point basis-limit estimate (run at M = 1850)": ["FCIQMC", "initiator (n_add = 3), run at 1850 spin orbitals; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "i-FCIQMC, single-point basis-limit estimate (run at M = 922)": ["FCIQMC", "initiator (n_add = 3), run at 922 spin orbitals; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "i-FCIQMC, single-point basis-limit estimate (run at M = 778)": ["FCIQMC", "initiator (n_add = 3), run at 778 spin orbitals; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "MP2, complete-basis limit": ["MP2", "extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSD (initiator stochastic CC), complete-basis limit": ["CCSD", "initiator stochastic coupled cluster at the infinite-population limit; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDT (initiator stochastic CC), complete-basis limit": ["CCSDT", "initiator stochastic coupled cluster at the infinite-population limit; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
});

// Rows of sweep-rows-2026-10-19-heglit2.json (SWEEP.md), track 2: the papers of the 2026-10-17 citation screen; labels carry the paper.
Object.assign(NAMES, {
  "SJ-VMC [Jastrow optimised at Gamma from random starting point 1] (arXiv:2405.00425)": ["Slater-Jastrow", "Jastrow optimised at Gamma from random starting point 1"],
  "SJ-VMC [Jastrow optimised at Gamma from random starting point 2] (arXiv:2405.00425)": ["Slater-Jastrow", "Jastrow optimised at Gamma from random starting point 2"],
  "SJ-VMC [Jastrow optimised at Gamma from random starting point 3] (arXiv:2405.00425)": ["Slater-Jastrow", "Jastrow optimised at Gamma from random starting point 3"],
  "S-DMC (Slater-only fixed-node DMC) [HF nodes; twist Gamma] (arXiv:2405.00425)": ["Fixed-node DMC", "HF nodes; twist Gamma", { family: "DMC" }],
  "SJ-DMC [Jastrow optimised at Gamma, start 1] (arXiv:2405.00425)": ["Fixed-node DMC", "Jastrow optimised at Gamma, start 1", { family: "DMC" }],
  "SJ-DMC [Jastrow optimised at Gamma, start 2] (arXiv:2405.00425)": ["Fixed-node DMC", "Jastrow optimised at Gamma, start 2", { family: "DMC" }],
  "SJ-DMC [Jastrow optimised at Gamma, start 3] (arXiv:2405.00425)": ["Fixed-node DMC", "Jastrow optimised at Gamma, start 3", { family: "DMC" }],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=1 keeps 8 terms i] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=1 keeps 8 terms i"],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=2 keeps 24 terms ] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=2 keeps 24 terms "],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=3 keeps 27 terms ] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=3 keeps 27 terms "],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=5 keeps 27 terms ] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=5 keeps 27 terms "],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=7 keeps 27 terms ] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=7 keeps 27 terms "],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=15 keeps 46 terms] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=15 keeps 46 terms"],
  "SJB-VMC [Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=25 keeps 91 terms] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Wigner-crystal Slater determinant of Gaussian orbitals (C = 0.000148 a.u.), SJB optimised with g=7; truncation parameter g=25 keeps 91 terms"],
  "SJ-VMC [Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000329] (arXiv:2201.08743)": ["Slater-Jastrow", "Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000329"],
  "SJ-DMC [Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000329] (arXiv:2201.08743)": ["Fixed-node DMC", "Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000329", { family: "DMC" }],
  "SJ-VMC [Gaussian exponent C = 0.0001553 (opt.); VMC variance (Ha^2) in the same row: 0.00000274] (arXiv:2201.08743)": ["Slater-Jastrow", "Gaussian exponent C = 0.0001553 (opt.); VMC variance (Ha^2) in the same row: 0.00000274"],
  "SJ-DMC [Gaussian exponent C = 0.0001553 (opt.); VMC variance (Ha^2) in the same row: 0.00000274] (arXiv:2201.08743)": ["Fixed-node DMC", "Gaussian exponent C = 0.0001553 (opt.); VMC variance (Ha^2) in the same row: 0.00000274", { family: "DMC" }],
  "SJB-VMC [Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000252] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000252"],
  "SJB-DMC [Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000252] (arXiv:2201.08743)": ["Fixed-node DMC", "Gaussian exponent C = 0.00011 [Eq. (7)]; VMC variance (Ha^2) in the same row: 0.00000252", { family: "DMC" }],
  "SJB-VMC [Gaussian exponent C = 0.0001503 (opt.); VMC variance (Ha^2) in the same row: 0.00000201] (arXiv:2201.08743)": ["Slater-Jastrow-backflow", "Gaussian exponent C = 0.0001503 (opt.); VMC variance (Ha^2) in the same row: 0.00000201"],
  "SJB-DMC [Gaussian exponent C = 0.0001503 (opt.); VMC variance (Ha^2) in the same row: 0.00000201] (arXiv:2201.08743)": ["Fixed-node DMC", "Gaussian exponent C = 0.0001503 (opt.); VMC variance (Ha^2) in the same row: 0.00000201", { family: "DMC" }],
  "SJ-DMC [Slater-Jastrow wave function, Ewald interaction; DMC time step 0.003 a.u., target population 800, expansion orders Nu=Neta=8] (arXiv:1001.5002)": ["Fixed-node DMC", "Slater-Jastrow wave function, Ewald interaction; DMC time step 0.003 a.u., target population 800, expansion orders Nu=Neta=8", { family: "DMC" }],
  "RHF+ph-AFQMC [phaseless AFQMC with a single-determinant RHF trial, time step 0.005 a.u., 2880 walkers (txt line 325-327); calculated with the PAUXY packag] (arXiv:1905.04361)": ["ph-AFQMC", "phaseless AFQMC with a single-determinant RHF trial, time step 0.005 a.u., 2880 walkers (txt line 325-327); calculated with the PAUXY packag", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [phaseless AFQMC with a single-determinant RHF trial, time step 0.005 a.u., 2880 walkers (txt line 325-327)] (arXiv:1905.04361)": ["ph-AFQMC", "phaseless AFQMC with a single-determinant RHF trial, time step 0.005 a.u., 2880 walkers (txt line 325-327)", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [RHF trial wavefunction] (arXiv:1905.04361)": ["ph-AFQMC", "RHF trial wavefunction", { family: "AFQMC / GFMC" }],
  "UHF+ph-AFQMC [UHF trial wavefunction with spin , RHF initial wavefunction (txt line 597-600)] (arXiv:1905.04361)": ["ph-AFQMC", "UHF trial wavefunction with spin , RHF initial wavefunction (txt line 597-600)", { family: "AFQMC / GFMC" }],
  "NOMSD+ph-AFQMC [ten-determinant non-orthogonal multi-Slater trial wavefunction from projected Hartree-Fock (txt line 630-636)] (arXiv:1905.04361)": ["ph-AFQMC", "ten-determinant non-orthogonal multi-Slater trial wavefunction from projected Hartree-Fock (txt line 630-636)", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [RHF trial, time step 0.005 a.u., 2880 walkers; basis M=1419 (Table V caption: 'Both ph-AFQMC and i-FCIQMC numbers are obtained from M = 1419] (arXiv:1905.04361)": ["ph-AFQMC", "RHF trial, time step 0.005 a.u., 2880 walkers; basis M=1419 (Table V caption: 'Both ph-AFQMC and i-FCIQMC numbers are obtained from M = 1419", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [RHF trial, time step 0.005 a.u., 2880 walkers; basis M=2109] (arXiv:1905.04361)": ["ph-AFQMC", "RHF trial, time step 0.005 a.u., 2880 walkers; basis M=2109", { family: "AFQMC / GFMC" }],
  "CCSD [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSD; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing l; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSD", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSD; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing l; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDT [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDT; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing ; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDT", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDT; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing ; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDTQ [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDTQ", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by ing; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDTQ5 [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ5; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by in; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDTQ5", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ5; ion: CCSD fitted in 1/M with chosen polynomial order, higher levels by in; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "FCIQMC [(i)FCIQMC; initiator used for M > 358 at rs=0.5 (txt line 253-255); CBS value estimated as footnote g; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["FCIQMC", "(i)FCIQMC; initiator used for M > 358 at rs=0.5 (txt line 253-255); CBS value estimated as footnote g; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "FCIQMC [(i)FCIQMC; initiator used for M > 66 at rs=1.0 (txt line 253-255); CBS value estimated as footnote i; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["FCIQMC", "(i)FCIQMC; initiator used for M > 66 at rs=1.0 (txt line 253-255); CBS value estimated as footnote i; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSD [CCMC non-initiator, linear fit in 1/M, three points excluded (rejected by the paper: disagrees with quadratic fit within 2 sigma); extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSD", "CCMC non-initiator, linear fit in 1/M, three points excluded (rejected by the paper: disagrees with quadratic fit within 2 sigma); extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSD [CCMC non-initiator, cubic fit in 1/M, one point excluded (agrees with the quadratic fit within 2 sigma); extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSD", "CCMC non-initiator, cubic fit in 1/M, one point excluded (agrees with the quadratic fit within 2 sigma); extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "iFCIQMC [direct linear 1/M fit including spin orbitals up to M = 4218; shown by the paper to be too negative; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["FCIQMC", "direct linear 1/M fit including spin orbitals up to M = 4218; shown by the paper to be too negative; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCD [full CCD (driver, ladders, rings, crossed-rings, mosaics); equals CCSD in the HEG; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["CCD", "full CCD (driver, ladders, rings, crossed-rings, mosaics); equals CCSD in the HEG; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "FCIQMC-TC [FCIQMC on the transcorrelated Hamiltonian H_TC = exp(-tau) H exp(tau) with the basis-adapted correlation factor of Eq. (22), three-body term] (arXiv:1712.07524)": ["Transcorrelated FCIQMC", "FCIQMC on the transcorrelated Hamiltonian H_TC = exp(-tau) H exp(tau) with the basis-adapted correlation factor of Eq. (22), three-body term", { family: "FCIQMC / CC" }],
  "FCIQMC-TC [FCIQMC on the transcorrelated Hamiltonian H_TC = exp(-tau) H exp(tau) with the basis-adapted correlation factor of Eq. (22), three-body term; extrapolated: 1/M → 0 (complete basis)] (arXiv:1712.07524)": ["Transcorrelated FCIQMC", "FCIQMC on the transcorrelated Hamiltonian H_TC = exp(-tau) H exp(tau) with the basis-adapted correlation factor of Eq. (22), three-body term; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function, Jastrow factor not stated for this table (J1 Eq. 36 or J2 Eq. 39; conclusions, line 1543, say the pseudo] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function, Jastrow factor not stated for this table (J1 Eq. 36 or J2 Eq. 39; conclusions, line 1543, say the pseudo", { family: "DMC" }],
  "fixed-nodes DMC [SJ trial function; time step tau = 0.1 (not ed); 4 walker numbers; 'optimal nw' 354] (arXiv:1304.7298)": ["Fixed-node DMC", "SJ trial function; time step tau = 0.1 (not ed); 4 walker numbers; 'optimal nw' 354", { family: "DMC" }],
  "fixed-nodes DMC [SJ trial function; time step tau = 0.1 (not ed); 4 walker numbers; 'optimal nw' 243] (arXiv:1304.7298)": ["Fixed-node DMC", "SJ trial function; time step tau = 0.1 (not ed); 4 walker numbers; 'optimal nw' 243", { family: "DMC" }],
  "fixed-nodes DMC [SJ trial function; time step tau = 0.05 (not ed); 4 walker numbers; 'optimal nw' 56] (arXiv:1304.7298)": ["Fixed-node DMC", "SJ trial function; time step tau = 0.05 (not ed); 4 walker numbers; 'optimal nw' 56", { family: "DMC" }],
  "fixed-nodes DMC [SJ trial function; time step tau = 0.01 (not ed); 4 walker numbers; 'optimal nw' 40] (arXiv:1304.7298)": ["Fixed-node DMC", "SJ trial function; time step tau = 0.01 (not ed); 4 walker numbers; 'optimal nw' 40", { family: "DMC" }],
});

// arXiv:1310.6806 channel-truncated CCD and RPA variants, track 2 `approximate` rows (RULES.md 4).
Object.assign(NAMES, {
  "lmCCD [ladders + mosaics only; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["lmCCD", "ladders + mosaics only; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "lmrCCD [ladders, mosaics and rings; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["lmrCCD", "ladders, mosaics and rings; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "mCCD [mosaics only (a self-consistent Brueckner MP2); extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["mCCD", "mosaics only (a self-consistent Brueckner MP2); extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "rmCCD [rings and mosaics; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["rmCCD", "rings and mosaics; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "rxmCCD [rings, crossed-rings and mosaics; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["rxmCCD", "rings, crossed-rings and mosaics; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "d+S (KS) [dRPA+SOSEX from a Kohn-Sham (kinetic-energy-only) reference; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["dRPA + SOSEX", "dRPA+SOSEX from a Kohn-Sham (kinetic-energy-only) reference; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "dRPA (KS) [direct RPA from a Kohn-Sham (kinetic-energy-only) reference; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["dRPA", "direct RPA from a Kohn-Sham (kinetic-energy-only) reference; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "d+S (HF) [dRPA+SOSEX from a Hartree-Fock reference; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["dRPA + SOSEX", "dRPA+SOSEX from a Hartree-Fock reference; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "dRPA (HF) [direct RPA from a Hartree-Fock reference; extrapolated: 1/M → 0 (complete basis)] (arXiv:1310.6806)": ["dRPA", "direct RPA from a Hartree-Fock reference; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
});

// qmbl-verify 2026-10-19 (applied 2026-10-20): labels the verification corrected, with their basis or source detail.
Object.assign(NAMES, {
  "DMRG (bond dimension χ = 1024)": ["DMRG", ""],
  "DMRG (bond dimension χ = 512)": ["DMRG", ""],
  "CCSDT (non-initiator stochastic CC energies, basis-set extrapolated; Table II footnote ‡), complete-basis limit": ["CCSDT", "initiator stochastic coupled cluster at the infinite-population limit; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 179 plane waves (358 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 179 plane waves (358 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 925 plane waves (1850 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 925 plane waves (1850 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 1189 plane waves (2378 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 1189 plane waves (2378 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 1213 plane waves (2426 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 1213 plane waves (2426 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 1419 plane waves (2838 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 1419 plane waves (2838 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 2109 plane waves (4218 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 2109 plane waves (4218 spin orbitals), time step 0.005 a.u., 2880 walkers; PAUXY", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 179 plane waves (358 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 179 plane waves (358 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 1189 plane waves (2378 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 1189 plane waves (2378 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 2109 plane waves (4218 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 2109 plane waves (4218 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 81 plane waves (162 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 81 plane waves (162 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 925 plane waves (1850 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 925 plane waves (1850 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "UHF+ph-AFQMC [UHF trial with RHF initial wavefunction (spin projection), basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "UHF trial with RHF initial wavefunction (spin proj.), basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "NOMSD+ph-AFQMC [ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 57 plane waves (114 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "UHF+ph-AFQMC [UHF trial with RHF initial wavefunction (spin projection), basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "UHF trial with RHF initial wavefunction (spin proj.), basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "NOMSD+ph-AFQMC [ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 93 plane waves (186 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "RHF+ph-AFQMC [single-determinant RHF trial, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "single-determinant RHF trial, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "UHF+ph-AFQMC [UHF trial with RHF initial wavefunction (spin projection), basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "UHF trial with RHF initial wavefunction (spin proj.), basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "NOMSD+ph-AFQMC [ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK] (arXiv:1905.04361)": ["ph-AFQMC", "ten-determinant NOMSD trial from projected Hartree-Fock, basis M = 389 plane waves (778 spin orbitals), time step 0.005 a.u., 2880 walkers; QMCPACK", { family: "AFQMC / GFMC" }],
  "CCSD [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSD; CBS extrapolation: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by extrapolating level differences; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSD", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSD; CBS fit: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by fit level differences; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDT [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDT; CBS extrapolation: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by extrapolating level differences; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDT", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDT; CBS fit: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by fit level differences; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDTQ [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; CBS extrapolation: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by extrapolating level differences; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDTQ", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; CBS fit: CCSD fitted in 1/M with the polynomial order chosen by the chi^2 procedure of Sec. IV, higher levels by fit level differences; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDTQ [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; complete-basis estimate from the Table I footnotes; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDTQ", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ; complete-basis estimate from the Table I footnotes; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "CCSDTQ5 [coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ5; complete-basis estimate from the Table I footnotes; extrapolated: 1/M → 0 (complete basis)] (arXiv:1706.09923)": ["CCSDTQ5", "coupled cluster Monte Carlo (HANDE), non-initiator; level CCSDTQ5; complete-basis estimate from the Table I footnotes; extrapolated: 1/M → 0 (complete basis)", { family: "FCIQMC / CC" }],
  "FCIQMC-TC [i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); largest basis M = 1850 spin orbitals, no extrapolation (txt line 691-704: 'such an extrapolation is not necessary')] (arXiv:1712.07524)": ["Transcorrelated FCIQMC", "i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); largest basis M = 1850 spin orbitals, no fit (txt line 691-704: 'such an fit is not necessary')", { family: "FCIQMC / CC" }],
  "FCIQMC-TC [i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); M^(-5/3) extrapolation to the complete basis (Fig. 4)] (arXiv:1712.07524)": ["Transcorrelated FCIQMC", "i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); M^(-5/3) fit to the complete basis (Fig. 4)", { family: "FCIQMC / CC" }],
  "FCIQMC-TC [i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); value of the largest basis of Fig. 3 (M not printed in the text), no extrapolation ('simply taken from those of the used largest basis sets', txt line 805-806)] (arXiv:1712.07524)": ["Transcorrelated FCIQMC", "i-FCIQMC (initiator 3.0, semi-stochastic, |D| = 10000) on the transcorrelated Hamiltonian with the basis-adapted correlation factor of Eq. (22); three-body operator dropped except its RPA-type two-body contraction (Eq. 25); value of the largest basis of Fig. 3 (M not printed in the text), no fit ('simply taken from those of the used largest basis sets', txt line 805-806)", { family: "FCIQMC / CC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.5, 0.1, 0.05 (tau -> 0 extrapolation, Table II)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.5, 0.1, 0.05 (tau -> 0 fit, Table II)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.3, 0.1, 0.05 (tau -> 0 extrapolation, Table II)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.3, 0.1, 0.05 (tau -> 0 fit, Table II)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.05, 0.03, 0.005 (tau -> 0 extrapolation, Table II)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.05, 0.03, 0.005 (tau -> 0 fit, Table II)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.01, 0.005, 0.001 (tau -> 0 extrapolation, Table II)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; nw = 600; intercept a of a linear fit e0 = a + b tau over tau = 0.01, 0.005, 0.001 (tau -> 0 fit, Table II)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; tau = 0.1 (not extrapolated in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ extrapolation, Table III)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; tau = 0.1 (not fit in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ fit, Table III)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; tau = 0.05 (not extrapolated in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ extrapolation, Table III)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; tau = 0.05 (not fit in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ fit, Table III)", { family: "DMC" }],
  "fixed-nodes DMC [Slater-Jastrow (SJ) trial function; tau = 0.01 (not extrapolated in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ extrapolation, Table III)] (arXiv:1304.7298)": ["Fixed-node DMC", "Slater-Jastrow (SJ) trial function; tau = 0.01 (not fit in tau); intercept a of a linear fit e0 = a + b/nw over 4 walker numbers (nw -> ∞ fit, Table III)", { family: "DMC" }],
});

// Pass 2026-10-20-butler (SWEEP.md): the largest-basis CCD of the data release of arXiv:2403.04645.
Object.assign(NAMES, {
  "CCD (3071 plane waves, data release of arXiv:2403.04645)": ["CCD", "3071 plane waves (6142 spin orbitals)", { family: "FCIQMC / CC" }],
});

// Pass 2026-10-20-azadism (SWEEP.md): the bcc Wigner crystals of the Supplemental Material of arXiv:2201.08743.
Object.assign(NAMES, {
  "VMC (Slater-Jastrow, ferromagnetic bcc crystal, Supplemental Material)": ["Slater-Jastrow", "ferromagnetic bcc crystal"],
  "DMC (Slater-Jastrow, ferromagnetic bcc crystal, Supplemental Material)": ["Fixed-node DMC", "trial state: Slater-Jastrow, ferromagnetic bcc crystal; extrapolated: Δτ → 0", { family: "DMC" }],
  "VMC (Slater-Jastrow, antiferromagnetic bcc crystal, Supplemental Material)": ["Slater-Jastrow", "antiferromagnetic bcc crystal"],
  "DMC (Slater-Jastrow, antiferromagnetic bcc crystal, Supplemental Material)": ["Fixed-node DMC", "trial state: Slater-Jastrow, antiferromagnetic bcc crystal; extrapolated: Δτ → 0", { family: "DMC" }],
  // Their fluid tables I-VIII: plane-wave determinant at Gamma, DMC not extrapolated in the time step (captions).
  "VMC (Slater-Jastrow, fluid, Supplemental Material)": ["Slater-Jastrow", "plane-wave determinant"],
  "DMC (Slater-Jastrow, fluid, Supplemental Material)": ["Fixed-node DMC", "trial state: Slater-Jastrow, plane-wave determinant; finite time step", { family: "DMC" }],
  "VMC (Slater-Jastrow-backflow, fluid, Supplemental Material)": ["Slater-Jastrow-backflow", "plane-wave determinant"],
  "DMC (Slater-Jastrow-backflow, fluid, Supplemental Material)": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow, plane-wave determinant; finite time step", { family: "DMC" }],
});

// Rows of sweep-rows-2026-10-20-families.json (SWEEP.md): the labels scripts/families_2026_10_20.mjs writes.
// arXiv:1411.5198 Tables I-II (Kitaev, pair wave functions; MP = momentum projection, KL = Kitaev-liquid
// constraint on the hexagon fluxes), 2112.08394 Table III, 2009.04129 Supplement, cond-mat/0605464,
// 2311.16889 Table I, 2505.03466, 2309.10955 Table III, 2503.20122 Table VI, cond-mat/0309368,
// 2110.06390 Table IV, 2206.07370 Table 1. The pair wave functions of arXiv:1411.5198 (Kurita, Yamaji,
// Morita & Imada) are mVMC's generalized Pfaffian pair-product states: ansatz PP (splitName, 2026-10-23).
Object.assign(NAMES, {
  "|ψpair⟩ (Table I)": ["mVMC", "pair wave function"],
  "|ψMP⟩ (Table I)": ["mVMC", "pair wave function; projected: K = 0"],
  "|ψKL⟩ (Table I)": ["mVMC", "pair wave function, hexagon fluxes fixed (Kitaev-liquid constraint)"],
  "Exact (Table I)": ["ED", ""],
  "Exact": ["Exact solution", ""],
  "DMRG χ=512": ["DMRG", "", { bond_dimension: 512 }],
  "DMRG χ=1024": ["DMRG", "", { bond_dimension: 1024 }],
  "isoTNS D=4, η=8": ["isoTNS", "η = 8", { bond_dimension: 4, family: "tensor network" }],
  "isoTNS D=6, η=12": ["isoTNS", "η = 12", { bond_dimension: 6, family: "tensor network" }],
  "exact ground-state energy Eg(Φy = 1)": ["Exact solution", "free Majorana fermions, Wilson-loop sector Φy = +1"],
  "exact diagonalisation (Lanczos)": ["ED", "Lanczos"],
  "exact diagonalizations (6 x 6)": ["ED", ""],
  "exact values": ["ED", ""],
  "ED (ALPS)": ["ED", "ALPS"],
  "ED (SpinED)": ["ED", "SpinED"], // arXiv:2606.04558 Appendix D
  // arXiv:2511.21651 Table 1 (10x10 open Heisenberg): DMRG (ITensors) and vDBF; vDBF extrapolates in the energy variance (Fig. 2).
  "DMRG chi=3500": ["DMRG", "", { bond_dimension: 3500 }],
  "DMRG chi=3500, extrapolated": ["DMRG", "extrapolated: χ → ∞ (from χ = 3500)"],
  "vDBF eps=1e-3, max_iter=100, n_rots=100": ["vDBF", "ε = 1e-3, 100 iterations, 100 rotations per iteration"],
  "vDBF eps=1e-3, max_iter=100, n_rots=100, zero-variance extrapolation": ["vDBF", "ε = 1e-3, 100 iterations, 100 rotations per iteration; extrapolated: variance → 0 (linear and quadratic fits)"],
  "vDBF eps=1e-4, max_iter=100, n_rots=100": ["vDBF", "ε = 1e-4, 100 iterations, 100 rotations per iteration"],
  "vDBF eps=1e-4, max_iter=100, n_rots=100, zero-variance extrapolation": ["vDBF", "ε = 1e-4, 100 iterations, 100 rotations per iteration; extrapolated: variance → 0 (linear and quadratic fits)"],
  "vDBF eps=5e-5, max_iter=100, n_rots=100": ["vDBF", "ε = 5e-5, 100 iterations, 100 rotations per iteration"],
  "vDBF eps=5e-5, max_iter=100, n_rots=100, zero-variance extrapolation": ["vDBF", "ε = 5e-5, 100 iterations, 100 rotations per iteration; extrapolated: variance → 0 (linear and quadratic fits)"],
  "vDBF eps=1e-5, max_iter=100, n_rots=100": ["vDBF", "ε = 1e-5, 100 iterations, 100 rotations per iteration"],
  "vDBF eps=1e-5, max_iter=100, n_rots=100, zero-variance extrapolation": ["vDBF", "ε = 1e-5, 100 iterations, 100 rotations per iteration; extrapolated: variance → 0 (linear and quadratic fits)"],
  "exact ground-state energy (Table I caption)": ["Exact solution", ""],
  "Transformer, n_l = 2": ["Transformer", "n_l = 2 layers"],
  "Transformer, n_l = 4": ["Transformer", "n_l = 4 layers"],
  // L = 16 and 18 ran a different network (arXiv:2311.16889 App. D: 'This method is employed in our simulations
  // of the 16 x 16 and 18 x 18 lattice systems'; qmbl-verify 2026-10-23, ruled 2026-10-24)
  "Transformer, n_l = 8": ["Transformer", "n_l = 8 layers", { instance_detail: Object.fromEntries([256, 324].map(n =>
    [`ShastrySutherland/square_${n}_P_J0.8_Jd1`, "n_l = 8 layers, local attention (window 5 x 5 patches, patch size b = 2), h = 12, d = 72"])) }],
  "Transformer, Extrap. (n_l → ∞, variance extrapolation)": ["Transformer", "extrapolated: variance → 0 (n_l = 2, 4, 8 layers)"],
  "ConvNext (6,3,3)[2,2]": ["ConvNeXt", "(6,3,3)[2,2]"],
  "ConvNext (4,3,2)[1,1], with patching": ["ConvNeXt", "(4,3,2)[1,1], with patching"],
  "ConvNext (4,3,2)[1,1], without patching": ["ConvNeXt", "(4,3,2)[1,1], without patching"],
  "GNN (Table IV)": ["GNN", ""],
  "GNN-2 (Table IV)": ["GNN", "GNN-2, separate amplitude and phase networks"],
  "ResNet (Table IV)": ["ResNet", "baseline of arXiv:2110.06390"],
  "LCN": ["LCN", "", { family: "CNN / ResNet" }],
});
for (const D of [4, 6, 8, 10]) NAMES[`finite PEPS, D = ${D}`] = ["PEPS", "finite", { bond_dimension: D }];
for (const s of ["(+,+)", "(+,−)", "(−,+)"])
  NAMES[`VMC, |ψKL⟩ with Wilson-loop projection, (Wx,Wy) = ${s} (Table II)`] = ["mVMC", `pair wave function, hexagon fluxes fixed, Wilson-loop sector (Wx,Wy) = ${s}`];
for (const [c, label] of [["(i)", "EP state"], ["(ii)", "switch plaquette"], ["(iii)", "switch plaquette, -Δ2"], ["(iv)", "No plaquette order"],
  ["(v)", "other EP state"], ["(vi)", "EP phase in 16x16 sites"], ["(vii)", "no potential, t2 dominate"], ["(viii)", "no potential, Δ2 dominate"],
  ["(ix)", "small potential"], ["(x)", "no Δ2"], ["(xi)", "splitting Néel phase"], ["(xii)", "splitting Néel, no large t2"], ["(xiii)", "splitting Néel, no Néel order"]])
  NAMES[`Gutzwiller-projected parton state, case ${c} ${label}`] = ["VMC", `Gutzwiller-projected partons, Table VI case ${c}: ${label}`];

// Pass 2026-10-22-tj (SWEEP.md): the first rows of the t-J family, the labels its generator writes
// (scripts/tj_2026_10_22.mjs). arXiv:cond-mat/0606659 Tables I-II (RVB and Pfaffian states, lattice
// fixed node, the finite-difference estimate of Eq. 15), cond-mat/0009149 Table I (Lanczos steps and
// fixed node on the projected BCS state), cond-mat/0006353 Tables 1.1-1.2 (p Lanczos steps on the
// projected BCS + Jastrow state, statistical FLST or exact), cond-mat/0110460, cond-mat/0104067
// (power-Lanczos levels PL0-PL2 on the d-wave RVB state), cond-mat/0010072, cond-mat/9706147,
// 1908.10000, cond-mat/0103096, 2602.21206, 2406.16865, cond-mat/0508035. Names follow the method/ansatz
// split (splitName, 2026-10-23): a lattice fixed-node row names its trial state in the slot (RVB, Pfaffian,
// or the VMC state of the same paper, read as Gutzwiller); the Pfaffian VMC state is ansatz Pfaffian; the
// hole states of Cui, Zhao & Weng are ansatz "phase string" or "Bloch wave", the sources' names.
Object.assign(NAMES, {
  "E_VMC^RVB": ["VMC", "RVB (projected BCS + Jastrow, no antiferromagnetic field)", { family: "classic VMC" }],
  "E_FN^RVB": ["Fixed-node GFMC", "lattice fixed node; trial state: RVB, projected BCS + Jastrow", { family: "AFQMC / GFMC" }],
  "E_VMC^Pfaff": ["Pfaffian", "projected BCS + antiferromagnetic field + Jastrow", { family: "backflow / Pfaffian" }],
  "E_FN^Pfaff": ["Fixed-node GFMC", "lattice fixed node; trial state: Pfaffian, projected BCS + antiferromagnetic field + Jastrow", { family: "AFQMC / GFMC" }],
  // Eq. 15 estimates <H> over the fixed-node state, not the fixed-node energy (ruled 2026-10-24).
  "Ẽ_Ψ0^γ=0 (Eq. 15, Pfaff)": ["Fixed-node GFMC", "trial state: Pfaffian; Eq. (15) finite-difference estimate, from fixed-node runs at γ = 0 and γ̃ = 1, of the expectation value of H over the γ = 0 fixed-node ground state (an upper bound to it)", { family: "AFQMC / GFMC" }],
  "E_ex (Lanczos)": ["ED", "Lanczos"],
  "Exact (D. Poilblanc, unpublished)": ["ED", ""],
  "VMC+LS": ["VMC", `projected BCS + Jastrow, ${LANCZOS(1)}`, { family: "classic VMC" }],
  "VMC+2LS": ["VMC", `projected BCS + Jastrow, ${LANCZOS(2)}`, { family: "classic VMC" }],
  "VMC+FN": ["Fixed-node GFMC", "lattice fixed node; trial state: VMC, projected BCS + Jastrow", { family: "AFQMC / GFMC" }],
  "VMC+LS+FN": ["Fixed-node GFMC", `lattice fixed node; trial state: VMC, projected BCS + Jastrow, ${LANCZOS(1)}`, { family: "AFQMC / GFMC" }],
  "Best SR": ["VMC", "stochastic reconfiguration state at the best r, energy by forward walking", { family: "classic VMC" }],
  "FN+2LS": ["Fixed-node GFMC", `lattice fixed node; trial state: VMC, projected BCS + Jastrow, ${LANCZOS(2)}`, { family: "AFQMC / GFMC" }],
  "zero variance extrapolation": ["VMC", "projected BCS + Jastrow with Lanczos steps; extrapolated: variance → 0", { family: "classic VMC" }],
  "exact (p = ∞)": ["ED", "Lanczos"],
  // The source names these E_GS, the ground state, computed in the sector S = 0, K = (0, 0) (footnote 7).
  "ED (sector S = 0, K = (0,0))": ["ED", "Lanczos in the sector S = 0, K = (0, 0), named the ground state by the source"],
  "Lanczos": ["ED", "Lanczos"],
  "E_ED": ["ED", ""],
  "exact diagonalization": ["ED", ""],
  // Dc as the journal version states it (arXiv v1: Dc = 48).
  "E_fPEPS (D = 12, Dc = 56)": ["fPEPS", "gradient optimisation, contraction dimension Dc = 56", { bond_dimension: 12, family: "tensor network" }],
  "SU(2) DMRG, m = 500": ["DMRG", "symmetric: SU(2)", { bond_dimension: 500 }],
  "SU(2) DMRG, m = 800": ["DMRG", "symmetric: SU(2)", { bond_dimension: 800 }],
  "SU(2) DMRG, m = 1200": ["DMRG", "symmetric: SU(2)", { bond_dimension: 1200 }],
  "SU(2) DMRG, m → ∞ (zero truncation error)": ["DMRG", "symmetric: SU(2); extrapolated: truncation error → 0"],
  "VMC (single-hole ansatz with antimeron, Eq. 6)": ["phase string", "single-hole phase-string state with an antimeron", { family: "classic VMC" }],
  "|Ψ_Bloch⟩_1h": ["Bloch wave", "single-hole Bloch-wave state", { family: "classic VMC" }],
  "|Ψ_Lanczos⟩_1h": ["Bloch wave", `single-hole Bloch-wave state, ${LANCZOS(1)}`, { family: "classic VMC" }],
  "|Ψ_0⟩_1h": ["Bloch wave", "single-hole Bloch-wave-like state, m = 0", { family: "classic VMC" }],
  "|Ψ_±1⟩_1h": ["phase string", "single-hole phase-string state, m = ±1", { family: "classic VMC" }],
  "|Ψ̃_±1⟩_1h": ["phase string", "single-hole phase-string state, m = ±1, with longitudinal spin-polaron factor", { family: "classic VMC" }],
  "|Ψ_0⟩_2h": ["Bloch wave", "two-hole Bloch-wave-like state, m = 0", { family: "classic VMC" }],
  "|Ψ_±1⟩_2h": ["phase string", "two-hole phase-string state, m = ±1", { family: "classic VMC" }],
  "|Ψ̃_±1⟩_2h": ["phase string", "two-hole phase-string state, m = ±1, with longitudinal spin-polaron factor", { family: "classic VMC" }],
});

// Pass 2026-11-16-holstein (SWEEP.md): the first rows of the Holstein family, the labels its generator
// writes (scripts/holstein_2026_11_16.mjs). The phonon cutoff of a truncated boson space is detail
// (RULES.md 2.1); a bond dimension is compute.
const VMC_OI = "BCS state with electron-electron and phonon Jastrow factors"; // arXiv:1403.4150
Object.assign(NAMES, {
  "MLP (this work)": ["MLP", "complex neural-network correlator on a Hartree-Fock reference", { family: "other NQS" }],
  "GFMC (Δτ → 0)": ["GFMC", "positive guiding function; extrapolated: Δτ → 0 (linear in two time steps)", { family: "AFQMC / GFMC" }],
  "VMC1 (no P_e-ph)": ["VMC", `${VMC_OI}, no electron-phonon correlation factor, phonon cutoff 10`, { family: "classic VMC" }],
  "VMC2 (with P_e-ph)": ["VMC", `${VMC_OI} and the electron-phonon correlation factor, phonon cutoff 10`, { family: "classic VMC" }],
  "VMC, no e-ph correlation factor": ["VMC", `${VMC_OI}, no electron-phonon correlation factor, phonon cutoff 40`, { family: "classic VMC" }],
  "VMC, P_e-ph, rc = 0": ["VMC", `${VMC_OI} and the electron-phonon correlation factor of range 0, phonon cutoff 40`, { family: "classic VMC" }],
  "VMC, P_e-ph, rc = 1": ["VMC", `${VMC_OI} and the electron-phonon correlation factor of range 1, phonon cutoff 40`, { family: "classic VMC" }],
  "VMC, P_e-ph, rc = 2": ["VMC", `${VMC_OI} and the electron-phonon correlation factor of range 2, phonon cutoff 40`, { family: "classic VMC" }],
  "PP-2DMRG, n_ph = 63": ["DMRG", "projected purification, two-site update, 63 phonons per site", { family: "tensor network" }],
  "DMRG3S+LBO, n_ph = 63": ["DMRG", "DMRG3S with local basis optimization, 63 phonons per site", { family: "tensor network" }],
  "DMRG, m = 400": ["DMRG", "up to 2^5 − 1 = 31 phonons per site, up to 400 density-matrix eigenstates kept", { bond_dimension: 400 }],
  "DMRG (iTensor)": ["DMRG", "ITensor"],
  "SC-VAED": ["ED", "self-consistently grown variational basis (SC-VAED)"],
  "fb-BE, BE2": ["bootstrap embedding", "BE2 fragments (a site and its nearest neighbours), phonons in a coherent-state mean field", { family: "other" }], // arXiv:2603.11463
  "fb-BE, BE3": ["bootstrap embedding", "BE3 fragments, phonons in a coherent-state mean field", { family: "other" }],
  // Re-read of held values, 2026-11-26 (passes/rows/sweep-rows-2026-11-26-reread.json).
  "CS-HF": ["Hartree-Fock", "coherent-state phonons", { family: "other" }], // arXiv:2310.13084
  "L=4 (ED)": ["ED", ""], // arXiv:1112.3331 Table I (J. Richter's data)
  "L=6 (ED)": ["ED", ""],
  "exact finite-size diagonalization": ["ED", ""], // arXiv:cond-mat/9402061
  "LF-HF": ["Hartree-Fock", "Lang-Firsov transformed", { family: "other" }],
  "LF-HF uniform": ["Hartree-Fock", "Lang-Firsov transformed, uniform displacement", { family: "other" }],
  "GLF-HF": ["Hartree-Fock", "generalized Lang-Firsov transformed", { family: "other" }],
  "Variational, superposition of large- and small-polaron Bloch states (k = 0)": ["variational state", "superposition of large- and small-polaron Bloch states, k = 0", { family: "other" }], // arXiv:cond-mat/0011180
  "DMRG (SU(2), m = 3000 states)": ["DMRG", "SU(2)", { bond_dimension: 3000, family: "tensor network" }], // arXiv:1209.1858, footnote 60
  "DMRG (U(1), m = 19860 states; S. R. White, unpublished)": ["DMRG", "U(1)", { bond_dimension: 19860, family: "tensor network" }],
  "Gutzwiller-projected Z2[0,pi]beta RVB (VMC)": ["VMC", "Z2[0,π]β spin liquid"],
  "gapped Z2[0,pi]beta* spin liquid (VMC)": ["VMC", "gapped Z2[0,π]β* spin liquid"],
  "HFPS (partially-filled stripe, initialised with Delta_0 = 0.0, Table I)": ["HFPS", "partially filled stripe, initial Δ0 = 0.0"],
  "HFPS (partially-filled stripe, initialised with Delta_0 = 0.2, Table I)": ["HFPS", "partially filled stripe, initial Δ0 = 0.2"],
  "HFPS (partially-filled stripe, initialised with Delta_0 = 0.5, Table I)": ["HFPS", "partially filled stripe, initial Δ0 = 0.5"],
  "Tensor-Backflow (NN backflow, direct optimization, Ep = 0), 16x16 OBC, started from the PBC state": ["Tensor-Backflow", "neural-network backflow, started from the periodic state"],
  "Tensor-Backflow + 1 Lanczos step (NN backflow, direct optimization, Ep = 1), 16x16 OBC, started from the PBC state": ["Tensor-Backflow", `neural-network backflow, started from the periodic state, ${LANCZOS(1)}`],
  // Pass 2026-11-26 (scripts/holstein_2026_11_26.mjs): arXiv:1602.04195 and arXiv:2405.08701, Fig. 2.
  "DMET (2-site cluster), 8 phonons": ["DMET", "2-site impurity cluster, exact-diagonalization solver, phonon cutoff 8", { family: "other" }],
  "DMRG (Fehske & Jeckelmann), 8 phonons": ["DMRG", "phonon cutoff 8", { family: "tensor network" }],
  "MLP (nH = 1)": ["MLP", "1 hidden neuron", { family: "other NQS" }],
  "MLP (nH = 5)": ["MLP", "5 hidden neurons", { family: "other NQS" }],
  "MLP (nH = 10)": ["MLP", "10 hidden neurons", { family: "other NQS" }],
  "MLP (nH = 20)": ["MLP", "20 hidden neurons", { family: "other NQS" }],
  "CP-AFQMC/TP-LLF(2)": ["CP-AFQMC", "trial state: TP-LLF(2), two Lang-Firsov states", { family: "AFQMC / GFMC" }],
  "Global-Local variation": ["Global-Local variation", "", { family: "other" }],
  "|Ψel-ph⟩ (α = 0)": ["VMC", "electron-phonon entangled wave function without the RBM factor, phonon cutoff 15", { family: "classic VMC" }], // arXiv:2001.02106
  "ED, 10 phonons": ["ED", "10 phonons (5.3 × 10^6 states)"],
  "ED, 12 phonons": ["ED", "12 phonons (3.0 × 10^7 states)"],
  // QMBL issue #19 (RULES.md 8.3): one electron at k = 0, basis grown by applying H (Bonča, Trugman & Batistić, PRB 60, 1633).
  "ED, Bonča-Trugman-Batistić phonon basis": ["ED", "one electron at k = 0 in a phonon basis grown by applying H (Bonča, Trugman & Batistić)"],
});
for (const [p, d] of [[1, "0.20"], [2, "0.55"]]) {
  NAMES[`FLST, p = ${p}, Δ_BCS = ${d}`] = ["VMC", `projected BCS + Jastrow, Δ_BCS = ${d}, ${LANCZOS(p)} (statistical, FLST)`, { family: "classic VMC" }];
}
NAMES["exact p-LS, p = 1, Δ_BCS = 0.20"] = ["VMC", `projected BCS + Jastrow, Δ_BCS = 0.20, ${LANCZOS(1)} (applied exactly)`, { family: "classic VMC" }];
for (const [p, d] of [[0, "0.00"], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [k, "0.55"])])
  NAMES[`p-LS, p = ${p}, Δ_BCS = ${d}`] = ["VMC", `projected BCS + Jastrow, Δ_BCS = ${d}${p ? `, ${LANCZOS(p)}` : ""} (applied exactly)`, { family: "classic VMC" }];
for (const [lv, pows] of [["PL0", [0, 2, 4, 6, 8]], ["PL1", [0, 2, 4, 6, 8]], ["PL2", [0, 2, 4]]]) {
  for (const n of pows) NAMES[`${lv}, power = ${n}`] = ["Power-Lanczos", `${lv} on the d-wave RVB state with antiferromagnetic correlation, power ${n}`, { family: "AFQMC / GFMC" }];
  NAMES[`${lv}, power → ∞ (exponential fit)`] = ["Power-Lanczos", `${lv} on the d-wave RVB state, exponential fit of the energies to infinite power`, { family: "AFQMC / GFMC" }];
}

// Pass sweep-rows-2026-11-12-frustrated (scripts/frustrated_2026_11_12.mjs): Gutzwiller-projected
// fermionic states by VMC on kagome, pyrochlore and shuriken tori. Flux labels as printed: kagome
// [triangle, hexagon; n.n.n. triangles] (arXiv:1011.3954, 1105.0341), pyrochlore flux triads
// (arXiv:0807.2036 Table I), shuriken (Φ_Δ, Φ_⊿, Φ_□) and the two dimer states (arXiv:2110.08198 Table I).
Object.assign(NAMES, {
  "Zero-variance extrapolation of VMC (0,1 Lanczos steps)": ["VMC", `${DIRAC}; extrapolated: variance → 0 (two points, p = 0, 1)`],
  "U(1) Dirac SL (NN)": ["VMC", `${DIRAC}, [0,π] flux, n.n. hopping`],
  "uniform RVB SL [0, 0] (NN)": ["VMC", "uniform RVB spin liquid, [0,0] flux, n.n. hopping"],
  "U(1) Dirac state [0, π] (n.n.)": ["VMC", `${DIRAC}, [0,π] flux, n.n. hopping`],
  "uniform PFS [0, 0] (n.n.)": ["VMC", "uniform projected Fermi sea, [0,0] flux, n.n. hopping"],
  "extended Dirac [0, π; 0, π] (n.n.n. hopping)": ["VMC", `${DIRAC}, [0,π;0,π] flux, n.n.n. hopping`],
  "extended uniform PFS [0, 0; π, π] (n.n.n. hopping)": ["VMC", "uniform projected Fermi sea, [0,0;π,π] flux, n.n.n. hopping"],
  // arXiv:1712.04579 Tables S1, S2 at J▽/J∆ = 1
  "U(1) Dirac spin liquid with n.n.n. hopping (VMC)": ["VMC", `${DIRAC}, n.n.n. hopping`],
  "gapped Z2[0,π]β* spin liquid (VMC)": ["VMC", "gapped Z2[0,π]β* spin liquid"],
});
for (const f of ["[0, 0, 0]", "[π/2, π/2, 0]", "[π/2, −π/2, 0]", "[0, 0, π]"])
  NAMES[`VMC, ${f} flux state`] = ["VMC", `projected fermionic state, ${f.replace(/ /g, "")} flux${/π\/2/.test(f) ? " (chiral)" : ""}`];
for (const f of ["FS (0, 0, 0)", "FS (0, 0, π)", "FS (π, 0, π)", "Chiral (π/2, π/2, π)", "Chiral (π/2, −π/2, 0)", "Chiral (π/2, −π/2, π)"])
  NAMES[`Gutzwiller projected ${f}`] = ["VMC", `U(1) spin liquid, ${f.startsWith("FS") ? "non-chiral (FS ansatz)" : "chiral"}, ${f.replace(/^\w+ /, "").replace(/ /g, "")} flux`];
// Pass sweep-rows-2026-11-18-kagome (scripts/kagome_2026_11_18.mjs): Ran, Hermele, Lee & Wen, PRL 98, 117205
// Tables I and III, and the remaining 432-site values of arXiv:1105.0341.
for (const [s, d] of [["SL-[π/2, 0] spin liquid", "U(1) spin liquid, [π/2,0] flux"], ["SL-[±π/2, 0] spin liquid", "U(1) spin liquid, [±π/2,0] flux"],
  ["SL-[π/2, π] spin liquid", "U(1) spin liquid, [π/2,π] flux"], ["uniform RVB SL-[0, 0] spin liquid", "uniform RVB spin liquid, [0,0] flux"],
  ["VBS state (|χ1/χ2| = 1.05)", `VBS state next to the ${DIRAC}, |χ1/χ2| = 1.05`], ["VBS state (|χ1/χ2| = 0.95)", `VBS state next to the ${DIRAC}, |χ1/χ2| = 0.95`],
  ["chiral spin liquid (θ = 0.05)", "chiral spin liquid, θ = 0.05 flux through the triangles"]])
  NAMES[`VMC, Gutzwiller-projected ${s}, mixed spinon boundary conditions`] = ["VMC", `${d}, mixed spinon boundaries`];
Object.assign(NAMES, {
  "VMC, extended U(1) Dirac SL [0, π; 0, π] (optimised 2nd-neighbour hopping)": ["VMC", `${DIRAC}, [0,π;0,π] flux, n.n.n. hopping`],
  "VMC, extended uniform RVB SL [0, 0; π, π] (optimised 2nd-neighbour hopping)": ["VMC", "uniform RVB spin liquid, [0,0;π,π] flux, n.n.n. hopping"],
  "VMC, extended uniform RVB SL [0, 0] (optimised hopping to 3rd neighbours)": ["VMC", "uniform RVB spin liquid, [0,0] flux, hopping to 3rd neighbours"],
});
NAMES["Gutzwiller projected L6-VBC"] = ["VMC", "loop-six valence-bond crystal (L6-VBC)"];
NAMES["Gutzwiller projected PW-VBC"] = ["VMC", "pinwheel valence-bond crystal (PW-VBC)"];
// arXiv:1405.3259 Tables VI-VIII (transverse-field Ising, open squares) and arXiv:2510.20063 Table 2.
for (const D of [2, 3, 4]) NAMES[`finite PEPS, full update, D = ${D}`] = ["PEPS", "finite PEPS, full update", { bond_dimension: D, family: "tensor network" }];
for (const D of [2, 3, 4, 5, 6, 7]) NAMES[`finite PEPS, simple update, D = ${D}`] = ["PEPS", "finite PEPS, simple update", { bond_dimension: D, family: "tensor network" }];
NAMES["block MPS alternating optimization (reference, bond dimension up to 5000)"] = ["DMRG", "block MPS alternating optimization, bond dimension up to 5000"];

// Pass sweep-rows-2026-11-11-instances: the cells the Ketboard/tachys pass held for want of an instance.
// arXiv:2304.01996 (NeurIPS 2023), Tables 1-4 on the open squares. PixelCNN is the gated PixelCNN of
// Appendix D, 7 layers and 48 hidden dimensions unless the label says (layers-hidden); ANTN is that
// PixelCNN carrying an MPS of the bond dimension in the label, in the elementwise or blockwise
// construction, initialised from the DMRG MPS (Appendix D) unless (RI); (S) is the Marshall sign rule,
// (NS) and every unlabelled row are without it (Sec. 6.2, Table 4 caption); (P) is a PixelCNN
// pretrained on the MPS result (Table 3 caption). The MPS rows are DMRG at the stated bond dimension.
{
  const PIX = (l, h) => `${l} layers, ${h} hidden dimensions`;
  const CNN = { family: "CNN / ResNet" }, ANTN = b => ({ bond_dimension: b, family: "tensor network" });
  Object.assign(NAMES, {
    "RBM (NS)": ["RBM", "no sign rule"],
    "RBM (S)": ["RBM", "Marshall sign rule"],
    "PixelCNN (NS)": ["PixelCNN", `${PIX(7, 48)}, no sign rule`, CNN],
    "PixelCNN (S)": ["PixelCNN", `${PIX(7, 48)}, Marshall sign rule`, CNN],
    "PixelCNN (P) (7-48)": ["PixelCNN", `${PIX(7, 48)}, pretrained on the MPS result, no sign rule`, CNN],
    "Elementwise (8 NS)": ["ANTN", `elementwise, PixelCNN ${PIX(7, 48)}, no sign rule`, ANTN(8)],
    "Elementwise (8 S)": ["ANTN", `elementwise, PixelCNN ${PIX(7, 48)}, Marshall sign rule`, ANTN(8)],
    "Blockwise (70 NS)": ["ANTN", `blockwise, PixelCNN ${PIX(7, 48)}, no sign rule`, ANTN(70)],
    "Blockwise (70 S)": ["ANTN", `blockwise, PixelCNN ${PIX(7, 48)}, Marshall sign rule`, ANTN(70)],
    "EW (7-48-8)": ["ANTN", `elementwise, PixelCNN ${PIX(7, 48)}, no sign rule`, ANTN(8)],
    "EW (RI) (7-48-8)": ["ANTN", `elementwise, PixelCNN ${PIX(7, 48)}, MPS randomly initialised, no sign rule`, ANTN(8)],
    "BW (7-48-70)": ["ANTN", `blockwise, PixelCNN ${PIX(7, 48)}, no sign rule`, ANTN(70)],
  });
  for (const b of [8, 70, 1024]) NAMES[`MPS (${b})`] = ["DMRG", "", { bond_dimension: b }];
  for (const [l, h] of [[7, 48], [8, 48], [9, 48], [10, 48], [11, 48], [12, 48], [15, 48], [20, 48], [8, 72], [9, 72], [10, 72], [11, 72], [12, 72]])
    NAMES[`PixelCNN (${l}-${h})`] = ["PixelCNN", `${PIX(l, h)}, no sign rule`, CNN];
  for (const [l, h] of [[11, 48], [12, 48], [15, 48], [20, 48], [11, 72], [12, 72]])
    NAMES[`PixelCNN (S) (${l}-${h})`] = ["PixelCNN", `${PIX(l, h)}, Marshall sign rule`, CNN];
  // arXiv:2510.08430 Table 2: one Vision Transformer (two-layer encoder) optimised two ways.
  NAMES["Block-layer QGT (ViT)"] = ["ViT", "two-layer encoder, QGT block-diagonal by network layer"];
  NAMES["Full QGT (ViT)"] = ["ViT", "two-layer encoder, full sampled QGT (SR)"];
}

// Systematic families of strings, matched when no exact entry exists.
// Pass sweep-rows-2026-11-26-kbgap and -kbgapnew: the Ketboard/tachys gap of 2026-11-26.
const TN = { family: "tensor network" }, AF = { family: "AFQMC / GFMC" };
const GPEPS_PROJ = "projected: point group (simplified), spin parity"; // arXiv:2611.26604: 'mirror reflections in the x and y directions and spin inversion'
Object.assign(NAMES, {
  "NN-GPEPS, Nv = 3 (projected)": ["NN-GPEPS", `N_v = 3; ${GPEPS_PROJ}`, TN],
  "NN-GPEPS, Nv = 4 (projected)": ["NN-GPEPS", `N_v = 4; ${GPEPS_PROJ}`, TN],
  "NN-GPEPS (extrapolated)": ["NN-GPEPS", `${GPEPS_PROJ}; extrapolated: variance → 0 (joint fit of the N_v = 3 and 4 trajectories)`, TN],
  "NN-GPEPS, Nv = 3": ["NN-GPEPS", "N_v = 3, transferred from 16 x 16", TN], // arXiv:2611.26604 Table II: the 16 x 16 state on 32 x 32, not re-optimised
  "NN-GPEPS, Nv = 4": ["NN-GPEPS", "N_v = 4, transferred from 16 x 16", TN],
  "NN-GPEPS, Nv = 3 (P)": ["NN-GPEPS", `N_v = 3, transferred from 16 x 16; ${GPEPS_PROJ}`, TN],
  "NN-GPEPS, Nv = 4 (P)": ["NN-GPEPS", `N_v = 4, transferred from 16 x 16; ${GPEPS_PROJ}`, TN],
  // arXiv:2611.16430 Table I: K references, projection time τ, |G| symmetry images.
  "MR-nVAFQMC (K= 4, τ= 1.40, |G|= 128)": ["MR-nVAFQMC", "K = 4, τ = 1.40, |G| = 128", AF],
  "MR-nVAFQMC (K= 4, τ= 1.31, |G|= 8)": ["MR-nVAFQMC", "K = 4, τ = 1.31, |G| = 8", AF],
  "MR-nVAFQMC (K= 8, τ= 1.45, |G|= 8)": ["MR-nVAFQMC", "K = 8, τ = 1.45, |G| = 8", AF],
  "MR-nVAFQMC (K = 4, τ = 1.26, |G| = 8)": ["MR-nVAFQMC", "K = 4, τ = 1.26, |G| = 8", AF],
  // Sec. II D: the fixed-depth series, 16 x 16 parameters tiled onto 32 x 32 without re-optimization.
  "MR-nVAFQMC (τ = 1.15, |G| = 8, 16x16 parameters transferred)": ["MR-nVAFQMC", "τ = 1.15, |G| = 8; parameters optimized on 16 x 16, not re-optimized", AF],
  "MR-nVAFQMC (K= 4, |G|= 8, τ→∞ extrap.)": ["MR-nVAFQMC", "K = 4, |G| = 8; extrapolated: 1/τ³ → 0", AF],
  "MR-nVAFQMC, τ^-3 → 0 extrapolation (K = 4, |G| = 8)": ["MR-nVAFQMC", "K = 4, |G| = 8; extrapolated: 1/τ³ → 0", AF],
  "nVAFQMC (K= 1, |G|= 8, τ→∞ extrap.)": ["nVAFQMC", "|G| = 8; extrapolated: 1/τ³ → 0", AF],
  "nVAFQMC (K= 1, |G|= 64, τ→∞ extrap.)": ["nVAFQMC", "|G| = 64; extrapolated: 1/τ³ → 0", AF],
  // arXiv:2506.08329 Supplemental Tables 2-5 (Appendix E, Tables II-V of PRB 113, 085134): SU simple update, GO gradient optimization.
  ...Object.fromEntries([4, 6, 8].flatMap(D => [
    [`fMPS-SU, D = ${D}`, ["fMPS", "simple update", { ...TN, bond_dimension: D }]],
    [`fMPS-GO, D = ${D}`, ["fMPS", "gradient optimization", { ...TN, bond_dimension: D }]],
    [`NN-fMPS-GO, D = ${D}`, ["NN-fMPS", "gradient optimization", { ...TN, bond_dimension: D }]]])),
  ...Object.fromEntries([4, 6, 8, 10].map(D => [`NN-fPEPS-GO, D = ${D}`, ["NN-fPEPS", "gradient optimization", { ...TN, bond_dimension: D }]])),
  "DMRG, fMPS bond dimension 1000": ["DMRG", "truncated weight 1.6 × 10^-10", { bond_dimension: 1000 }],
  "NN": ["NN", "pure neural network", { family: "other NQS" }],
  "NN-SD (MLP)": ["NN-SD", "two-layer MLP", BF],
  "NN-SD (CNN)": ["NN-SD", "CNN", BF],
  "NN-SD (ViT)": ["NN-SD", "ViT", BF],
  // arXiv:2403.07795 Table I.
  "DMRG (bond dimension up to 10^3)": ["DMRG", "bond dimension up to 1000"],
  "ViT, trained from scratch": ["ViT", "trained from scratch"],
  "ViT, pretrained at J2/J1 = 0.4 and fine-tuned": ["ViT", "pretrained at J2/J1 = 0.4, fine-tuned"],
  // arXiv:2608.18065 Table 2.
  "2D cRNN (d_h=200) with Adam": ["cRNN", "2D, hidden dimension 200, Adam", { family: "RNN" }],
  "2D cRNN (d_h=200) with minSR": ["cRNN", "2D, hidden dimension 200, MinSR", { family: "RNN" }],
  "pRNN (GRU), Adam": ["pRNN", "GRU, Adam"],
  "pRNN (GRU), minSR": ["pRNN", "GRU, MinSR"],
  "free-fermion solution": ["Exact solution", "free fermions (Pfeuty 1970)"],
  // arXiv:2602.02665 Sec. IV: 'no symmetry [-0.496375(1)], translational symmetry [-0.496698(1)], and full point-group (C4v)'.
  "ViT with Spatial Attention, no symmetry": ["ViT", "spatial attention, b = 4"],
  "ViT with Spatial Attention, translational symmetry": ["ViT", "spatial attention, b = 4; projected: translations"],
  // arXiv:1601.06018 Tables III and IV (J2 = 1/8 tori).
  "DSL, 0 Lanczos steps": ["VMC", DIRAC],
  "DSL, 1 Lanczos step": ["VMC", `${DIRAC}, ${LANCZOS(1)}`],
  "DSL, 2 Lanczos steps": ["VMC", `${DIRAC}, ${LANCZOS(2)}`],
  "DSL, zero-variance extrapolation": ["VMC", `${DIRAC}; extrapolated: variance → 0 (p = 0, 1, 2)`],
  // L = 20: Table III prints no 2-LS energy; Sec. IV.A fits p = 0, 1 with A and B from the smaller clusters.
  "DSL, zero-variance extrapolation (p = 0, 1)": ["VMC", `${DIRAC}; extrapolated: variance → 0 (p = 0, 1, quadratic fit with A and B from the smaller clusters)`],
  "DMRG, truncation-error extrapolation": ["DMRG", "at most 8000 SU(2) states; extrapolated: truncation error → 0"],
  "aCNN (C4v)": ["aCNN", "symmetric: C4v"],
});
// Pass sweep-rows-2026-11-27-bosehubbard: arXiv:2404.07869 Tables 1 and 2, the neural backflow-Jastrow
// state of the Bose-Hubbard model; D is the depth of its ResNet backflow, D = 0 the bare Jastrow factor.
for (const D of [0, 2, 4, 6, 8])
  NAMES[`NBFJ, D = ${D}`] = ["NBFJ", D === 0 ? "bare two-body Jastrow (backflow depth 0)" : `ResNet backflow of depth ${D}`, BF];
// Pass sweep-rows-2026-11-28-qdot2d (track 5, two-dimensional quantum dots). arXiv:2210.00365 Table I:
// a Gaussian-binary RBM times a Slater determinant, with a Padé-Jastrow factor (PJ), H hidden nodes;
// the reference ansatz is the determinant alone with one variational Gaussian width α (Eq. 6).
for (const H of [6, 12]) {
  NAMES[`RBM, H = ${H} hidden nodes`] = ["RBM", `Gaussian-binary RBM × Slater determinant, ${H} hidden nodes`];
  NAMES[`RBM+PJ, H = ${H} hidden nodes`] = ["RBM", `Gaussian-binary RBM × Padé-Jastrow × Slater determinant, ${H} hidden nodes`];
}
Object.assign(NAMES, {
  "RBM+PJ, H = 6 hidden nodes, sorted inputs": ["RBM", "Gaussian-binary RBM × Padé-Jastrow × Slater determinant, 6 hidden nodes, sorted network inputs"],
  "Slater-Jastrow (Padé-Jastrow)": ["Slater-Jastrow", "Padé-Jastrow factor"],
  "Slater determinant (reference ansatz, variational Gaussian width α)": ["Slater determinant", "harmonic-oscillator orbitals with a variational width α, no correlation factor"],
  // arXiv:2410.01652 Table I: FermiNet with Gaussian envelopes (Eqs. 9-12).
  "FermiNet": ["FermiNet", "Gaussian envelopes", { family: "other NQS" }],
  // arXiv:2411.02257 Tables II and III.
  "NN-VMC (FermiNet-type, KFAC)": ["FermiNet", "KFAC optimisation", { family: "other NQS" }],
  "Slater determinant of harmonic-oscillator orbitals (variational frequency)": ["Slater determinant", "harmonic-oscillator orbitals, frequency optimised"],
  // arXiv:2603.02346 Tables I and II, Fig. S2: Fermi Sets, one system at a time or one network conditioned on N and λ.
  "Fermi Sets (single task)": ["Fermi Sets", "single-system optimisation", { family: "other NQS" }],
  "Fermi Sets (LEM foundation model, trained on λ ∈ {0, 1, 2, 5, 8, 10} and N ∈ {6, 8, 10})": ["Fermi Sets", "Large Electron Model: one network for all N and λ, trained on λ ∈ {0, 1, 2, 5, 8, 10}, N ∈ {6, 8, 10}", { family: "other NQS" }],
  "NN Slater-Jastrow backflow (single system)": ["NN Slater-Jastrow backflow", "", { family: "backflow / Pfaffian" }],
  "NN Slater-Jastrow (single system)": ["NN Slater-Jastrow", "", { family: "other NQS" }],
  "Hartree-Fock (single system)": ["Hartree-Fock", ""],
  // Track 5 primaries (2026-11-29): Lohne et al. Table I, Kylänpää & Räsänen Table IV.
  "CCSD with the two-body effective interaction (exact two-electron eigenvalue by construction)": ["Exact solution", "CCSD with the Lee-Suzuki effective interaction, exact for two electrons by construction"],
  "DMC (fixed node)": ["Fixed-node DMC", "", { family: "DMC" }],
  "PIMC (restricted paths, free-particle nodes), extrapolated to T = 0 and time step → 0": ["PIMC", "restricted paths, free-particle nodes; extrapolated: T → 0 (with the time step → 0 first)", { family: "other" }],
  // Pederiva, Umrigar & Lipparini (arXiv:cond-mat/9912166, Erratum PRB 68, 089901) Table II; Ghosal et al.
  // (arXiv:cond-mat/0702666) Table III by orbital type (2026-11-29).
  "LSDA": ["LSDA", "local spin-density approximation", { family: "other" }],
  "VMC (Jastrow × configuration-state functions of LDA orbitals)": ["Slater-Jastrow", "configuration-state functions of LDA orbitals, generalised Jastrow factor"],
  "FN-DMC (Jastrow × configuration-state functions of LDA orbitals)": ["Fixed-node DMC", "trial state: Slater-Jastrow, configuration-state functions of LDA orbitals", { family: "DMC" }],
  ...Object.fromEntries(["LDA", "H", "FD"].flatMap(o => {
    const name = { LDA: "LDA", H: "Hartree", FD: "Fock-Darwin" }[o];
    return [[`VMC (Slater-Jastrow, ${o} orbitals)`, ["Slater-Jastrow", `${name} orbitals`]],
      [`FN-DMC (Slater-Jastrow trial state, ${o} orbitals)`, ["Fixed-node DMC", `trial state: Slater-Jastrow, ${name} orbitals`, { family: "DMC" }]]];
  })),
  // arXiv:2601.06939 Table I: two Psiformer minima from independent random initialisations.
  "Psiformer (1,586,182 parameters), independent training 1 of 2": ["Psiformer", "1,586,182 parameters, training 1 of 2", { family: "transformer / ViT" }],
  "Psiformer (1,586,182 parameters), independent training 2 of 2": ["Psiformer", "1,586,182 parameters, training 2 of 2", { family: "transformer / ViT" }],
});

// Naming pass of 2026-12-09: every published string the validator listed as not named (371 rows,
// 182 strings), from each row's stored evidence and, where the string leaves the algorithm open, the
// source text (sources/<arxiv>.txt or .html).
const MS = { family: "mean field" }, OT = { family: "other" }, CNNF = { family: "CNN / ResNet" };
const PSB = { family: "classic VMC" }; // projected Schwinger boson states: VMC of a classic projected state
const PEPS_GO = "gradient optimization"; // arXiv:1908.09359 and 1611.09467: gradient optimisation with Monte Carlo sampling
Object.assign(NAMES, {
  // arXiv:1509.01219 (Motta, Galli, Moroni & Vitali), Table I: phaseless AFQMC from the Hartree-Fock determinant
  // (Sec. II.D, "initialized to the Hartree-Fock ground state"), and FN-DMC with an optimised backflow node.
  "phaseless AFQMC, plane-wave basis up to M=300": ["ph-AFQMC", "plane-wave basis, M up to 300; trial state: HF", AF],
  "fixed-node DMC with backflow nodal structure optimized by the Linear Method": ["Fixed-node DMC", "trial state: Slater-Jastrow-backflow, optimised by the linear method", { family: "DMC" }],
  // arXiv:1605.09421 (Qin, Shi & Zhang) Table I: constrained path, spin decomposition of the interaction.
  "AFQMC UHF trial, spin HS, constrained path": ["CP-AFQMC", "spin Hubbard-Stratonovich decomposition; trial state: UHF", AF],
  // arXiv:1307.2147 (Shi & Zhang) Tables I and II: CP with a free-electron, UHF or symmetry-preserving
  // (S^2 and K of the ground state) trial state, and release of the constraint from the latter (RC).
  "CP/FE": ["CP-AFQMC", "trial state: free electron", AF],
  "CP/UHF": ["CP-AFQMC", "trial state: UHF", AF],
  "CP/SYM": ["CP-AFQMC", "trial state: S² and K of the ground state", AF],
  "CP/SYM (footnote a: B1 symmetry also used in trial)": ["CP-AFQMC", "trial state: S² and K of the ground state, B1 irrep", AF],
  "CP/SYM (footnote a: B2 symmetry also used in trial)": ["CP-AFQMC", "trial state: S² and K of the ground state, B2 irrep", AF],
  "RC/SYM": ["CP-AFQMC", "constraint release; trial state: S² and K of the ground state", AF],
  // arXiv:2411.07194 Sec. 5.1: constrained-path AFQMC re-anchored on a tensor-train trial state.
  "cp-AFQMC-re-anchoring (rank-4 tensor-train trial wavefunction, TT-sketching)": ["CP-AFQMC", "re-anchoring; trial state: tensor train, rank 4, TT sketching", AF],
  // arXiv:2406.12207 appendix: power-law fit of the PEPS-GFMC energies in the trial-state bond dimension D.
  "large-D power-law extrapolation of GFMC energies": ["Fixed-node GFMC", "trial state: PEPS; extrapolated: χ → ∞ (power law in the trial-state bond dimension D)", AF],
  // arXiv:2507.02644 Table S2.
  "Hartree-Fock": ["Hartree-Fock", ""],
  "NQS (transformer backflow)": ["Transformer backflow", ""],
  // DMRG, QMC and series expansions.
  "DMRG (MPS)": ["DMRG", ""], // arXiv:2604.20961 Table 4 (bond dimension not stated)
  "DMRG (TeNPy), chi=4096": ["DMRG", "TeNPy", { bond_dimension: 4096 }], // arXiv:2609.33193 Appendix C Table 3
  "DMRG m = 4096": ["DMRG", "", { bond_dimension: 4096 }], // arXiv:0804.1616 Table I
  "DMRG m -> infinity extrapolation": ["DMRG", "extrapolated: χ → ∞ (large-m fit, Fig. 2a)"],
  "DMRG (extrapolated in truncation error, at most 8000 SU(2) states)": ["DMRG", "symmetric: SU(2); extrapolated: truncation error → 0 (up to 8000 states)"], // arXiv:1601.06018 Table I
  "QMC (loop SSE, beta up to 120)": ["SSE QMC", "loop updates, β up to 120"], // arXiv:1908.09359 Table IV
  "series expansion for the 36-site cluster (E(36)_0 series summed to the smallest term)": ["Series expansion", "36-site cluster series, summed to its smallest term", OT], // arXiv:0801.2735
  // Cluster and embedding methods: arXiv:2102.10043 (cluster mean field and cluster CCSD on 2 x 2 or 4 x 4 tiles),
  // arXiv:1702.04285 (block-product DMET, the variational energy λ).
  "cMF 2x2 tiles": ["cMF", "2 x 2 clusters", MS],
  "cMF 4x4 tiles": ["cMF", "4 x 4 clusters", MS],
  "cCCSD 2x2 tiles": ["cCCSD", "2 x 2 clusters, cMF reference", { family: "FCIQMC / CC" }],
  "BPDMET variational lambda energy (without spin-state optimization)": ["BPDMET", "variational energy λ, spin states not optimised", OT],
  "BPDMET variational lambda energy (with spin-state optimization)": ["BPDMET", "variational energy λ, spin states optimised", OT],
  // arXiv:2411.04120 Table 1: the product state rounded from the second-order cone relaxation.
  "SOCP rounding (Algorithm 1)": ["SOCP rounding", "product state rounded from the second-order cone relaxation (Algorithm 1)", OT],
  // Pauli-propagation double-bracket flow, arXiv:2511.21651 Tables 2 and 5 (n_rots rotations per iteration).
  ...Object.fromEntries(["1e-3", "8e-4", "6e-4", "4e-4", "2e-4", "1e-4"].flatMap(e => [
    [`vDBF eps=${e}, n_rots=50`, ["vDBF", `ε = ${e}, 50 rotations per iteration`]],
    [`vDBF eps=${e}, zero-variance extrapolation`, ["vDBF", `ε = ${e}, 50 rotations per iteration; extrapolated: variance → 0`]]])),
  // VQE: arXiv:2604.20961 (Hamiltonian variational ansatz), arXiv:2610.10454 (dual spin-sector VQE, depth p = 16).
  "VQE, HVA ansatz": ["VQE", "Hamiltonian variational ansatz"],
  "Dual Spin-Sector VQE, p=16": ["VQE", "dual spin-sector, depth 16"],

  // ------------------------------------------------ tensor networks
  ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap(D => [
    [`PEPS D=${D}, GO`, ["PEPS", PEPS_GO, { bond_dimension: D }]], // arXiv:1611.09467 Tables I and II
    [`PEPS D=${D}, simple update (SU)`, ["PEPS", "simple update", { bond_dimension: D }]]])),
  "PEPS D = 8 with spin inversion symmetry": ["PEPS", `${PEPS_GO}; symmetric: spin parity`, { bond_dimension: 8 }], // arXiv:1908.09359 Table IV
  "PEPS D = 8 without spin inversion symmetry": ["PEPS", PEPS_GO, { bond_dimension: 8 }],
  "PEPS D=4": ["PEPS", PEPS_GO, { bond_dimension: 4 }], // arXiv:2502.19576 Fig. 11(c), a VMC optimiser study
  // arXiv:2407.15333: simple update then gradient optimisation with Monte Carlo sampling; oPEPS has open virtual
  // boundaries, sPEPS sums its translates with a momentum phase.
  "oPEPS (D=6)": ["PEPS", "open virtual boundaries, gradient optimization after simple update", { bond_dimension: 6 }],
  "sPEPS (D=6)": ["PEPS", "superposed PEPS, gradient optimization after simple update; projected: momentum", { bond_dimension: 6 }],
  "sPEPS (D=8)": ["PEPS", "superposed PEPS, gradient optimization after simple update; projected: momentum", { bond_dimension: 8 }],
  // arXiv:2411.12731: periodic PEPS contracted by PTMRG and optimised by automatic differentiation, no sampling.
  "periodic PEPS (PTMRG), D=3, Z2-symmetric": ["PEPS", "PTMRG contraction, automatic differentiation; symmetric: translations, spin parity", { bond_dimension: 3 }],
  "periodic PEPS (PTMRG), D=4, Z2-symmetric": ["PEPS", "PTMRG contraction, automatic differentiation; symmetric: translations, spin parity", { bond_dimension: 4 }],
  // arXiv:2510.05647 Table 2: simple-update PEPS, loop cluster expansion summed by Wynn's epsilon algorithm.
  "PEPS simple update, loop cluster expansion with Wynn extrapolation, C_max=10, D_max=16": ["PEPS", "loop cluster expansion up to C = 10, D up to 16, simple update; extrapolated: 1/C → 0 (Wynn's epsilon algorithm)"],
  // arXiv:1109.5424 Table 8.1: MERA optimised by energy minimisation, not sampled; χ printed as approximate.
  ...Object.fromEntries([2, 4, 8, 12, 16, 20].flatMap(c => [
    [`MERA chi~=${c} (random init)`, ["MERA", `χ ≈ ${c}, random initial state`, { family: "tensor network" }]],
    [`MERA chi~=${c} (|h-VBC> init)`, ["MERA", `χ ≈ ${c}, initial state |h-VBC⟩`, { family: "tensor network" }]]])),
  // arXiv:2604.22718 Table 1: replica tensor train, observables by Markov-chain Monte Carlo.
  "RTT chi=2 (replica space + physical space, operators O_ZZ,HV and O_ZZ,DD')": ["RTT", "replica and physical space, operators O_ZZ,HV and O_ZZ,DD′", { bond_dimension: 2, family: "tensor network" }],
  "RTT chi=2 (operators O_ZZ,HV and O_X)": ["RTT", "operators O_ZZ,HV and O_X", { bond_dimension: 2, family: "tensor network" }],
  // arXiv:2201.00810: matrix product backflow state, summed over C4 rotations.
  "MPBS (matrix product backflow state), chi=7, C4-symmetrised": ["MPBS", "projected: C4", { bond_dimension: 7, family: "tensor network" }],
  "MPBS (matrix product backflow state), chi=12, C4-symmetrised": ["MPBS", "projected: C4", { bond_dimension: 12, family: "tensor network" }],
  "MPBS (matrix product backflow state), chi=5 per text / chi=7 per Fig. 3 caption, C4-symmetrised": ["MPBS", "χ = 5 in the text, 7 in the Fig. 3 caption; projected: C4", { family: "tensor network" }],
  // Correlator and plaquette product states: arXiv:1107.0936 Table III (Monte Carlo minimisation), arXiv:1203.6381 (EPS),
  // arXiv:2002.09246 Sec. IV (valence-bond basis, minimising Ω).
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((r, i) => [`CPS bond correlators rmax = ${r} (${[16, 48, 96, 160, 240, 336, 504][i]} elements)`, ["CPS", `bond correlators, r_max = ${r}`]])),
  "CPS 2x2 plaquettes (16 elements)": ["CPS", "2 x 2 plaquettes"],
  "CPS 3x3 plaquettes (512 elements)": ["CPS", "3 x 3 plaquettes"],
  "CPS 4x4 plaquettes (65,536 elements)": ["CPS", "4 x 4 plaquettes"],
  "CPS in valence-bond basis, Omega minimisation (L=6)": ["CPS", "valence-bond basis, Ω minimisation"],
  "CPS in valence-bond basis, Omega minimisation (L=8)": ["CPS", "valence-bond basis, Ω minimisation"],
  "EPS 2x2 plaquettes (N=100, l=4)": ["EPS", "2 x 2 plaquettes", { family: "classic VMC" }],
  "EPS 4x4 plaquettes (N=100, l=16)": ["EPS", "4 x 4 plaquettes", { family: "classic VMC" }],
  "EPS 2x2 plaquettes (N=256, l=4, J2=0.5)": ["EPS", "2 x 2 plaquettes", { family: "classic VMC" }],

  // ------------------------------------------------ neural networks
  // arXiv:1807.09422 Table I: CQNS, the convolutional network of the paper (M filters, kernel K).
  ...Object.fromEntries([128, 192, 256, 512].flatMap(M => [3, 5, 7, 9].map(K => [`CQNS M=${M} K=${K}`, ["CNN", `M = ${M}, K = ${K}, replica-exchange MD`]]))),
  "Shallow CNN (S. CNN)": ["CNN", "shallow"], // arXiv:2009.14370 Table I
  "PEPS+D. CNN (before enforcing rotational symmetry)": ["PEPS + CNN", "deep CNN, before C4 rotations are imposed", { family: "tensor network" }],
  "G-CNN": ["GCNN", ""], // arXiv:2104.05085 Table 1
  "GCNN (4 layers, 4 features, SR)": ["GCNN", "4 layers, 4 features, SR"], // arXiv:2112.10526 Sec. 7.2 (NetKet 3 example)
  // arXiv:2206.07370 (Fu et al.): the lattice convolutional network and the GNN of Kochkov et al. as reproduced there.
  "LCN (Lattice Convolutional Network)": ["LCN", "", CNNF],
  "LCN, special kernel": ["LCN", "special kernel", CNNF],
  "LCN, zero padding": ["LCN", "zero padding", CNNF],
  "GNN with sublattice encoding (reproduced)": ["GNN", "sublattice encoding, reproduced by Fu et al."],
  "GNN (reproduced by the authors, with sublattice encoding)": ["GNN", "sublattice encoding, reproduced by Fu et al."],
  "GNN without sublattice encoding (reproduced)": ["GNN", "no sublattice encoding, reproduced by Fu et al."],
  // arXiv:2507.20510 Table 1: residual CNN sampled by neural importance resampling with a transformer proposal network.
  ...Object.fromEntries([[16, 4], [32, 2], [32, 3]].map(([d, n]) => [`Residual-CNN NQS with NIR sampler (proposal network d_embd=${d}, ${n} transformer layers)`,
    ["ResNet", `NIR sampler, proposal network d_embd = ${d}, ${n} transformer layers`, CNNF]])),
  "RBM": ["RBM", "symmetric: spin parity (even); projected: momentum, C4v"], // arXiv:2206.14307 Table 5, the symmetrized RBM of its other rows
  // arXiv:2505.22083 Table 4: hidden size 50 (Table 1 names, s50 as printed).
  "1d-eGRU-50-s50": ["RNN", "eGRU-50-s50: GRU, Euclidean cells, 1D on the unrolled lattice"],
  "1d-hGRU-50-s50": ["RNN", "hGRU-50-s50: GRU, hyperbolic cells, 1D on the unrolled lattice"],
  "2d-eRNN-50-s50": ["2D RNN", "eRNN-50-s50: Euclidean cells"],
  // arXiv:2611.18840 Table 1 and End Matter: ViT, 8 layers, h = 12, d = 72; time-reversal symmetric, then C6v A1 projected
  // (not for L = 16); the extrapolation runs over 4, 6 and 8 layers.
  "ViT (transformer) nl=8, h=12, d=72, time-reversal symmetric, C6v A1 projected": ["ViT", "8 layers, h = 12, d = 72; symmetric: time reversal; projected: C6v, A1"],
  "ViT (transformer) nl=8, h=12, d=72, time-reversal symmetric, no point-group projection": ["ViT", "8 layers, h = 12, d = 72; symmetric: time reversal"],
  "ViT (transformer) nl=4,6,8 layers, linear zero-variance extrapolation": ["ViT", "4, 6 and 8 layers; extrapolated: variance → 0 (linear)"],
  // New instances of the qmbl-watch review of 2026-12-10 (passes/rows/sweep-rows-2026-12-11-watchinstances.json).
  "QITE, domain size D = 6": ["QITE", "domain size D = 6", { family: "VQE / circuit" }], // arXiv:2610.20791 Tables I and V
  "Sparse-QITE, domain size D = 6, λ = 0.03": ["Sparse-QITE", "domain size D = 6, λ = 0.03", { family: "VQE / circuit" }], // arXiv:2610.20791 Table V
  "Sparse-QITE, domain size D = 6, λ = 0.002": ["Sparse-QITE", "domain size D = 6, λ = 0.002", { family: "VQE / circuit" }], // arXiv:2610.20791 Table I
  "QITE, domain size D = 4": ["QITE", "domain size D = 4", { family: "VQE / circuit" }], // arXiv:2610.20791 Table I
  "Sparse-QITE, domain size D = 4, λ = 0.0015": ["Sparse-QITE", "domain size D = 4, λ = 0.0015", { family: "VQE / circuit" }], // arXiv:2610.20791 Table I
  "BCCC3 (block size 4)": ["BCCC", "BCCC3 (up to triples), blocks of 4 sites", { family: "classic VMC", parameters: 11828 }], // arXiv:2610.26646 Table I
  "BCCC3 (block size 6)": ["BCCC", "BCCC3 (up to triples), blocks of 6 sites", { family: "classic VMC", parameters: 256064 }], // arXiv:2610.26646 Table I
  "BCCC3 (block size 4), 6 lowest block eigenstates": ["BCCC", "BCCC3 (up to triples), blocks of 4 sites, block basis cut to the 6 lowest-energy block eigenstates", { family: "classic VMC" }], // arXiv:2610.26646 Table II
  "BCCC3 (block size 4), 6 density-matrix eigenstates": ["BCCC", "BCCC3 (up to triples), blocks of 4 sites, block basis cut to the 6 leading reduced-density-matrix eigenstates", { family: "classic VMC" }], // arXiv:2610.26646 Table II
  "BCCC3 (block size 4), 8 density-matrix eigenstates": ["BCCC", "BCCC3 (up to triples), blocks of 4 sites, block basis cut to the 8 leading reduced-density-matrix eigenstates", { family: "classic VMC" }], // arXiv:2610.26646 Table II
  "ViT + backflow string bond state, rotation and spin-flip projected": ["ViT", "backflow string bond state head (D = 4), 8 layers, 12 heads, F = 72, Huse-Elser phase; projected: spin parity, point group (simplified)", { family: "transformer / ViT" }], // arXiv:2612.08449 Table I, Eq. (S4)
  "DMRG, D = 3072, checkpointed environments": ["DMRG", "checkpointed environments, Davidson-4 solver", { bond_dimension: 3072, family: "tensor network" }], // arXiv:2611.19801 Sec. IV
  "DMRG, linear extrapolation in the truncation error (four largest D, up to 3072)": ["DMRG", "checkpointed environments; extrapolated: truncation error → 0 (linear, four largest D up to 3072)", { family: "tensor network" }], // arXiv:2611.19801 Fig. 5
  "exact value (method not named)": ["ED", "the source calls it the exact value and does not name the method", { family: "other" }], // arXiv:2611.32388 App. D
  "FCI": ["FCI", "", { family: "other" }], // arXiv:2611.29835 Table XI
  // arXiv:2609.23334 Fig. 5(b): one ViT (depth 8, d = 72, 12 heads, identity group only) trained by SR or MS-SR.
  "SR, ViT (depth 8, d=72, 12 heads, identity symmetry only)": ["ViT", "8 layers, d = 72, 12 heads, SR"],
  "MS-SR, ViT (depth 8, d=72, 12 heads, identity symmetry only)": ["ViT", "8 layers, d = 72, 12 heads, MS-SR"],
  // arXiv:2609.26544: multi-determinant neural-network backflow with low-rank updates.
  "Deep BF (multi-determinant neural network backflow)": ["NNBF", "deep backflow, multi-determinant", BF],
  "Deep BF (embedding dimension 64)": ["NNBF", "deep backflow, multi-determinant, embedding dimension 64", BF],
  "Deep BF with one Lanczos step": ["NNBF", `deep backflow, multi-determinant, ${LANCZOS(1)}`, BF],
  "Deep BF, zero-variance linear extrapolation over Net 1-4": ["NNBF", "Net 1 to 4; extrapolated: variance → 0 (linear)", BF],
  "Net 1 (simple backflow, independent coefficients, d=32)": ["NNBF", "Net 1: simple backflow, independent coefficients, d = 32", BF],
  "Net 2 (simple backflow, dependent coefficients, d=32)": ["NNBF", "Net 2: simple backflow, dependent coefficients, d = 32", BF],
  "Net 3 (deep backflow, dependent coefficients, d=32)": ["NNBF", "Net 3: deep backflow, dependent coefficients, d = 32", BF],
  // arXiv:2308.11823 Table 3: the tensor backflow states BW1 and BW2 after one Lanczos step (as "BW1 (p=1)").
  "BW1 (backflow tensor representation, p=1 one Lanczos step)": ["Tensor backflow", `BW1, ${LANCZOS(1)}`],
  "BW2 (backflow tensor representation, p=1 one Lanczos step)": ["Tensor backflow", `BW2, ${LANCZOS(1)}`],

  // ------------------------------------------------ projected fermionic and bosonic states (VMC)
  // arXiv:2501.00096: Gutzwiller-projected Z2 states (Table 7, 14 x 14, no Lanczos step), the Z3000 state with
  // Lanczos steps (Table 9), its zero-variance estimate, and the joint fit with the ViT energies (Table 10).
  ...Object.fromEntries(["Z2000", "Z2101", "Z2011", "Z2111", "Z3100", "Z3010", "Z3110", "Z3001", "Z3101", "Z3011", "Z3111", "Z5001", "Z5101", "Z5011", "Z5111"]
    .map(z => [`Gutzwiller-projected Z2 Ansatz ${z} VMC, no Lanczos step`, ["VMC", `Gutzwiller-projected Z2 state ${z}`]])),
  ...Object.fromEntries([0, 1, 2].map(p => [`Z3000 Gutzwiller-projected state, ${p} Lanczos step${p === 1 ? "" : "s"}`, ["VMC", `Gutzwiller-projected Z2 state Z3000, ${LANCZOS(p)}`]])),
  "Z3000 + 2 Lanczos steps, zero-variance extrapolation (VMC)": ["VMC", "Gutzwiller-projected Z2 state Z3000, 0 to 2 Lanczos steps; extrapolated: variance → 0"],
  "VMC + ViT combined zero-variance extrapolation": ["VMC", "Gutzwiller-projected Z2 state Z3000 with Lanczos steps, joint fit with the ViT energies; extrapolated: variance → 0"],
  // arXiv:1210.1585 (Clark et al.), text near Fig. 2.
  "Gutzwiller-projected BCS pairing function (general, optimised), Z2 striped spin liquid crystal": ["VMC", "Gutzwiller-projected general BCS pairing, Z2 striped spin liquid crystal"],
  "Gutzwiller-projected U(1) Dirac spin liquid (twisted boundary conditions)": ["VMC", "U(1) Dirac spin liquid, twisted boundaries"],
  // arXiv:1403.6879: Gutzwiller-projected BCS state with an antiferromagnetic Jastrow factor.
  "AF-fRVB wave function (Gutzwiller-projected BCS with Jastrow), L=16": ["VMC", "AF-fRVB: Gutzwiller-projected BCS with Jastrow"],
  // arXiv:0710.4574 Table I: the projected Dirac spin liquid (FP) state, periodic-antiperiodic boundaries.
  "projected FP (Gutzwiller-projected Dirac spin liquid), 16x16 unit cells, Delta N = 0": ["VMC", "U(1) Dirac spin liquid (FP state), periodic-antiperiodic boundaries, ΔN = 0"],
  // arXiv:0801.2138 Table I and text: Gutzwiller-projected uniform and π-hexagon states, bare or with 5% bond modulations.
  "uniform state": ["VMC", "Gutzwiller-projected uniform state"],
  "uniform state with dimer order": ["VMC", "Gutzwiller-projected uniform state, dimer order"],
  "uniform state with plaquette order": ["VMC", "Gutzwiller-projected uniform state, plaquette order"],
  "pi-hexagon state": ["VMC", "Gutzwiller-projected π-hexagon state"],
  "pi-hexagon state with dimer order": ["VMC", "Gutzwiller-projected π-hexagon state, dimer order"],
  "pi-hexagon state with plaquette order": ["VMC", "Gutzwiller-projected π-hexagon state, plaquette order"],
  "pi-hexagon state with 5% honeycomb modulation": ["VMC", "Gutzwiller-projected π-hexagon state, 5% honeycomb modulation"],
  // arXiv:2509.13746: RVB states optimised by VMC with a finite-depth BFGS step.
  "generalized RVB ansatz, unrestricted optimisation, finite-depth BFGS, L=2": ["VMC", "generalized RVB, finite-depth BFGS"],
  "NN-RVB ansatz with 2x2x2 periodicity, L=4": ["VMC", "nearest-neighbour RVB, 2 x 2 x 2 periodicity"],
  // Projected Schwinger boson states: arXiv:1110.0254 Table I (two visons inserted), arXiv:1103.4429 (A2 optimised).
  "projected Schwinger boson q=0 ansatz with two-vison insertion (Fig. 4(b) configuration), mu=-infinity": ["Schwinger boson", "q = 0 state, two visons (Fig. 4(b) configuration), μ = −∞", PSB],
  "projected Schwinger boson q=0 ansatz with two-vison insertion (Fig. 4(a) configuration), mu=-infinity": ["Schwinger boson", "q = 0 state, two visons (Fig. 4(a) configuration), μ = −∞", PSB],
  "projected Schwinger boson q=0 ansatz (A2, mu optimised), VMC": ["Schwinger boson", "q = 0 state, A2 and μ optimised", PSB],
  // arXiv:2611.01899 Table 3: Slater-Jastrow with plane-wave or lattice-Gaussian orbitals.
  "VMC, plane-wave determinant with Jastrow (PW)": ["Slater-Jastrow", "plane-wave orbitals"],
  "VMC, lattice-Gaussian orbital determinant with Jastrow (PG)": ["Slater-Jastrow", "lattice-Gaussian orbitals"],
});

export const PATTERNS = [
  // Waltersson et al. (arXiv:1004.4081) and Rontani et al. (arXiv:cond-mat/0508111), track 5 (2026-11-29).
  [/^CCSD, (harmonic-oscillator basis, R = \d+ major shells|B-spline radial basis, R = \d+) (?:\(R = 2n \+ \|m_l\|\) )?\(full CI for two electrons\)$/, m => ["FCI", `CCSD = full CI for two electrons, ${m[1]}`, { family: "other" }]],
  [/^CCSD, (harmonic-oscillator basis, R = \d+ major shells|B-spline radial basis, R = \d+)(?: \(R = 2n \+ \|m_l\|\))?$/, m => ["CCSD", m[1], { family: "FCIQMC / CC" }]],
  [/^CCSD, B-spline radial basis, extrapolated \|m_l\| → ∞ \(n ≤ 29\)$/, () => ["CCSD", "B-spline radial basis; extrapolated: 1/M → 0 (|m_l| up to 30, n ≤ 29)", { family: "FCIQMC / CC" }]],
  [/^FCI in the lowest (\d+) Fock-Darwin orbitals$/, m => ["FCI", `${m[1]} Fock-Darwin orbitals`, { family: "other" }]],
  // Track 5 primaries (2026-11-29): Lohne et al. (arXiv:1009.4833) in R oscillator shells, bare or effective
  // interaction; Yuan et al. (arXiv:1707.00229) in K shells of a Hartree-Fock basis and their K → ∞ fits.
  [/^CCSD, bare Coulomb interaction, R = (\d+) oscillator shells \(full CI for two electrons\)$/, m => ["FCI", `CCSD = full CI for two electrons, bare interaction, ${m[1]} oscillator shells`, { family: "other" }]],
  [/^CCSD, bare Coulomb interaction, R = (\d+) oscillator shells$/, m => ["CCSD", `bare interaction, ${m[1]} oscillator shells`, { family: "FCIQMC / CC" }]],
  [/^Hartree-Fock, effective interaction, R = (\d+) oscillator shells$/, m => ["Hartree-Fock", `effective two-body interaction, ${m[1]} oscillator shells`]],
  [/^(CCSD|CCSD\(T\)|Λ-CCSD\(T\)), effective interaction, R = (\d+) oscillator shells$/, m => [m[1], `effective two-body interaction, ${m[2]} oscillator shells`, { family: "FCIQMC / CC" }]],
  [/^CCSD \(Hartree-Fock basis\), K = (\d+) harmonic-oscillator shells \(full CI for two electrons\)$/, m => ["FCI", `CCSD = full CI for two electrons, Hartree-Fock basis, ${m[1]} oscillator shells`, { family: "other" }]],
  [/^Hartree-Fock, K = (\d+) harmonic-oscillator shells$/, m => ["Hartree-Fock", `${m[1]} oscillator shells`]],
  [/^(MP2|IM-SRG\(2\)|CCSD) \(Hartree-Fock basis\), K = (\d+) harmonic-oscillator shells$/, m => [m[1], `Hartree-Fock basis, ${m[2]} oscillator shells`, { family: "FCIQMC / CC" }]],
  [/^(MP2|IM-SRG\(2\)|CCSD) \(Hartree-Fock basis\), extrapolated K → ∞ \(5-point power-law fit, K = (\d+) to (\d+)\)$/, m => [m[1], `Hartree-Fock basis; extrapolated: 1/M → 0 (power-law fit in the shell number K = ${m[2]} to ${m[3]})`, { family: "FCIQMC / CC" }]],
  // arXiv:1911.05163 (Stair, Huang & Evangelista), H6 and H8 in STO-6G: quantum Krylov runs by Krylov dimension N (re-read 2026-11-26).
  [/^QK \[single determinant \(Hartree-Fock reference\), N = (\d+) Krylov basis states, dt = 0\.5 a\.u\., exact time evolution\]$/, m => ["QK", `Hartree-Fock reference, ${m[1]} Krylov states, exact time evolution`, { family: "other" }]],
  [/^MRSQK \[N = (\d+) Krylov basis states \(s = 3, dt = 0\.5 a\.u\.\), exact time evolution \(m = inf\)\]$/, m => ["MRSQK", `${m[1]} Krylov states, exact time evolution`, { family: "other" }]],
  [/^MRSQK \[N = (\d+) Krylov basis states \(s = 3, dt = 0\.5 a\.u\.\), Trotter number m = (\d+)\]$/, m => ["MRSQK", `${m[1]} Krylov states, Trotter number ${m[2]}`, { family: "other" }]],
  [/^MRSQK \[eight individual \(uncontracted\) reference determinants, Krylov space of dimension (\d+) \(s = 3, dt = 0\.5 a\.u\.\), exact time evolution\]$/, m => ["MRSQK", `8 uncontracted references, ${m[1]} Krylov states, exact time evolution`, { family: "other" }]],
  [/^sCI \[N = (\d+) determinants with the largest absolute coefficient in the FCI wave function\]$/, m => ["sCI", `${m[1]} determinants with the largest FCI coefficients`, { family: "other" }]],
  [/^ADAPT-VQE \[N = (\d+) cluster amplitudes selected from the pool of spin-adapted generalized singles and doubles\]$/, m => ["ADAPT-VQE", `${m[1]} amplitudes from spin-adapted generalized singles and doubles`, { family: "other" }]],
  [/^DMRG \(chi = (\d+)\), QMBL cost-to-reproduce run$/, m => ["DMRG", "QMBL run", { bond_dimension: +m[1] }]],
  // "Exact Diagonalization Gamma.D6.A1 -1": the lowest state in one (momentum.irrep, spin flip) sector.
  [/^Exact Diagonalization (\S+\.\S+) (-?1)$/, m => ["ED", "", { sector: `${m[1]}, spin flip ${m[2] === "1" ? "+1" : "−1"}` }]],
  [/^DMRG \((?:bond dimension|Bond dimension) = (\d+)\)$/, m => ["DMRG", "", { bond_dimension: +m[1] }]],
  [/^DMRG \((?:MaxBondDim|maxbonddim) ?=? ?(\d+)\)$/, m => ["DMRG", "", { bond_dimension: +m[1] }]],
  [/^DMRG \(bond dimension (\d+)\) using fork tensor product states with U\(1\) symmetries for charge and spin sector$/, m => ["DMRG", "fork tensor product states; symmetric: U(1) charge, U(1) spin", { bond_dimension: +m[1] }]],
  [/^DMRG \(bond dimension (\d+)\) using fork tensor product states with U\(1\) symmetry for charge sector$/, m => ["DMRG", "fork tensor product states; symmetric: U(1) charge", { bond_dimension: +m[1] }]],
  [/^DMRG \(MaxLinkDim = (\d+), MaxTruncErr~([\d.]+)E-0?(\d+)\)$/, m => ["DMRG", `truncation error ~${+m[2]}e-${m[3]}`, { bond_dimension: +m[1] }]],
];

// "FN on the state above": VarBench prints each fixed-node row directly under the VMC row
// whose state is its trial state, and emit.mjs keeps that order.
export const FIXED_NODE_ABOVE = "FN on the state above";

// New instances of the qmbl-watch review of 2026-12-15 (passes/rows/sweep-rows-2026-12-15-watchinstances.json).
Object.assign(NAMES, {
  "SSE QMC, βJ = 2L², preliminary run (32 bins of 500 sweeps)": ["SSE QMC", "βJ = 2L², preliminary run (32 bins of 500 sweeps)"], // arXiv:2610.21580 Table I
  "Gutzwiller-projected Z000000(1) parton state (π flux), exact enumeration": ["VMC", "Z000000(1) parton state (π flux), amplitudes and parton boundary conditions optimized; evaluated by exact enumeration"], // arXiv:2610.29278 Sec. X C
  "Gutzwiller-projected Z100001(1) parton state (zero flux), exact enumeration": ["VMC", "Z100001(1) parton state (zero flux; optimum at its U(1) limit SL[0, 0, π]), amplitudes and parton boundary conditions optimized; evaluated by exact enumeration"], // arXiv:2610.29278 Sec. X C
  "DMRG, D = 3072, checkpointed environments, single H200": ["DMRG", "two-site, checkpointed environments, Davidson-4 solver", { bond_dimension: 3072, family: "tensor network" }], // arXiv:2611.19801 Sec. V
  "DMRG, extrapolation in the summed truncation error (linear fit, four largest D up to 3072)": ["DMRG", "checkpointed environments; extrapolated: truncation error → 0 (linear, four largest D up to 3072)", { family: "tensor network" }], // arXiv:2611.19801 Sec. V, Fig. 5
});

export function lookup(published) {
  if (Object.hasOwn(NAMES, published)) return NAMES[published];
  const t3 = track3Lookup(published);
  if (t3) return t3;
  for (const [re, f] of PATTERNS) { const m = published.match(re); if (m) return f(m); }
  return null;
}

// ------------------------------------------------------------------ track 3 (RULES.md 13)
// A track-3 pass row (passes/track3/, written by scripts/track3/) names its method and, apart, a
// detail. The loader (add_track3_rows.mjs) writes the published string as "method" or "method
// [detail]" (track3Published); here each pass method has its name and family, and the detail is the
// row's own, its complete-basis slot written as the electron gas writes it (1/M: the basis size).
export const track3Published = (method, detail) => detail ? `${method} [${detail}]` : method;
const CBS = d => d.replace(/extrapolated: complete basis set/, "extrapolated: 1/M → 0 (complete basis)");
const CC = { family: "FCIQMC / CC" };
const TRACK3 = {
  // phaseless AFQMC where the source says so (ph-AFQMC, as in track 2), else AFQMC
  "AFQMC": d => /^phaseless/.test(d) ? ["ph-AFQMC", d.replace(/^phaseless(, |; |$)/, d.startsWith("phaseless;") ? "; " : "").replace(/^; /, ""), { family: "AFQMC / GFMC" }]
    : ["AFQMC", d, { family: "AFQMC / GFMC" }],
  "AFQMC(UHF)": () => ["ph-AFQMC", "UHF trial", { family: "AFQMC / GFMC" }],
  "Avg. ITHC (extended AFQMC, 5 seeds)": () => ["ph-AFQMC", "UHF trial, isometric tensor hypercontraction (ITHC) integrals, mean of 5 seeds", { family: "AFQMC / GFMC" }],
  "Avg. Intermediate (ITHC Cholesky into ipie, 5 seeds)": () => ["ph-AFQMC", "UHF trial, ITHC Cholesky vectors in ipie, mean of 5 seeds", { family: "AFQMC / GFMC" }],
  "Avg. Standard (ipie AFQMC, 5 seeds)": () => ["ph-AFQMC", "UHF trial, ipie, mean of 5 seeds", { family: "AFQMC / GFMC" }],
  "GPU sp DF": () => ["ph-AFQMC", "GPU, single precision, density-fitted integrals", { family: "AFQMC / GFMC" }],
  "GPU dp DF": () => ["ph-AFQMC", "GPU, double precision, density-fitted integrals", { family: "AFQMC / GFMC" }],
  "GPU sp Chol": () => ["ph-AFQMC", "GPU, single precision, Cholesky integrals", { family: "AFQMC / GFMC" }],
  "GPU dp Chol": () => ["ph-AFQMC", "GPU, double precision, Cholesky integrals", { family: "AFQMC / GFMC" }],
  "LR-DMC": d => ["LR-DMC", `trial state: ${d.replace(/^LDA trial state/, "LDA determinant").replace(/^AGP trial state/, "AGP")}`, { family: "DMC" }],
  "LRDMC with JAGP(cc-pVDZ) nodes": () => ["LR-DMC", "trial state: JAGP, cc-pVDZ trial basis", { family: "DMC" }],
  "LRDMC with CAS(4,4) nodes": () => ["LR-DMC", "trial state: CAS(4,4) multi-determinant", { family: "DMC" }], // arXiv:1905.06971, re-read 2026-11-26
  "PMC+CPS": d => ["CPS", d], // Schwarz thesis (Cambridge 2017), Table 6.3: correlator product state optimised by projector QMC
  "VMC": d => /^AGP determinant with Jastrow factor/.test(d) ? ["JAGP", d.replace(/^AGP determinant with Jastrow factor, /, ""), { family: "classic VMC" }]
    : ["Slater-Jastrow", d.replace(/ with Jastrow factor/, ""), { family: "classic VMC" }],
  "JSD(cc-pVDZ)": () => ["Slater-Jastrow", "cc-pVDZ trial basis", { family: "classic VMC" }],
  "JAGP(cc-pVDZ)": () => ["JAGP", "cc-pVDZ trial basis", { family: "classic VMC" }],
  "JAGP(cc-pVTZ)": () => ["JAGP", "cc-pVTZ trial basis", { family: "classic VMC" }],
  "CMO (NQS optimized using the SC iteration scheme)": () => ["RBM", "canonical orbitals, selected-configuration (SC) iteration", { family: "RBM" }],
  "LMO (NQS optimized using the SC iteration scheme)": () => ["RBM", "localized orbitals, selected-configuration (SC) iteration", { family: "RBM" }],
  "DeepWF": () => ["DeepWF", "real-space neural-network wave function", { family: "other NQS" }],
  // Solids (RULES.md 13, 2026-11-29): backflow VMC of arXiv:cond-mat/0304165, the message-passing backflow network of
  // arXiv:2504.07062 and Fermi Sets (arXiv:2601.02508).
  "VMC (backflow)": d => ["Slater-Jastrow-backflow", d, { family: "backflow / Pfaffian" }],
  "FN-DMC (trial state)": d => ["Fixed-node DMC", d, { family: "DMC" }],
  "NQS (message-passing backflow)": d => ["MPNN backflow", d, { family: "other NQS" }],
  "Fermi Sets": d => ["Fermi Sets", d.replace(/^Fermi Sets VMC, /, ""), { family: "other NQS" }],
  "FCI": d => ["FCI", d, { family: "other" }],
  "ED": d => ["ED", d, { family: "other" }],
  "exact ground-state energy": () => ["ED", "the source calls it the exact ground-state energy in the basis and does not name the method", { family: "other" }],
  "CAS-ED": d => ["CASCI", d.replace(/^CASCI\(4e,4o\): /, "(4e,4o): "), { family: "FCIQMC / CC" }],
  "E_FCIQMC (GUGA-FCIQMC, no initiator)": () => ["FCIQMC", "GUGA-FCIQMC, no initiator", CC],
  "HF": d => ["Hartree-Fock", d, {}],
  "RHF": d => ["Hartree-Fock", ["restricted", d].filter(Boolean).join(d.startsWith("extrapolated") ? "; " : ", "), {}],
  "UHF": d => ["Hartree-Fock", ["unrestricted", d].filter(Boolean).join(d.startsWith("extrapolated") ? "; " : ", "), {}],
  "DMRG": d => ["DMRG", d, { family: "tensor network" }],
  "LDMRG": d => ["LDMRG", d, { family: "tensor network" }],
  "SBDMRG": d => ["SBDMRG", d, { family: "tensor network" }],
  "QFlow(4e,4o)": () => ["QFlow", "(4e,4o) active space", { family: "VQE / circuit" }],
  "DUCC(6act)-QFlow(4e,4o)": () => ["DUCC-QFlow", "DUCC(6act) downfolded Hamiltonian, (4e,4o) active space", { family: "VQE / circuit" }],
  "DUCC(7act)-QFlow(4e,4o)": () => ["DUCC-QFlow", "DUCC(7act) downfolded Hamiltonian, (4e,4o) active space", { family: "VQE / circuit" }],
  "UCCSD (TenCirChem)": () => ["VQE", "UCCSD ansatz, TenCirChem", { family: "VQE / circuit" }],
  "GF2": d => ["GF2", d, { family: "other" }],
  "UGF2": d => ["GF2", d, { family: "other" }],
  "GW": d => ["GW", d, { family: "other" }],
  "DMET": d => ["DMET", d, { family: "other" }],
  "SEET": d => ["SEET", d, { family: "other" }],
  // Atoms and molecules (RULES.md 13, 2026-11-12): real-space neural-network states. The pass detail starts with the
  // algorithm ("VMC, ..."), which the name already implies; "NES-VMC" (natural excited states) is kept.
  ...Object.fromEntries([
    ["FermiNet", "FermiNet", "other NQS"], ["FermiNet*", "FermiNet", "other NQS"], ["FermiNet-FA", "FermiNet-FA", "other NQS"],
    ["FermiNet-GA", "FermiNet-GA", "other NQS"], ["FermiNet+SchNet", "FermiNet+SchNet", "other NQS"], ["PauliNet", "PauliNet", "other NQS"],
    ["Psiformer", "Psiformer", "transformer / ViT"], ["LapNet", "LapNet", "transformer / ViT"], ["LAVA", "LAVA", "other NQS"],
    ["NucleoNet", "NucleoNet", "other NQS"], ["DeepQMC (transferable)", "DeepQMC", "other NQS"], ["NNAGP", "NNAGP", "other NQS"],
    ["Excited Pfaffian", "Excited Pfaffian", "other NQS"],
  ].map(([m, name, family]) => [m, d => [name, d.replace(/^VMC(, |; |$)/, ""), { family }]])),
  // The projector's name, so splitName makes FN-DMC the method and the trial state its ansatz (2026-12-01; the
  // name "FN-DMC" had filed these rows as VMC with ansatz FN-DMC).
  "FN-DMC": d => ["Fixed-node DMC", d.replace(/^fixed-node DMC from the authors' (\S+) trial state \(([^)]*)\)/, (_, name, when) => `trial state: ${name}, the authors' trial state ${when}`)
    .replace(/^fixed-node DMC (from )?/, "trial state: "), { family: "DMC" }],
  ...Object.fromEntries(["CCSD", "CCSD(T)", "CCSDT", "CCSDTQ", "RCCSD", "RCCSD(T)", "UCCSD", "UCCSD(T)", "MkMRCCSD", "MkMRCCSD(T)", "MP2",
    "MRCI", "MRCI+Q", "MRCI-F12+Q", "PC-NEVPT2", "SC-NEVPT2"].map(m => [m, d => [m, d, CC]])),
  // qmbl-watch new instances of the 2026-12-15 review: the James-Coolidge energies of H2 and HeH+ (arXiv:2612.17078 App. A).
  "James–Coolidge": d => ["James–Coolidge", d, { family: "other" }],
};
function track3Lookup(published) {
  const m = published.match(/^(.+?) \[(.*)\]$/s);
  const [method, detail] = m && Object.hasOwn(TRACK3, m[1]) ? [m[1], m[2]] : [published, ""];
  if (!Object.hasOwn(TRACK3, method)) return null;
  const [name, d, extra] = TRACK3[method](detail);
  return [name, CBS(d), extra];
}

// ------------------------------------------------------------------ algorithm and ansatz
// A row's name is split in two (2026-10-23): `method` is the algorithm (VMC, FN-DMC, DMRG, ED,
// CCSD, ...) and `ansatz` the wave function it evaluates or projects from, by a short name
// ("ViT", "SJB", "PEPS"), or null where the method has none. Surfaces print "method (ansatz)"
// and show the detail on hover. On a projector row the trial state is the ansatz: its name
// leaves the detail, and what the detail said beside the name stays there.

// Names that are an algorithm of their own and carry no ansatz. DMRG names its algorithm, so it
// stays the method; a network on top of a tensor network (CNN-MPS, T-MPS, PEPS + CNN) is
// optimised by VMC and is a VMC ansatz.
const NO_ANSATZ = new Set(["DMRG", "ED", "SSE QMC", "QMC", "CT-QMC", "DQMC", "Exact solution", "AFQMC", "VAFQMC",
  "VQE", "CCD", "CCSD", "CCSDT", "CCSDTQ", "CCSDTQ5", "DCD", "TC-CCD", "TC-DCD", "lmCCD", "lmrCCD", "mCCD", "rmCCD",
  "rxmCCD", "MP2", "dRPA", "dRPA + SOSEX", "FCIQMC", "Transcorrelated FCIQMC", "CP-AFQMC", "ph-AFQMC",
  // The power-Lanczos projection of arXiv:cond-mat/0104067, which names its RVB start state in
  // the detail.
  "Power-Lanczos",
  // Holstein (2026-11-16): sign-free GFMC with a positive guiding function, and the Global-Local
  // variational state of the polaron, which is not sampled.
  "GFMC", "Global-Local variation",
  // Re-read 2026-11-26: quantum Krylov and selected-CI runs of arXiv:1911.05163 carry no variational ansatz.
  "QK", "MRSQK", "sCI", "ADAPT-VQE", "Hartree-Fock", "variational state",
  // Quantum imaginary-time evolution circuits of arXiv:2610.20791 (2026-12-11): no variational ansatz, not VMC.
  "QITE", "Sparse-QITE",
  // Hubbard-Holstein (2026-11-25): bootstrap embedding, an embedding method with no variational ansatz.
  "bootstrap embedding",
  // Mambrini & Mila (2026-12-02): diagonalization in the dimer-covering subspace, not sampled.
  "SRRVB",
  // arXiv:2511.21651 (2026-12-02): variational double-bracket flow by Pauli propagation, not sampled.
  "vDBF",
  // Track 3 (RULES.md 13): basis-set quantum chemistry, embedding and Green's-function methods,
  // DMRG variants and the quantum-flow algorithms carry no ansatz.
  "FCI", "CASCI", "CCSD(T)", "RCCSD", "RCCSD(T)", "UCCSD", "UCCSD(T)", "MkMRCCSD", "MkMRCCSD(T)", "MRCI", "MRCI+Q",
  "MRCI-F12+Q", "PC-NEVPT2", "SC-NEVPT2", "GF2", "GW", "DMET", "SEET", "LDMRG", "SBDMRG", "QFlow", "DUCC-QFlow",
  // Track 5 (2026-11-29): basis-set many-body methods and path-integral Monte Carlo carry no variational ansatz.
  "IM-SRG(2)", "Λ-CCSD(T)", "PIMC", "LSDA",
  // Naming pass 2026-12-09: MERA optimised by energy minimisation (arXiv:1109.5424), cluster mean field and cluster
  // CCSD (arXiv:2102.10043), block-product DMET (arXiv:1702.04285), the rounded SOCP product state (arXiv:2411.04120)
  // and a series expansion (arXiv:0801.2735): none is sampled from a variational ansatz.
  "MERA", "cMF", "cCCSD", "BPDMET", "SOCP rounding", "Series expansion", "PT2",
  // qmbl-watch new instances of the 2026-12-15 review: an explicitly correlated (James-Coolidge) wave function
  // integrated in closed form (arXiv:2612.17078), not sampled and not VMC.
  "James–Coolidge"]);
// Projector algorithms by their short names.
const PROJECTOR = { "Fixed-node DMC": "FN-DMC", "Fixed-node GFMC": "FN-GFMC", "Fixed-phase DMC": "FP-DMC", "LR-DMC": "LR-DMC" };
// Short ansatz names; a name not listed is its own short name.
const SHORT = { "Slater-Jastrow": "SJ", "Slater-Jastrow-backflow": "SJB", "Slater-backflow-Jastrow": "SJB",
  "Iterative backflow": "iterative BF", "iterative backflow": "iterative BF", "Tensor backflow": "tensor BF",
  "Transformer backflow": "transformer BF", "Hierarchical backflow": "HB", "Residual hierarchical backflow": "residual HB",
  "Self-attention NQS": "self-attention", "Neural canonical transformation": "NCT", "mVMC": "PP", "mVMC + RBM": "PP + RBM",
  "GVMC": "CNN BF + RBM" };
// A bare "VMC" row, or a "VMC, ..." trial state, is named from what its detail says it is:
// Jastrow with backflow (Becca and Tocchio's Hubbard states), RVB, the pair-product state of
// mVMC (Kaneko, Morita & Imada), else a Gutzwiller-projected fermionic state.
const fromDetail = (detail, reference) => /backflow/.test(detail) ? "Jastrow + BF" : /\bRVB\b/.test(detail) ? "RVB"
  : /Kaneko/.test(reference) ? "PP" : "Gutzwiller";
// Families follow the ansatz, so one ansatz is in one family. Ansatze not listed keep the
// family their name gave them (FAMILY above, else views.mjs).
export const ANSATZ_FAMILY = { "SJ": "classic VMC", "SJ + RBM": "RBM", "SJB + RBM": "RBM", "SJB": "backflow / Pfaffian", "HFDS": "backflow / Pfaffian",
  "HFDS-ViT": "transformer / ViT", "JBf-ViT": "transformer / ViT", "Gutzwiller": "classic VMC", "RVB": "classic VMC",
  "PP": "classic VMC", "Jastrow + BF": "backflow / Pfaffian", "PEPS": "tensor network", "fPEPS": "tensor network" };

// A PEPS-type network is the ansatz; the method is the algorithm that optimised it, read from
// each source (2026-11-05). Gradient optimisation with Monte Carlo sampling is VMC
// (arXiv:1611.09467, 2309.10955, 1908.10000). Liu et al.'s other D = 10 row is simple-update
// imaginary-time evolution. Wang, Gu, Verstraete & Wen (arXiv:1112.3331) evolve the TPS by
// cluster update and sample its energy by VMC. Lin et al.'s PEPS-GFMC trial states
// (arXiv:2406.12207) are iPEPS tensors minimised in energy by automatic differentiation. The
// isoTNS energies of arXiv:2112.08394 come from its isoTNS DMRG (DMRG²).
const TN_ANSATZ = new Set(["PEPS", "TPS", "fPEPS", "isoTNS"]);
function tnAlgorithm(name, detail) {
  if (name === "isoTNS") return ["DMRG²", detail];
  if (name === "TPS") return ["cluster update", ["energy sampled by VMC", detail].filter(Boolean).join("; ")];
  // Gradient optimisation with the energy summed exactly over all configurations, no sampling
  // (arXiv:1908.09359's 12-site kagome torus, Sec. III.B: "we can use exact summation to replace the MC sampling").
  if (/^exact summation over all configurations$/.test(detail)) return ["gradient optimization", detail];
  // A periodic PEPS contracted by PTMRG and optimised by automatic differentiation, no sampling (arXiv:2411.12731).
  if (/^PTMRG contraction, automatic differentiation/.test(detail)) return ["AD optimisation", detail];
  // Gradient optimisation first: "gradient optimization after simple update" is VMC from a
  // simple-update start.
  if (/gradient optimi[sz]ation|^finite$/.test(detail)) return ["VMC", detail];
  // The slot separator after "simple update" stays (arXiv:2510.05647: "…, simple update; extrapolated: …").
  if (/simple update(?=;|$)/.test(detail)) return ["simple update", detail.replace(/,? ?simple update(?=;|$)/, "").replace(/^; /, "")];
  // Full-update imaginary-time evolution of a finite PEPS (arXiv:1405.3259 Tables VI and VII).
  if (/full update(?=;|$)/.test(detail)) return ["full update", detail.replace(/,? ?full update(?:; |$)/, "")];
  if (/^trial state of PEPS-GFMC/.test(detail)) return ["AD optimisation", detail];
  // Schwarz's thesis (Cambridge 2017, ch. 7): stochastic gradient optimisation by the projector QMC
  // method for non-linear wavefunctions, with the PEPS contraction itself sampled.
  if (/sampled contraction$/.test(detail)) return ["projector QMC optimisation", detail];
  throw new Error(`tensor network ${name} "${detail}": no algorithm known; read the source`);
}

// [method, ansatz, detail] for a named row.
export function splitName(name, detail, { bound_type, reference = "" } = {}) {
  if (TN_ANSATZ.has(name)) { const [method, d] = tnAlgorithm(name, detail || ""); return [method, name, d]; }
  const parts = (detail || "").split("; ").filter(Boolean);
  if (name === "Hartree-Fock") return ["HF", null, detail];
  if (PROJECTOR[name] || (/AFQMC/.test(name) && bound_type === "projected")) {
    const i = parts.findIndex(p => p.startsWith("trial state: "));
    if (i < 0) {
      // A trial state named outside the slot (ph-AFQMC's "single-determinant RHF trial").
      const t = /NOMSD/.test(detail) ? "NOMSD" : /UHF trial/.test(detail) ? "UHF" : /RHF trial/.test(detail) ? "RHF" : null;
      return [PROJECTOR[name] ?? name, t, detail];
    }
    const [head, ...rest] = parts[i].slice("trial state: ".length).split(", ");
    const base = head.replace(/ \+ .*/, "");
    const ansatz = head === "VMC" ? fromDetail(rest.join(", "), "") : /stripe/.test(base) ? "stripe" : SHORT[base] ?? base;
    // What the slot said beside the name stays: "D = 4", "+ three-body", the VMC state's pieces.
    const kept = head === "VMC" ? rest : [...(head !== base || /stripe/.test(base) ? [head] : []), ...rest];
    parts.splice(i, 1, ...(kept.length ? [kept.join(", ")] : []));
    return [PROJECTOR[name] ?? name, ansatz, parts.join("; ")];
  }
  if (NO_ANSATZ.has(name)) return [name, null, detail];
  if (name === "VMC") return ["VMC", fromDetail(detail || "", reference), detail];
  // The tV Slater-Jastrow rows whose Jastrow factor is an RBM stay in family RBM (2026-10-23), with
  // or without backflow.
  if (/^Slater-(Jastrow|backflow-Jastrow)$/.test(name) && /RBM Jastrow/.test(detail || ""))
    return ["VMC", name === "Slater-Jastrow" ? "SJ + RBM" : "SJB + RBM", detail];
  return ["VMC", SHORT[name] ?? name, detail];
}

// The short name a row had before the split (2026-09-17 table, the first element of its
// entry): "Slater-Jastrow", "Fixed-node GFMC", "DeepSolid". Pass files keyed by a row's method
// before 2026-10-23 (passes/code/) match rows on it; a newer entry may use the label instead.
export function nameBeforeSplit(r) {
  const published = r.method_as_published ?? r.method;
  return lookup(published)?.[0] ?? (published === FIXED_NODE_ABOVE ? "Fixed-node GFMC" : r.method);
}
