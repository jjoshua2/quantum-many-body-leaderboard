// Generator of the pass files of the qmbl-watch weekly review of 2026-12-15: the instance groups it recommended to
// add that the open pull request of the 2026-12-10 review does not already build.
//   passes/rows/sweep-rows-2026-12-15-watchinstances.json  lattice instances (add_allresults_rows.mjs)
//   passes/track3/sweep-rows-2026-12-15-hydrogen.json      H2 (Hchain, add_track3_rows.mjs)
//   passes/track3/sweep-rows-2026-12-15-molecules.json     HeH+ (Molecule, add_track3_rows.mjs)
// Each paper's Hamiltonian, couplings, boundary and cluster (or geometry, basis and charge) were read in its own
// text (2026-12-15); the daily watch reader had proposed the same values. Every number below is copied from the
// committed source text as printed, and this script stops unless it finds the printed string on (or within three
// lines of) its cited line of sources/<arxiv>.txt (line numbers as grep -n counts them).
//
// Instances: Heisenberg edge-centered-honeycomb-2x2_20_P, -4x4_80_P, -6x6_180_P, -8x8_320_P, star-2x2_24_P;
// J1J2/triangular-XC6x24_144_PO_0.12; Hchain chain_2_O_R<R>_sto3g at eight bond lengths; Molecule/HHe-R1.4632_q1_s0_none.
// One row goes on an instance QMBL has: the James-Coolidge energy of H2 at R = 1.4 bohr (Hchain/chain_2_O_R1.4_none;
// the review named it Molecule/H2-R1.4_q0_s0_none, but an equally spaced H_N is an Hchain, RULES.md 13.1).
//
// Not created, with the reason:
// - Impurity/FeHeme-AIM_10 (arXiv:2611.36816): the paper prints the diagonal one-body parameters (Table I) and only
//   the three largest of the 25 hybridisation elements (App. A), and of the off-diagonal impurity elements only that
//   their 'magnitudes [are] of at most 0.10 eV'. The Hamiltonian is not printed in full (RULES.md 2).
//
// Held, with the reason:
// - arXiv:2612.17078, Table II caption: 'Eexact = -1.1744757142 Ha [21]', a quoted value; its primary is not read
//   here (cite the primary).
// - arXiv:2610.21580, Sec. III C: E0/(NJ) = -0.46656 of the L = 2 cluster, the same exact diagonalization as the
//   row -9.33115 (Sec. III D) to fewer digits.
// - arXiv:2612.17841, Table I: -1.1373 at R = 0.74 A, the row -1.137284 (Table IV caption) to fewer digits.
//
// usage: node scripts/instances_2026_12_15.mjs   (writes the pass files; the build applies them)
import fs from "node:fs";

const OUT = "passes/rows/sweep-rows-2026-12-15-watchinstances.json";
const OUT_H = "passes/track3/sweep-rows-2026-12-15-hydrogen.json";
const OUT_M = "passes/track3/sweep-rows-2026-12-15-molecules.json";

// Authors and titles from the arXiv API (2026-12-15); arXiv lists no journal reference for any of them.
const REF = {
  "2610.21580": "He, Zhao, Di, Zhang, Wu & Li, Flat-band ferrimagnetism in the edge-centered honeycomb antiferromagnet: From harmonic flat magnon to broad continuum, arXiv:2610.21580 (2026)",
  "2610.29278": "Raj & Iqbal, Chirality, Klein duality, and the stability of Kitaev spin liquids on the star lattice, arXiv:2610.29278 (2026)",
  "2611.19801": "Shrivastava & Basu, Exact environment checkpointing for memory-limited DMRG and TDVP, arXiv:2611.19801 (2026)",
  "2612.17078": "Olevano & Trevisanutto, Exact natural orbitals and occupations of He, H2 and HeH+ from Hylleraas-like wave functions, arXiv:2612.17078 (2026)",
  "2612.17841": "Gan, Li, Yu, Cheng, Li, Wu, Zimborás, Batista & Liu, Logical Encoding, Error Mitigation, and Optimization in Variational Eigensolvers: A Two-Qubit H2 Case Study of the NISQ-to-Early-Fault-Tolerant Transition, arXiv:2612.17841 (2026)",
};
const VERSION = a => `version read: arXiv v1 text (sources/${a}.txt), the only version; arXiv lists no journal reference (2026-12-15)`;
const VERIFIED_BY = "the qmbl-watch daily reader and the weekly review grouping (2026-12-15), then a reading of the cited passage, the Hamiltonian, boundary and cluster (or geometry, basis and charge) in the paper's text (2026-12-15)";

const CONV = {
  "2610.21580": "Sec. II, Eq. (4): H_H = J sum_<ij> S_i.S_j, J > 0, S = 1/2, 'Both sums run over the six nearest-neighbor bonds per unit cell, and J sets the energy scale. Same-sublattice exchange, anisotropy, Dzyaloshinskii-Moriya interactions, interlayer coupling, and external fields are absent' (spin operators, J = 1); Table I prints E/(NJ), the energy per site; Sec. III D prints the L = 2 total E0/J",
  "2610.29278": "Sec. II B, Eq. (4): H_H = Jt sum_<ij>t S_i.S_j + Je sum_<ij>e S_i.S_j 'with S = sigma/2', Jt on the six triangle bonds and Je on the three inter-triangle bonds per cell; 'energies of the Heisenberg model per site in the units of Eq. (4)'; the values are at 'the isotropic point' Jt = Je, with Je = 1 (Table IV caption), so the Heisenberg model on the star lattice with every nearest-neighbour coupling 1",
  "2611.19801": "Sec. III: H = J1 sum_<i,j> S_i.S_j + J2 sum_<<i,j>> S_i.S_j with spin operators, nearest and next-nearest neighbours, 'we set J1 = 1', 'on the triangular lattice J2/J1 = 0.12'; 'Cylinders are open along their length and periodic around the circumference', labelled 'by the number of sites around the circumference', XC with 'a nearest-neighbour bond direction ... along the axis'; Table III: 'Triangular XC6 cylinder (N = 144)'; energies are totals in the S.S form (the square YC8 total -63.43 of the same section gives 'a bulk energy of -0.4985 per site')",
};

// Instances, VarBench naming (RULES.md 2.1). New lattices take a cluster named for the source.
const ech = L => `rhombic torus of ${L} x ${L} five-site primitive cells of the edge-centered honeycomb lattice (the honeycomb lattice with one more site on every bond: two threefold hub sites and three twofold edge sites per cell, Eq. (1)), edge vectors ${L} a1 and ${L} a2. Defined by arXiv:2610.21580, Sec. II: 'The primitive vectors have equal length and enclose an angle of 120 degrees. A periodic L x L cluster contains N = 5L^2 sites and Nb = 6L^2 bonds'`;
const I = {
  ...Object.fromEntries([2, 4, 6, 8].map(L => [`ech${L}`, { id: `Heisenberg/edge-centered-honeycomb-${L}x${L}_${5 * L * L}_P`, model: "Heisenberg",
    lattice: `edge-centered-honeycomb-${L}x${L}`, n_sites: 5 * L * L, boundary: "P", params: {}, cluster: ech(L) }])),
  star: { id: "Heisenberg/star-2x2_24_P", model: "Heisenberg", lattice: "star-2x2", n_sites: 24, boundary: "P", params: {},
    cluster: "rhombic torus of 2 x 2 six-site unit cells of the star lattice (triangles joined by inter-triangle bonds, every site on one triangle and one inter-triangle bond), edge vectors 2 T1 and 2 T2 (T1, T2 the primitive vectors of Fig. 1(a)). Defined by arXiv:2610.29278: Fig. 1(b) 'The dashed rhombus is the 2 x 2 supercell'; Sec. VIII 'On the 24-site 2 x 2 torus'; Sec. X C 'the 24-site torus'" },
  xc6: { id: "J1J2/triangular-XC6x24_144_PO_0.12", model: "J1J2", lattice: "triangular-XC6x24", n_sites: 144, boundary: "PO", params: { J2: 0.12 },
    cluster: "triangular-lattice XC6 cylinder: 6 sites around the periodic circumference, 24 along the open length, a nearest-neighbour bond direction along the cylinder axis. arXiv:2611.19801, Sec. III: 'Cylinders are open along their length and periodic around the circumference. They are labelled by the number of sites around the circumference and by the orientation of the lattice, with a nearest-neighbour bond direction along the circumference (YC) or along the axis (XC)'; Table III: 'Triangular XC6 cylinder (N = 144)'. The length 24 = 144 / 6 follows from the two printed facts (RULES.md 8, implied facts)" },
};

const SSE_WHY = "sign-problem-free SSE QMC (Sec. II: 'a Marshall sign rotation renders all local matrix elements nonnegative, so that SSE operator strings carry positive weights') at betaJ = 2L^2, which the source chose to approach the ground state: 'for L >= 4, the energy changes only slightly between the two largest ratios' of betaJ/L^2 (Sec. III C, Fig. 3(a)); exact within its error bar (RULES.md 4). Table I is labelled a preliminary run; the main runs (L = 4 to 16, same betaJ) are shown only in Fig. 3(b) (assigned during source reading)";
const ENUM_WHY = "energy of a stated wave function, the Gutzwiller-projected parton state with optimized amplitudes, evaluated by exact enumeration of the 24-site configurations, not sampled (Sec. X C); an upper bound (assigned during source reading)";
// [instance, arxiv, line, printed, method, bound_type, where, options]; options: div = what the printed number is
// divided by to give the energy per site (the site count for a total); why = a bound_type_reason; exact = an exact
// row without an error bar (precision from its printed digits).
const R = [
  ["ech2", "2610.21580", 552, "−9.33115", "Exact diagonalization (Lanczos)", "exact", "Sec. III D, p. 7: 'The ground-state energy, E0/J = -9.33115, agrees with the result of Sec. III C' (the N = 20 cluster, 'a sparse Lanczos solver at a tolerance of 10^-12'); Sec. III C prints the same energy per site, 'E0/(NJ) = -0.46656', with <S^2_tot> = 6.000 for the S0 = 2 Lieb-Mattis multiplet", { div: 20, exact: true }],
  ["ech4", "2610.21580", 504, "−0.46431(21)", "SSE QMC, βJ = 2L², preliminary run (32 bins of 500 sweeps)", "exact", "Table I (p. 6), row L = 4, column E/(NJ): 'Preliminary SSE results at betaJ = 2L^2 (32 bins of 500 sweeps)'", { why: SSE_WHY }],
  ["ech6", "2610.21580", 505, "−0.46467(9)", "SSE QMC, βJ = 2L², preliminary run (32 bins of 500 sweeps)", "exact", "Table I (p. 6), row L = 6, column E/(NJ)", { why: SSE_WHY }],
  ["ech8", "2610.21580", 506, "−0.46467(7)", "SSE QMC, βJ = 2L², preliminary run (32 bins of 500 sweeps)", "exact", "Table I (p. 6), row L = 8, column E/(NJ)", { why: SSE_WHY }],
  ["star", "2610.29278", 1786, "−0.46701", "Exact diagonalization", "exact", "Sec. X C, p. 25: 'Z000000(1) reaches -0.46200 per site and Z100001(1) -0.46208, 1.07% and 1.06% above the exact ground-state energy of the same cluster, -0.46701'; Sec. I: 'our projected states of both partners lie about 1% above the ED energy of the 24-site torus at the isotropic point'", { exact: true }],
  ["star", "2610.29278", 1784, "−0.46200", "Gutzwiller-projected Z000000(1) parton state (π flux), exact enumeration", "variational", "Sec. X C, p. 25: 'we computed projected energies at the isotropic point on the 24-site torus, optimizing the four nearest-neighbor amplitudes and the boundary conditions of the partons and evaluating the best states by exact enumeration. Z000000(1) reaches -0.46200 per site'", { why: ENUM_WHY }],
  ["star", "2610.29278", 1785, "−0.46208", "Gutzwiller-projected Z100001(1) parton state (zero flux), exact enumeration", "variational", "Sec. X C, p. 25: 'and Z100001(1) -0.46208 ... on this cluster the optimum of Z100001(1) is its U(1) limit SL[0, 0, pi]'", { why: ENUM_WHY }],
  ["xc6", "2611.19801", 704, "−73.179646", "DMRG, D = 3072, checkpointed environments, single H200", "variational", "Sec. V, p. 10: 'For the triangular XC6 cylinder the energy converges to -73.179646 at D = 3072' (two-site DMRG, Davidson-4 solver, one H200, Fig. 5)", { div: 144 }],
  ["xc6", "2611.19801", 705, "−73.182", "DMRG, extrapolation in the summed truncation error (linear fit, four largest D up to 3072)", "extrapolated", "Sec. V, p. 10: 'with an extrapolated E0 ≈ -73.182'; Fig. 5 caption: 'a linear fit through the four largest D (dashed) and its intercept (diamond)'", { div: 144 }],
];

const clean = s => s.replace(/[−–]/g, "-").replace(/\s+/g, "");
const lines = {};
const linesOf = f => (lines[f] ??= fs.readFileSync(`sources/${f}.txt`, "utf8").split("\n"));
// The line within three of the cited one that carries the printed string, or a hard stop.
const locate = (a, at0, printed) => {
  const L = linesOf(a), want = clean(printed);
  const at = [0, -1, 1, -2, 2, -3, 3].map(d => at0 + d).find(k => clean(L[k - 1] ?? "").includes(want));
  if (at == null) throw new Error(`${a}: '${printed}' not found at line ${at0}`);
  return at;
};
// -0.4433(5) or a bare number: [value, decimals, sigma]
const parse = printed => {
  const m = clean(printed).match(/^(-?\d*\.(\d+))(?:\((\d+)\))?$/);
  if (!m) throw new Error(`cannot parse ${printed}`);
  return [+m[1], m[2].length, m[3] != null ? +m[3] * 10 ** -m[2].length : null];
};

const out = [];
for (const [key, a, at0, printed, method, bound, where, o] of R) {
  const def = I[key], at = locate(a, at0, printed), [v, dec, sigma] = parse(printed), div = o.div ?? 1;
  const row = {
    instance_id: def.id, eps: +(v / div).toPrecision(12), tol: +(0.51 * 10 ** -dec / div).toPrecision(2),
    sigma_per_site: sigma == null ? null : +(sigma / div).toPrecision(6), var_per_site: null,
    arxiv: a, peer_reviewed: false, origin: "own", bound_type: bound, ...(o.why ? { bound_type_reason: o.why } : {}), method,
    reference: REF[a], evidence: `${where}; sources/${a}.txt line ${at}; ${VERSION(a)}`,
    convention_check: CONV[a], reported_as: printed, confidence: "high", verified_by: VERIFIED_BY,
    variance_as_reported: null, defect: null,
    create: { model: def.model, lattice: def.lattice, n_sites: def.n_sites, boundary: def.boundary, params: def.params, cluster: def.cluster },
  };
  // One unit in the last printed digit (DATA.md `precision`), for exact rows that print no error bar.
  if (o.exact) row.precision_per_site = +(10 ** -dec / div).toPrecision(6);
  out.push(row);
}

// Track 3 (RULES.md 13). H2 is an Hchain (an equally spaced H_N, N = 2); bond lengths in bohr from the printed
// angstrom, never rounded first (1 A = 1/0.52917721092 bohr); the id carries R to five decimals without trailing zeros.
const BOHR = 1 / 0.52917721092;
const rLabel = r => String(+r.toFixed(5));
const STO3G_CONV = "Sec. II A: 'We study molecular hydrogen (H2) in the minimal STO-3G basis. Here, the two spatial orbitals sigma_g and sigma_u form the (2e, 2o) active space, which coincides with the full configuration space of the basis'; Eq. (1) is the two-qubit odd-parity block, and 'at every geometry in Table I, its ground-state energy Eexact reproduces both full-space FCI and CASCI to machine precision (both |CASCI - model| and |FCI - model| lie below 10^-6 mHa). All molecular integrals are generated with PySCF'; the singlet ground state (N_up = N_dn = 1). Table I caption: coefficients and Eexact in Hartree, bond lengths R in angstrom. The energies are totals with the nuclear repulsion: they rise at short R (-1.0552 at 0.50 A against -1.1373 at 0.74 A), which the electronic energy alone never does, and approach the separated atoms from below at 2.5 A (-0.9361); Eexact - Ec is the RHF total -1.1168 at 0.74 A";
const STO3G = [[0.50, 206, "−1.0552", "Table I, row R = 0.50 A, column Eexact"], [0.60, 208, "−1.1163", "Table I, row R = 0.60 A, column Eexact"],
  [0.74, 621, "−1.137284", "Table IV caption (p. 9): 'Energy estimates at R = 0.74 A ... relative to Eexact = -1.137284 Ha'; Table I prints the same value to four decimals, -1.1373 (row R = 0.74 A, column Eexact)"],
  [0.90, 210, "−1.1206", "Table I, row R = 0.90 A, column Eexact"], [1.20, 211, "−1.0567", "Table I, row R = 1.20 A, column Eexact"],
  [1.50, 213, "−0.9981", "Table I, row R = 1.50 A, column Eexact"], [2.00, 214, "−0.9486", "Table I, row R = 2.00 A, column Eexact"],
  [2.50, 215, "−0.9361", "Table I, row R = 2.50 A, column Eexact"]];
const hyd = [];
for (const [ang, at0, printed, where] of STO3G) {
  const a = "2612.17841", at = locate(a, at0, printed), [v, dec] = parse(printed), R = ang * BOHR;
  hyd.push({
    instance_id: `Hchain/chain_2_O_R${rLabel(R)}_sto3g`, arxiv: a, peer_reviewed: false, origin: "own", bound_type: "exact",
    method: "FCI", method_detail: "exact diagonalisation of the two-qubit (2e, 2o) Hamiltonian, equal to full-space FCI",
    reference: REF[a], evidence: `${where}; sources/${a}.txt line ${at}; ${VERSION(a)}`,
    convention_check: `${STO3G_CONV}; R = ${ang.toFixed(2)} A = ${R.toPrecision(8)} bohr`, reported_as: printed, confidence: "high",
    verified_by: VERIFIED_BY, text_read: "the arXiv PDF's layout text, sources/2612.17841.txt", variance_as_reported: null, defect: null,
    sampled: false, eps: +(v / 2).toPrecision(12), tol: +(0.51 * 10 ** -dec / 2).toPrecision(2), sigma_per_site: null, var_per_site: null,
    precision_per_site: +(10 ** -dec / 2).toPrecision(6),
    create: { model: "Hchain", lattice: "chain", n_sites: 2, boundary: "O", params: { N_up: 1, N_dn: 1, R, basis: "STO-3G" } },
  });
}
const JC = "2612.17078";
const JC_CONV = "App. A 1: 'the (singlet) ground state total energy and wave function of the helium atom, the H2 hydrogen molecule and the HeH+ dimer', Hylleraas-like (James-Coolidge) wave functions in elliptic confocal coordinates with the interelectronic distance, no basis set; energies in Ha; non-relativistic, fixed nuclei ('Starting from Hylleraas-like exact solutions for the non-relativistic ground state wave function', p. 1); 'exact up to' an error stated against the literature value of each system";
{
  const at = locate(JC, 328, "−1.17447552");
  hyd.push({
    instance_id: "Hchain/chain_2_O_R1.4_none", arxiv: JC, peer_reviewed: false, origin: "own", bound_type: "variational",
    method: "James–Coolidge", method_detail: "138 terms, ω = 6",
    reference: REF[JC], evidence: `App. A 1 b (p. 5): 'For H2 we used a JC wave function at omega = 6 with 138 terms, providing at R = 1.4 bohr proton distance a ground state energy of E0 = -1.17447552 Ha, exact up to 2.0 x 10^-7 Ha [21]'; p. 1 prints the same value with digit groups; sources/${JC}.txt line ${at}; ${VERSION(JC)}`,
    convention_check: `${JC_CONV}; H2 at R = 1.4 bohr, singlet (N_up = N_dn = 1), the instance's protons and spacing`, reported_as: "−1.17447552", confidence: "high",
    verified_by: VERIFIED_BY, text_read: "the arXiv PDF's layout text, sources/2612.17078.txt", variance_as_reported: null, defect: null,
    sampled: false, eps: +(-1.17447552 / 2).toPrecision(12), tol: +(0.51e-8 / 2).toPrecision(2), sigma_per_site: null, var_per_site: null,
  });
}
const mol = [];
{
  const at = locate(JC, 335, "−2.97870810");
  mol.push({
    instance_id: "Molecule/HHe-R1.4632_q1_s0_none", arxiv: JC, peer_reviewed: false, origin: "own", bound_type: "variational",
    method: "James–Coolidge", method_detail: "671 terms, ω = 8",
    reference: REF[JC], evidence: `App. A 1 b (p. 5): 'For HeH+ we used a JC wave function at omega = 8 with 671 terms, providing at nuclei distance R = 1.4632 bohr E0 = -2.97870810 Ha, exact up to 2.1 x 10^-7 Ha [25]'; p. 2 prints the same value with digit groups; sources/${JC}.txt line ${at}; ${VERSION(JC)}`,
    convention_check: `${JC_CONV}; HeH+ (charge +1, two electrons, singlet: N_up = N_dn = 1) at R = 1.4632 bohr, total energy in Ha`, reported_as: "−2.97870810", confidence: "high",
    verified_by: VERIFIED_BY, text_read: "the arXiv PDF's layout text, sources/2612.17078.txt", variance_as_reported: null, defect: null,
    sampled: false, energy: -2.9787081, sigma: null, tol: 5.1e-9,
    create: { model: "Molecule", n_electrons: 2, params: { formula: "HHe", name: "helium hydride cation", charge: 1, N_up: 1, N_dn: 1, basis: "none",
      geometry: [{ el: "He", r: [0, 0, 0] }, { el: "H", r: [0, 0, 1.4632] }],
      geometry_source: "arXiv:2612.17078 App. A 1 b: 'at nuclei distance R = 1.4632 bohr' (Fig. 3: He at z = -R/2, H at z = +R/2)" } },
  });
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
fs.writeFileSync(OUT_H, JSON.stringify(hyd, null, 1) + "\n");
fs.writeFileSync(OUT_M, JSON.stringify(mol, null, 1) + "\n");
console.log(`${out.length} rows on ${new Set(out.map(r => r.instance_id)).size} instances -> ${OUT}`);
console.log(`${hyd.length} rows on ${new Set(hyd.map(r => r.instance_id)).size} instances -> ${OUT_H}`);
console.log(`${mol.length} rows on ${new Set(mol.map(r => r.instance_id)).size} instances -> ${OUT_M}`);
