// Instances with a known exact energy and their exact rows, read from the papers' tables (PDF
// layout mode or arXiv HTML) by column position or table cell; each literal below was checked
// value by value against that parse. Energies are stored in the instance's convention
// (DATA.md): Hubbard as totals, Heisenberg as Pauli totals, 4N x the S.S energy per site.
import fs from "node:fs";

const CHECKED = "2026-09-15";

// "-18.024(6)" -> [-18.024, 0.006]: one standard deviation on the last printed digit
const parse = s => {
  const m = s.match(/^(-?\d+\.\d+)\((\d+)\)$/);
  if (!m) throw new Error(`cannot parse ${s}`);
  const dec = m[1].split(".")[1].length;
  return [+m[1], +(m[2] * 10 ** -dec).toPrecision(2)];   // 9 * 1e-3 is 0.009000000000000001
};

let added = 0, created = 0;
function put(id, create, row) {
  const p = `data/${id}.json`;
  const exists = fs.existsSync(p);
  // dof and einf live on rows, not on the instance header (DATA.md)
  const { dof: cDof, einf: cEinf, ...header } = create;
  const inst = exists ? JSON.parse(fs.readFileSync(p, "utf8")) : { ...header, instance_id: id, rows: [] };
  if (!exists) created++;
  // dof and einf as the rest of the instance carries them, or the definition (DATA.md)
  // when there is no other row to copy from
  const dof = inst.rows[0]?.dof ?? cDof;
  const einf = inst.rows[0]?.einf ?? cEinf;
  inst.rows.push({
    energy: row.energy, sigma: row.sigma, energy_variance: null, dof, einf, v_score: null,
    method: row.method, bound_type: "exact", bound_type_reason: row.why,
    reference: row.src.ref, peer_reviewed: row.src.pr,
    source: row.source ?? "exact-2026-09-15", provenance: "primary",
    verified: { checked_on: row.checked ?? CHECKED, method: row.read, reported_as: row.reported, note: row.note, secondary_of: null, ...(row.verifiedExtra ?? {}) },
    // a value this script published before and has since corrected stays on the row (RULES.md 11)
    ...(row.corrections ? { corrections: row.corrections } : {}),
    // fields a batch sets beyond the common ones (an unpublished exact solution, RULES.md 8.3)
    ...(row.fields ?? {}),
  });
  added++;
  fs.mkdirSync(`data/${id.split("/")[0]}`, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(inst, null, 2) + "\n");
}

// ---------------------------------------------------------------------------------------
// Batch A: the half-filled square-lattice Hubbard model from Qin, Shi & Zhang, "Benchmark
// study of the two-dimensional Hubbard model with auxiliary-field quantum Monte Carlo
// method", Phys. Rev. B 94, 085103 (2016), arXiv:1605.09421, Table IV. At half filling on
// a bipartite lattice AFQMC has no sign problem and the paper states the results are
// numerically exact; the Trotter step (tau = 0.01) was verified to keep that error below
// the statistical one. 7 sizes x 4 values of U x 2 boundary conditions = 56 energies.
// Read from the PDF in layout mode, E rows only (the P and K rows are not carried).
//
// Boundary codes follow VarBench lattice.md: P = periodic in both directions, PA =
// periodic in x and antiperiodic in y. The paper's "PBC-APBC" is the latter; on an L x L
// lattice the two orientations are equivalent. Energies are totals, stored as-is.
const QIN = { ref: "Qin, Shi & Zhang, Benchmark study of the two-dimensional Hubbard model with auxiliary-field quantum Monte Carlo method, Phys. Rev. B 94, 085103 (2016), arXiv:1605.09421", pr: true };

// [L, U, boundary, as printed]. Same order as the table: within a size, U = 2, 4, 6, 8,
// each as PBC then PBC-APBC.
const TABLE_IV = [
  [4, 2, "P", "-18.024(6)"], [4, 2, "PA", "-20.114(2)"], [4, 4, "P", "-13.616(6)"], [4, 4, "PA", "-14.594(3)"],
  [4, 6, "P", "-10.541(4)"], [4, 6, "PA", "-10.902(7)"], [4, 8, "P", "-8.476(9)"], [4, 8, "PA", "-8.646(8)"],
  [6, 2, "P", "-41.457(5)"], [6, 2, "PA", "-43.499(2)"], [6, 4, "P", "-30.865(9)"], [6, 4, "PA", "-31.43(2)"],
  [6, 6, "P", "-23.74(1)"], [6, 6, "PA", "-23.84(1)"], [6, 8, "P", "-19.00(2)"], [6, 8, "PA", "-19.01(1)"],
  [8, 2, "P", "-74.470(5)"], [8, 2, "PA", "-76.308(3)"], [8, 4, "P", "-55.05(1)"], [8, 4, "PA", "-55.31(1)"],
  [8, 6, "P", "-42.16(2)"], [8, 6, "PA", "-42.17(2)"], [8, 8, "P", "-33.68(3)"], [8, 8, "PA", "-33.66(2)"],
  [10, 2, "P", "-116.908(4)"], [10, 2, "PA", "-118.505(4)"], [10, 4, "P", "-86.12(4)"], [10, 4, "PA", "-86.20(2)"],
  [10, 6, "P", "-65.80(2)"], [10, 6, "PA", "-65.76(2)"], [10, 8, "P", "-52.54(3)"], [10, 8, "PA", "-52.49(2)"],
  [12, 2, "P", "-168.749(7)"], [12, 2, "PA", "-170.112(3)"], [12, 4, "P", "-123.95(2)"], [12, 4, "PA", "-123.99(3)"],
  [12, 6, "P", "-94.66(2)"], [12, 6, "PA", "-94.67(2)"], [12, 8, "P", "-75.54(2)"], [12, 8, "PA", "-75.58(3)"],
  [14, 2, "P", "-229.981(6)"], [14, 2, "PA", "-231.134(4)"], [14, 4, "P", "-168.67(2)"], [14, 4, "PA", "-168.69(3)"],
  [14, 6, "P", "-128.76(2)"], [14, 6, "PA", "-128.78(3)"], [14, 8, "P", "-102.85(3)"], [14, 8, "PA", "-102.83(4)"],
  [16, 2, "P", "-300.596(6)"], [16, 2, "PA", "-301.562(5)"], [16, 4, "P", "-220.29(4)"], [16, 4, "PA", "-220.30(4)"],
  [16, 6, "P", "-168.19(3)"], [16, 6, "PA", "-168.21(5)"], [16, 8, "P", "-134.23(3)"], [16, 8, "PA", "-134.25(3)"],
];

for (const [L, U, bc, printed] of TABLE_IV) {
  const N = L * L, Nf = N / 2;
  const [energy, sigma] = parse(printed);
  put(`Hubbard/square_${N}_${bc}_${Nf}_${U}`,
    { model: "Hubbard", lattice: "square", n_sites: N, boundary: bc, params: { Nf, U }, dof: 2 * Nf, einf: (U * Nf * Nf) / N },
    { energy, sigma, src: QIN,
      method: "AFQMC, sign-problem-free at half filling (tau = 0.01, Trotter error below the statistical error)",
      why: "sign-problem-free AFQMC at half filling on a bipartite lattice; the paper states the results are numerically exact (RULES.md 4)",
      read: "arXiv PDF extracted locally with pypdf in layout mode, E rows of Table IV parsed by column position; no LLM transcription",
      reported: `E = ${printed} (total), ${L} x ${L}, U = ${U}, ${bc === "P" ? "PBC" : "PBC-APBC"}`,
      note: `Table IV, "Total ground state energy (E) ... in the Hubbard model at half-filling, for U = 2, 4, 6, 8 ... for both PBC and PBC-APBC. Statistical errors are on the last digit." Row ${L} x ${L}, column U = ${U} ${bc === "P" ? "PBC" : "PBC-APBC"}. Half filling: N_up = N_dn = ${Nf}. Cross-checks: the 8 x 8 PBC values at U = 4 and 8 agree with VarBench's own AFQMC exact rows to 1.3 sigma, and the 8 x 8, 10 x 10 and 12 x 12 PBC U = 8 values with the AFQMC references quoted by arXiv:2507.02644 (Table S1) to the printed digits.` });
}
console.log(`batch A: ${added} exact rows (${created} new instances)`);

// ---------------------------------------------------------------------------------------
// Batch B: the square-lattice spin-1/2 Heisenberg antiferromagnet from Sandvik, "High-
// precision ground state parameters of the two-dimensional spin-1/2 Heisenberg model on
// the square lattice", arXiv:2601.20189 (2026), Tables 1-3. Stochastic series expansion
// QMC on a bipartite lattice, sign-free, T -> 0 converged (periodic Table 1 at beta/L = 32 and
// 64; the open and cylindrical Tables 2 and 3 at beta/L = 32 only, Sec. IV), relative
// statistical errors below 1e-7. Read from the arXiv HTML, one value per table cell.
//
// Units: Table 1 gives e0 = E/N per spin in the S.S convention. Tables 2 and 3 give the
// energy per interaction BOND, N_b = 2(L^2 - L) for open L x L and 4 L^2 - L for the
// L x 2L cylinder (Table 3's caption prints 2 L^2 - L, a misprint: see the cylinder loop),
// printed without its sign; E/N = -(E0/N_b) N_b / N. Checked: the L = 6
// PBC and OBC values reproduce the exact-diagonalization rows on square_36_P and
// square_36_O to 1.6e-8 and 3.3e-7, and L = 10 and 16 OBC reproduce the two rows QMBL
// already quoted from this paper via arXiv:2605.13807 to the printed digits. Those two
// instances (square_100_O, square_256_O) are skipped here rather than carrying the same
// number twice.
const SANDVIK = { ref: "Sandvik, High-precision ground state parameters of the two-dimensional spin-1/2 Heisenberg model on the square lattice, J. Stat. Mech. (2026) 043101, arXiv:2601.20189", pr: true };
const SSE = "SSE QMC (stochastic series expansion), T -> 0 converged at beta/L = 32 and 64";
// The string is these rows' identity (their published method, matched by every overlay), so the
// open L x L and L x 2L rows carry what Sec. IV says they were run at: "Here some results for
// open L x L systems and cylindrical L x 2L systems at beta/L = 32 will be presented" (qmbl-verify
// 2026-09-29, VP2; until 2026-09-30 they carried Table 1's "32 and 64").
const SSE_OPEN = "SSE QMC (stochastic series expansion), T -> 0 converged at beta/L = 32";
const SSE_WHY = "sign-problem-free SSE QMC on a bipartite lattice, T -> 0 converged; numerically exact (RULES.md 4)";
const SSE_READ = "arXiv HTML parsed locally, one value per table cell; no LLM transcription";

const SANDVIK_TABLES = {
  // Table 1: L x L, periodic. e0 = E/N per spin.
  pbc: [
    [6, "-0.67887215(2)"], [8, "-0.67349005(2)"], [10, "-0.67155266(2)"], [12, "-0.67068192(2)"],
    [14, "-0.67023225(2)"], [16, "-0.66997660(2)"], [18, "-0.66982043(2)"], [20, "-0.66971967(2)"],
    [22, "-0.66965176(2)"], [24, "-0.66960434(2)"], [26, "-0.66957017(3)"], [28, "-0.66954496(3)"],
    [30, "-0.66952595(3)"], [32, "-0.66951133(3)"], [36, "-0.66949091(3)"], [40, "-0.66947776(3)"],
    [44, "-0.66946889(3)"], [48, "-0.66946274(3)"], [52, "-0.66945833(3)"], [56, "-0.66945502(3)"],
    [60, "-0.66945260(3)"], [64, "-0.66945072(3)"], [72, "-0.66944815(3)"], [80, "-0.66944645(3)"],
    [88, "-0.66944530(3)"], [96, "-0.66944454(3)"],
  ],
  // Table 2: L x L, open. E0/N_b with N_b = 2(L^2 - L), magnitude.
  obc: [
    [6, "0.3621133(1)"], [8, "0.3537355(1)"], [10, "0.3492534(1)"], [12, "0.3464731(1)"],
    [14, "0.3445836(1)"], [16, "0.3432169(1)"], [18, "0.3421827(2)"], [20, "0.3413732(2)"],
    [22, "0.3407218(2)"], [24, "0.3401870(2)"], [26, "0.3397397(2)"], [28, "0.3393603(2)"],
    [32, "0.3387504(2)"], [48, "0.3373629(2)"], [64, "0.3366865(2)"], [96, "0.33602096(8)"],
    [128, "0.33569204(9)"],
  ],
  // Table 3: L x 2L, periodic along L, open along 2L. E0/N_b per interaction bond, magnitude;
  // the caption's N_b = 2 L^2 - L is a misprint for 4 L^2 - L (see the cylinder loop).
  cyl: [
    [4, "0.3532363(2)"], [6, "0.3427879(2)"], [8, "0.3397983(2)"], [10, "0.3384370(2)"],
    [12, "0.3376621(2)"], [14, "0.3371612(2)"], [16, "0.3368096(2)"], [18, "0.3365491(2)"],
    [20, "0.3363476(2)"], [24, "0.3360555(3)"], [32, "0.3357061(3)"], [48, "0.3353698(3)"],
    [64, "0.3352053(2)"],
  ],
};

const before = [added, created];
for (const [L, printed] of SANDVIK_TABLES.pbc) {
  const N = L * L, [e, s] = parse(printed);
  put(`Heisenberg/square_${N}_P`,
    { model: "Heisenberg", lattice: "square", n_sites: N, boundary: "P", params: {}, dof: N, einf: 0 },
    { energy: +(4 * N * e).toPrecision(12), sigma: +(4 * N * s).toPrecision(3), src: SANDVIK, method: SSE, why: SSE_WHY, read: SSE_READ,
      reported: `e0 = ${printed} per spin (S.S), L = ${L}, periodic`,
      note: `Table 1, "Results for different system sizes computed at inverse temperature beta/L = 64 for L > 30 and averaged over beta/L = 32 and beta/L = 64 simulations for L <= 30", column e0, row L = ${L}. Pauli total = 4 N e0. The L = 6 value agrees with the exact-diagonalization row on square_36_P to 1.6e-8.` });
}
for (const [L, printed] of SANDVIK_TABLES.obc) {
  const N = L * L, Nb = 2 * (N - L), [v, s] = parse(printed);
  if (N === 100 || N === 256) continue;   // already carried, quoted from this paper via arXiv:2605.13807
  put(`Heisenberg/square_${N}_O`,
    { model: "Heisenberg", lattice: "square", n_sites: N, boundary: "O", params: {}, dof: N, einf: 0 },
    { energy: +(-4 * Nb * v).toPrecision(12), sigma: +(4 * Nb * s).toPrecision(3), src: SANDVIK, method: SSE_OPEN, why: SSE_WHY, read: SSE_READ,
      reported: `E0/N_b = ${printed} (magnitude, per bond, N_b = ${Nb}), L = ${L}, open`,
      note: `Table 2, "SSE data for L x L systems with open boundary conditions. The ground state energy is normalized by the number of interaction bonds N_b = 2(L^2 - L)", row L = ${L}. Printed as a magnitude; E/N = -(E0/N_b) N_b / N = ${(-v * Nb / N).toFixed(8)} in S.S units, Pauli total = 4 N E/N. The L = 6 value agrees with the exact-diagonalization row on square_36_O to 3.3e-7 (2 sigma), and L = 10 and 16 reproduce the rows QMBL already quotes from this paper via arXiv:2605.13807.` });
}
// The caption's N_b = 2 L^2 - L counts only the bonds along the open direction (2L - 1 per
// row, L rows). The cylinder also has 2 L^2 around the periodic one (L per ring, 2L rings), so
// N_b = 4 L^2 - L. The printed E0/N_b are per true bond: Sec. IV fits Tables 1-3 (Fig. 8) to
// one infinite-size E0/N_b, e0/2 = 0.33472 for periodic L x L, which only the true count
// reproduces; with the caption's count E/N would be about -0.32, above the Neel product state.
// Until 2026-09-29 these rows were built with the caption's count and published at about half
// their energy (qmbl-verify 2026-09-16, P4); the old values stay on the rows in `corrections`.
for (const [L, printed] of SANDVIK_TABLES.cyl) {
  const N = 2 * L * L, Nb = 4 * L * L - L, NbCaption = 2 * L * L - L, [v, s] = parse(printed);
  const energy = +(-4 * Nb * v).toPrecision(12), sigma = +(4 * Nb * s).toPrecision(3);
  const fix = (field, from, to, conversion) => ({
    field, to, reported_as: `E0/N_b = ${printed}`, location: `Table 3, row L = ${L}`,
    version_read: "arXiv:2601.20189v2, HTML (caption alttext, Sec. IV) and PDF; J. Stat. Mech. (2026) 043101",
    conversion, checked_on: "2026-09-29",
    reason: `Built with the bond count Table 3's caption prints, N_b = 2L^2 - L = ${NbCaption}, which counts only the bonds along the open direction; the ${L} x ${2 * L} cylinder has 4L^2 - L = ${Nb}. The published value was about half the energy (E/N ${(-v * NbCaption / N).toFixed(5)} in S.S units, above the Neel product state); the printed E0/N_b is per true bond, since Fig. 8 fits all three boundary conditions to one infinite-size E0/N_b.`,
    source_entry: "qmbl-verify 2026-09-16 P4-ours-exact-0915; second reading of the caption, Sec. IV and Fig. 8 on 2026-09-29; fixed on approval, 2026-09-29",
    from,
  });
  put(`Heisenberg/rectangular-${L}x${2 * L}_${N}_PO`,
    { model: "Heisenberg", lattice: `rectangular-${L}x${2 * L}`, n_sites: N, boundary: "PO", params: {}, dof: N, einf: 0 },
    { energy, sigma, src: SANDVIK, method: SSE_OPEN, why: SSE_WHY, read: SSE_READ,
      reported: `E0/N_b = ${printed} (magnitude, per bond, N_b = 4L^2 - L = ${Nb}; the caption prints 2L^2 - L), L x 2L = ${L} x ${2 * L}, cylinder`,
      note: `Table 3, "SSE data for L x 2L lattices with cylindrical boundary conditions (periodic in the shorter direction and open in the longer direction). The ground state energy is normalized by the number of interaction bonds N_b = 2 L^2 - L", row L = ${L}. The caption's N_b is a misprint: the cylinder has 4L^2 - L = ${Nb} bonds, and only that count sends E0/N_b to the infinite-size value the Fig. 8 fits share with Tables 1 and 2. Boundary PO (VarBench lattice.md): periodic along the ${L}-site direction, open along the ${2 * L}-site one. Printed as a magnitude; E/N = -(E0/N_b) N_b / N = ${(-v * Nb / N).toFixed(8)} in S.S units, Pauli total = 4 N E/N.`,
      corrections: [
        fix("energy", +(-4 * NbCaption * v).toPrecision(12), energy, `-4 x ${Nb} x ${v} = ${energy} (Pauli total)`),
        fix("sigma", +(4 * NbCaption * s).toPrecision(3), sigma, `4 x ${Nb} x ${s} = ${sigma}`),
      ] });
}
console.log(`batch B: ${added - before[0]} exact rows (${created - before[1]} new instances)`);

// ---------------------------------------------------------------------------------------
// Batch B2: exact diagonalizations QMBL ran itself, where the table's exact row was not the
// ground state (RULES.md 11: that row is removed in removals.mjs and this one stands).
//
// Heisenberg/pyrochlore-2x2x2_32_P: VarBench's -66.1514 is -0.5168078 per site; the ground state
// of the same 32-site cluster is -66.15792523719963. Two diagonalizations on an AMD EPYC 9654 server, 2026-09-16
// (checks/pyrochlore-32-ed/): Lanczos over the whole S^z = 0 space (601,080,390 states, no
// symmetry) and over the fully symmetric sector of the cluster's 384-element space group times
// spin inversion (789,438 states); they agree to 1.2e-11. Geometry from VarBench's own
// generator (StdFace Pyrochlore.c, 96 bonds, every site 6-fold); the S^z = 1 level gives the
// triplet gap 0.68720 that arXiv:2010.03563 (Table I) and arXiv:2101.08787 (Table II) print for
// this cluster, next to E/N = -0.5168 (the ground state truncated to four decimals).
put("Heisenberg/pyrochlore-2x2x2_32_P",
  { model: "Heisenberg", lattice: "pyrochlore-2x2x2", n_sites: 32, boundary: "P", params: {}, dof: 32, einf: 0 },
  { energy: -66.15792523719963, sigma: null,
    src: { ref: "QMBL, checks/pyrochlore-32-ed/ (exact diagonalization of VarBench's 32-site cluster, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full S^z = 0 space, computed by QMBL; deterministic",
    read: "ed_full.py (numba matrix-free Lanczos, S^z = 0, no spatial symmetry, 601,080,390 states, residual 6.9e-10) and ed_perm.py (fully symmetric sector of the 384-element space group x spin inversion, 789,438 states, residual 6.3e-10), an AMD EPYC 9654 server, 2026-09-16",
    reported: "-66.15792523719963 (ed_full.py) | -66.15792523721132 (ed_perm.py)",
    note: "Pauli total; E/N = -0.51685879 in S.S units. The ground state is the unique fully symmetric singlet; the lowest S^z = 1 level -63.40912320391 gives the triplet gap (E1 - E0)/4 = 0.68720, the 0.6872 printed for this cluster in arXiv:2010.03563 Table I and arXiv:2101.08787 Table II, whose E/N = -0.5168 is this energy truncated. Replaces VarBench's exact row -66.1514 (-0.5168078 per site), 6.5e-3 above it (RULES.md 11, removals.mjs).",
    source: "qmbl-verify-2026-09-16", checked: "2026-09-16", fields: { computed_by: "qmbl" } });
//
// Hubbard/square_16_P_8_4 and square_16_P_8_8, 4x4 torus at half filling (N_up = N_dn = 8), U = 4
// and 8: the table carried Anderson et al.'s ED (Comput. Theor. Chem. 1003, 22 (2013)) as a later
// paper's per-site rounding x 16, -13.62192 and -8.46896, 6.5e-5 and 8.5e-5 below the ground
// state. Two codes on an AMD EPYC 9654 server, 2026-09-29 (checks/hubbard-4x4-half-filling-ed/):
// plain Lanczos over the whole fixed-(8, 8) space (165,636,900 states) and the factorised matvec
// of checks/hubbard-u-labels/ed_check.py with ARPACK; they agree to 2.5e-12. By Lieb's theorem
// the ground state is the unique singlet, in the (8, 8) sector. Ruled 2026-09-30. The
// U = 8 quote is removed in removals.mjs; the U = 4 quote, -0.85137 per site, is this energy
// rounded to its printed digits, so add_allresults_rows.mjs's duplicate check skips it as the
// exact row already carried.
for (const [U, energy, a, b, perSite, quoted, producer, fate] of [
  [4, -13.6218548212, "-13.621854821162666", "-13.621854821161437", "-0.851365926", "-13.62192 (-0.85137 x 16)", "-13.6219",
    "its per-site quote is this energy rounded to the printed digits, so add_allresults_rows.mjs skips it as the exact row already carried"],
  [8, -8.4688750142, "-8.468875014196898", "-8.468875014199401", "-0.529304688", "-8.46896 (-0.52931 x 16)", "-8.46888",
    "removed under RULES.md 11 (removals.mjs)"],
]) put(`Hubbard/square_16_P_8_${U}`,
  { model: "Hubbard", lattice: "square", n_sites: 16, boundary: "P", params: { Nf: 8, U }, dof: 16, einf: (U * 8 * 8) / 16 },
  { energy, sigma: null,
    src: { ref: "QMBL, checks/hubbard-4x4-half-filling-ed/ (exact diagonalization of the 4x4 torus at half filling, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full (N_up, N_dn) = (8, 8) space, computed by QMBL; deterministic",
    read: "ed_full2.py (code B: plain Lanczos, Hubbard kernel with fixed N_up = N_dn = 8, 165,636,900 states, true residual 5.2e-11 at U = 4 and 3.7e-11 at U = 8) and hub_fact.py (code A: the factorised matvec T x 1 + 1 x T + U D of checks/hubbard-u-labels/ed_check.py with ARPACK, residual 9.8e-12 and 5.7e-12), an AMD EPYC 9654 server, 2026-09-29",
    reported: `${b} (ed_full2.py) | ${a} (hub_fact.py)`,
    note: `Total energy, t = 1, H = -t sum (c+c + h.c.) + U sum n_up n_dn on the periodic 4x4 lattice (32 bonds); E/N = ${perSite}. Replaces the quoted exact row ${quoted}, which lay below this ground state: ${fate}; the producer prints ${producer} (arXiv:1207.4847 Table IV), this energy to its printed digits. Carried to 10 decimals, the agreement of the two codes.`,
    source: "qmbl-verify-2026-09-29", checked: "2026-09-29", fields: { computed_by: "qmbl" } });
//
// J1J2/square_40_P_0.6, the tilted 40-site cluster of Richter & Schulenburg (batch C1 below): their
// E_GS(S = 0) = -19.18368038 is the lowest level of the one sector they diagonalised (q = 0, C4 character
// A, spin-flip even; n_h = 430,909,650). The C4 sign sector B+ (430,909,268 states) holds a level
// 1.25e-3 lower in S.S units, found again in a second basis (the C2 subgroup's even sector, A+ + B+,
// 861,818,918 states) to 2.2e-15; C4's E pair lies higher, and QMBL reproduces the printed A+ value
// (checks/j1j2-40-sector-ed/). Momenta q != 0 were not diagonalised; the paper puts the ground state at
// q = (0, 0). Ruled 2026-10-02 (R3) and 2026-10-03. The A+ row is removed in removals.mjs.
put("J1J2/square_40_P_0.6",
  { model: "J1J2", lattice: "square", n_sites: 40, boundary: "P", params: { J2: 0.6 }, dof: 40, einf: 0 },
  { energy: -76.73971980261, sigma: null,
    src: { ref: "QMBL, checks/j1j2-40-sector-ed/ (exact diagonalization of the q = 0 symmetry sectors of Richter & Schulenburg's 40-site cluster, two bases)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of every q = 0, spin-flip-even symmetry sector of the S^z = 0 space, computed by QMBL; deterministic",
    read: "ed40b.py (hashed symmetric-sector Lanczos) in the C4 sector B+ (430,909,268 states, true residual 4.0e-10) and in the C2 subgroup's even sector A+ + B+ (861,818,918 states, residual 5.1e-10), an AMD EPYC 9654 server, 2026-10-03",
    reported: "-76.73971980260544 (C4, B+) | -76.7397198026056 (C2 even, A+ + B+)",
    note: "Pauli total; E/N = -0.479623249 in S.S units (S.S total -19.1849299507). The lowest level of every q = 0, spin-flip-even sector of the C4-symmetric cluster L1 = (6, 2), L2 = (-2, 6): A+ -19.1836803841 (the paper's sector, reproduced), B+ (this level), E pair -18.1248351936. Replaces Richter & Schulenburg's -76.73472152 (Table 1, -19.18368038), the lowest A+ level, 5.0e-3 above it (RULES.md 11, removals.mjs). Carried to 11 decimals, the agreement of the two bases; momenta q != 0 not diagonalised.",
    source: "qmbl-verify-2026-09-29", checked: "2026-10-03", fields: { computed_by: "qmbl" } });
console.log("batch B2: 4 exact rows computed by QMBL (pyrochlore-2x2x2_32_P; Hubbard 4x4 at half filling, U = 4 and 8; J1-J2 40-site, J2 = 0.6)");

// Batch B3: exact diagonalizations QMBL ran itself where no published exact energy is carried
// (2026-10-09: an instance exact diagonalization reaches gets its exact energy, as a row
// QMBL computed). J1J2/square_36_P_0.45, the 6x6 torus: ed_sym.py of checks/exact-recompute-2026-09/
// over the sectors k = (0,0) and (pi,pi), each C4v irrep, even spin inversion, on an AMD EPYC 9654
// server, 2026-09-28; the lowest level is k = (0,0) A1, found again in a second basis (the C2v axes
// group's even sector at k = (0,0), A1 + B1, 2026-10-09) to 6.4e-13. The same run reproduces the exact rows at
// J2 = 0.5 and Schulz, Ziman & Poilblanc's printed 0.2, 0.55 and 0.65 (checks/README.md). Chen et
// al. quote -0.51565739 here, citing Schulz et al., who have no J2 = 0.45 row; Golubev et al.'s ED
// lies 6.1e-7 below it (arXiv:2606.04558, Table I).
put("J1J2/square_36_P_0.45",
  { model: "J1J2", lattice: "square", n_sites: 36, boundary: "P", params: { J2: 0.45 }, dof: 36, einf: 0 },
  { energy: -74.2546644341862, sigma: null,
    src: { ref: "QMBL, checks/exact-recompute-2026-09/ (exact diagonalization of the 6x6 torus at J2 = 0.45, ed_sym.py, two bases)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization in the symmetry sectors of the 6x6 torus, computed by QMBL; deterministic",
    read: "ed_sym.py (numba matrix-free Lanczos in the sectors of the torus translations, a point group and spin inversion; tol 1e-9 with a second pass) at k = (0,0) and (pi,pi), every C4v irrep, even spin inversion, 2026-09-28, and in the C2v axes group's even sector at k = (0,0) (A1 + B1), 2026-10-09, an AMD EPYC 9654 server; results in checks/exact-recompute-2026-09/results/",
    reported: "-74.2546644341862 (C4v, k = (0,0), A1; 15,804,956 states; residual 6.0e-10) | -74.25466443418684 (C2v axes, k = (0,0), A1 + B1; 31,601,346 states; residual 4.0e-10)",
    note: "Pauli total; E/N = -0.515657392 in S.S units. Lowest of the eight C4v sectors computed; the next is -71.9586017 (k = (0,0), B1). The two bases agree to 6.4e-13. The same code reproduces the exact rows at J2 = 0.5 to 12 digits and the printed 36-site values of Schulz, Ziman & Poilblanc at 0.2, 0.55 and 0.65 (checks/README.md, exact-recompute-2026-09). Chen et al. quote -0.51565739 at this coupling, which matches to 1e-8, citing Schulz et al., who have no J2 = 0.45 row; Golubev et al. (arXiv:2606.04558, Table I) print an ED value 6.1e-7 below it (SWEEP.md). No published exact row is carried, so QMBL's stands (2026-10-09).",
    source: "qmbl-verify-2026-09-28", checked: "2026-09-28", fields: { computed_by: "qmbl" } });
//
// Hubbard/square_16_P_7_8, the 4x4 torus at n = 7/8 (N_up = N_dn = 7), U = 8: the two codes of
// checks/hubbard-4x4-half-filling-ed/, unchanged, over the whole fixed-(7, 7) space (130,873,600
// states, no spatial symmetry) on an AMD EPYC 9654 server, 2026-11-10 (checks/hubbard-4x4-n78-ed/); they
// agree to 1.6e-13. The (7, 7) space holds the S^z = 0 member of every multiplet at 14 electrons.
put("Hubbard/square_16_P_7_8",
  { model: "Hubbard", lattice: "square", n_sites: 16, boundary: "P", params: { Nf: 7, U: 8 }, dof: 14, einf: (8 * 7 * 7) / 16 },
  { energy: -11.8688355696, sigma: null,
    src: { ref: "QMBL, checks/hubbard-4x4-n78-ed/ (exact diagonalization of the 4x4 torus at N_up = N_dn = 7, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full (N_up, N_dn) = (7, 7) space, computed by QMBL; deterministic",
    read: "ed_full2.py (code B: plain Lanczos, Hubbard kernel with fixed N_up = N_dn = 7, 130,873,600 states, true residual 6.3e-11) and hub_fact.py (code A: the factorised matvec T x 1 + 1 x T + U D of checks/hubbard-u-labels/ed_check.py with ARPACK, residual 9.8e-12), an AMD EPYC 9654 server, 2026-11-10",
    reported: "-11.868835569563833 (ed_full2.py) | -11.868835569563995 (hub_fact.py)",
    note: "Total energy, t = 1, H = -t sum (c+c + h.c.) + U sum n_up n_dn on the periodic 4x4 lattice (32 bonds), N_up = N_dn = 7; E/N = -0.741802223. No published exact energy is carried for this instance; the two codes agree to 1.6e-13.",
    source: "qmbl-verify-2026-11-10", checked: "2026-11-10", fields: { computed_by: "qmbl" } });
//
// Heisenberg/chain_16_P, the periodic 16-site chain that arXiv:2510.08430 (Table 2) benchmarks with
// two VMC rows and prints no exact energy: checks/heisenberg-chain-16-ed/ed_chain.py, two codes
// over the whole S^z = 0 space (12,870 states) on an Apple M5 laptop, 2026-11-11; they agree to
// 5e-15, and QMBL's Bethe solver (checks/bethe-heisenberg-chain/) gives the same energy to 1e-14.
// The instance is created here; the VMC rows come from passes/rows/sweep-rows-2026-11-11-instances.json.
put("Heisenberg/chain_16_P",
  { model: "Heisenberg", lattice: "chain", n_sites: 16, boundary: "P", params: {}, dof: 16, einf: 0 },
  { energy: -28.5691854424671, sigma: null,
    src: { ref: "QMBL, checks/heisenberg-chain-16-ed/ (exact diagonalization of the periodic 16-site chain, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full S^z = 0 space, computed by QMBL; deterministic",
    read: "ed_chain.py (code A: scipy.sparse Hamiltonian with ARPACK eigsh, true residual 2.4e-14; code B: matrix-free Lanczos with full reorthogonalisation, residual 8.1e-15), S^z = 0 space of 12,870 states, no spatial symmetry, numpy 2.5.4 and scipy 1.18.1 on an Apple M5 laptop, 2026-11-11; results in checks/heisenberg-chain-16-ed/results.txt",
    reported: "-28.56918544246714 (code A) | -28.56918544246712 (code B) | -28.5691854424671194555711899928 (Bethe ansatz, checks/bethe-heisenberg-chain/bethe_xxx.py 16 P 30)",
    note: "Pauli total; E/N = -0.446393523 in S.S units (S.S total -7.14229636062). H = sum_i S_i.S_{i+1} on the periodic chain (16 bonds). The S^z = 0 space holds a member of every spin multiplet, so its lowest level is the ground state. The same script reproduces the exact row of Heisenberg/chain_20_P to 6e-14. No published exact energy is carried for this instance; carried to 13 decimals, the agreement of the three calculations.",
    source: "qmbl-verify-2026-11-11", checked: "2026-11-11", fields: { computed_by: "qmbl" } });
//
// Hubbard/square_16_O_7_8 and Hubbard/square_16_O_8_8, the open 4x4 lattice (24 bonds) at U = 8 with
// N_up = N_dn = 7 and 8: the two codes of checks/hubbard-4x4-half-filling-ed/ with one added --obc flag
// (checks/hubbard-4x4-open-ed/), over the whole fixed-(n, n) space on an AMD EPYC 9654 server, 2026-11-12;
// they agree to 6e-13. Liu et al.'s DMRG extrapolations lie about 6 sigma below both (checks/README.md).
put("Hubbard/square_16_O_7_8",
  { model: "Hubbard", lattice: "square", n_sites: 16, boundary: "O", params: { Nf: 7, U: 8 }, dof: 14, einf: (8 * 7 * 7) / 16 },
  { energy: -10.1218936956, sigma: null,
    src: { ref: "QMBL, checks/hubbard-4x4-open-ed/ (exact diagonalization of the open 4x4 lattice at N_up = N_dn = 7, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full (N_up, N_dn) = (7, 7) space, computed by QMBL; deterministic",
    read: "ed_full2.py --obc (code B: plain Lanczos, Hubbard kernel with fixed N_up = N_dn = 7, 130,873,600 states, true residual 8.8e-11) and hub_fact.py --obc (code A: the factorised matvec T x 1 + 1 x T + U D of checks/hubbard-u-labels/ed_check.py with ARPACK, residual 9.7e-12), an AMD EPYC 9654 server, 2026-11-12",
    reported: "-10.12189369559474 (ed_full2.py) | -10.121893695594185 (hub_fact.py)",
    note: "Total energy, t = 1, H = -t sum (c+c + h.c.) + U sum n_up n_dn on the open 4x4 lattice (24 bonds), N_up = N_dn = 7; E/N = -0.632618356. No published exact energy is carried for this instance; the two codes agree to 5.6e-13. Liu et al.'s DMRG extrapolated in the truncated weight, -10.121904 (sigma 1.6e-6), lies 1.0e-5 below, 6.4 sigma.",
    source: "qmbl-verify-2026-11-12", checked: "2026-11-12", fields: { computed_by: "qmbl" } });
put("Hubbard/square_16_O_8_8",
  { model: "Hubbard", lattice: "square", n_sites: 16, boundary: "O", params: { Nf: 8, U: 8 }, dof: 16, einf: (8 * 8 * 8) / 16 },
  { energy: -6.8084144664, sigma: null,
    src: { ref: "QMBL, checks/hubbard-4x4-open-ed/ (exact diagonalization of the open 4x4 lattice at half filling, two codes)", pr: false },
    method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full (N_up, N_dn) = (8, 8) space, computed by QMBL; deterministic",
    read: "ed_full2.py --obc (code B: plain Lanczos, Hubbard kernel with fixed N_up = N_dn = 8, 165,636,900 states, true residual 7.0e-11) and hub_fact.py --obc (code A: the factorised matvec T x 1 + 1 x T + U D of checks/hubbard-u-labels/ed_check.py with ARPACK, residual 4.1e-12), an AMD EPYC 9654 server, 2026-11-12",
    reported: "-6.80841446644252 (ed_full2.py) | -6.808414466441927 (hub_fact.py)",
    note: "Total energy, t = 1, H = -t sum (c+c + h.c.) + U sum n_up n_dn on the open 4x4 lattice (24 bonds), N_up = N_dn = 8 (half filling; Lieb's theorem puts the unique singlet in this sector); E/N = -0.425525904. No published exact energy is carried for this instance; the two codes agree to 5.9e-13. Liu et al.'s DMRG extrapolated in the truncated weight, -6.80841536 (sigma 1.6e-7), lies 8.9e-7 below, 5.6 sigma.",
    source: "qmbl-verify-2026-11-12", checked: "2026-11-12", fields: { computed_by: "qmbl" } });
//
// TFIsing/square_16_O_<h>, h = 1, 2, 3, 3.5: the open 4x4 transverse-field Ising squares that
// arXiv:2510.20063 (Table 2) benchmarks with block-MPS reference energies and prints no exact energy:
// checks/tfising-4x4-open-ed/ed_tfim_4x4.py, two codes over the full 2^16-state space on an AMD EPYC
// 9654 server, 2026-11-13; they agree to 1.6e-13. The block-MPS rows (passes/rows/
// sweep-rows-2026-11-12-frustrated.json) agree with them to their eight printed decimals. The
// instances are created here with the cluster the pass states.
const TFI4 = { "1": ["-26.86050463952785", "-26.860504639527853", "2.80e-14", "2.89e-14", "3.55e-15", "−26.86050464", "3.5e-10 below (inside its printed digits; the first excited level, −26.86046483 in the same table, lies 4.0e-5 above)"],
  "2": ["-35.907257620408934", "-35.9072576204089", "5.02e-14", "4.59e-14", "3.55e-14", "−35.90725762", "4.1e-10 above"],
  "3": ["-50.18662388277763", "-50.18662388277779", "1.49e-13", "6.09e-14", "1.56e-13", "−50.18662388", "2.8e-9 above"],
  "3.5": ["-57.8243697764037", "-57.82436977640359", "1.16e-13", "8.69e-14", "1.07e-13", "−57.82436977", "6.4e-9 above"] };
for (const [h, [ea, eb, ra, rb, dab, mps, rel]] of Object.entries(TFI4))
  put(`TFIsing/square_16_O_${h}`,
    { model: "TFIsing", lattice: "square", n_sites: 16, boundary: "O", params: { h: +h }, dof: 16, einf: 0,
      cluster: "4 x 4 square lattice, open boundaries in both directions (arXiv:2510.20063: 'a two-dimensional square lattice of side length Lx = Ly (L = Lx^2 total sites) with open boundary conditions', Table 2: 'the 4×4 TFI model')" },
    { energy: +(+ea).toPrecision(15), sigma: null,
      src: { ref: `QMBL, checks/tfising-4x4-open-ed/ (exact diagonalization of the open 4x4 transverse-field Ising square at h = ${h}, two codes)`, pr: false },
      method: "Exact diagonalization", why: "Lanczos exact diagonalization of the full 2^16-state space, computed by QMBL; deterministic",
      read: `ed_tfim_4x4.py (code A: scipy.sparse Hamiltonian with ARPACK eigsh, true residual ${ra}; code B: matrix-free Lanczos with full reorthogonalisation, residual ${rb}), full space of 65,536 states, no symmetry, numpy 2.5.3 and scipy 1.18.1 on an AMD EPYC 9654 server, 2026-11-13; results in checks/tfising-4x4-open-ed/results.txt`,
      reported: `${ea} (code A) | ${eb} (code B)`,
      note: `Total energy, H = - sum_<ij> sz_i sz_j - h sum_i sx_i (Pauli matrices) on the open 4x4 lattice (24 bonds), h = ${h}; E/N = ${(+ea / 16).toPrecision(10)}. No published exact energy is carried for this instance; the two codes agree to ${dab}. The block-MPS reference of Dektor et al. (Table 2), ${mps}, lies ${rel}.`,
      source: "qmbl-verify-2026-11-13", checked: "2026-11-13", fields: { computed_by: "qmbl" } });
console.log("batch B3: 9 exact rows computed by QMBL where none was published (J1-J2 6x6, J2 = 0.45; Hubbard 4x4 at n = 7/8, U = 8; Heisenberg chain, 16 sites; open Hubbard 4x4 at n = 7/8 and 1, U = 8; open 4x4 transverse-field Ising at h = 1, 2, 3, 3.5)");

// ---------------------------------------------------------------------------------------
// Batch C: exact diagonalization of frustrated clusters. Deterministic, so no sigma; the
// energies are exact to the printed digits.
//
// C1: the tilted 40-site square cluster of Richter & Schulenburg, "The spin-1/2 J1-J2
// Heisenberg antiferromagnet on the square lattice: Exact diagonalization for N = 40
// spins", Eur. Phys. J. B 73, 117 (2010), arXiv:0909.3723, Table 1: E_GS(S = 0) at 13
// values of J2/J1, periodic boundaries, H = J1 sum s.s + J2 sum s.s with J1 = 1 (S.S
// totals). J2 = 0 is the plain Heisenberg model on the same cluster. The cluster is the
// one of the paper's Fig. 1; its lattice vectors are not stated in the text.
//
// C2: kagome clusters of Lauchli, Sudan & Sorensen, "Ground-state energy and spin gap of
// spin-1/2 kagome Heisenberg antiferromagnetic clusters: large-scale exact diagonalization
// results", Phys. Rev. B 83, 212401 (2011), arXiv:1103.1159, Table I. A kagome cluster is
// identified by its basis vectors, not its size - the table lists four different 36-site
// clusters - so each instance names the paper's cluster label and carries the vectors.
// 18b is already VarBench's kagome-2x3_18_P, whose exact row -8.048270773 / 18 matches this
// table to all digits, and 12 = (2,0),(0,2) is written kagome-2x2 in the VarBench naming. The
// per-site column of the table reproduces E/N for every row, which is the column-alignment
// check. The odd-N clusters and 18a were added on 2026-12-03 (LSS_TABLE_I_ODD below): for odd N
// the S = 1/2 doublet is the ground state, so their energies are ground-state energies too.
const RS = { ref: "Richter & Schulenburg, The spin-1/2 J1-J2 Heisenberg antiferromagnet on the square lattice: Exact diagonalization for N = 40 spins, Eur. Phys. J. B 73, 117 (2010), arXiv:0909.3723", pr: true };
const LSS = { ref: "Lauchli, Sudan & Sorensen, Ground-state energy and spin gap of spin-1/2 kagome Heisenberg antiferromagnetic clusters: large-scale exact diagonalization results, Phys. Rev. B 83, 212401 (2011), arXiv:1103.1159", pr: true };
const ED = "Exact diagonalization (Lanczos)";
const ED_WHY = "exact diagonalization of the full cluster; deterministic, exact to the printed digits (RULES.md 4)";
const ED_READ = "arXiv PDF extracted locally with pypdf in layout mode, parsed by column position and checked against the paper's own per-site column; no LLM transcription";

// [J2, E_GS(S = 0) total, S.S]
const RS_TABLE_1 = [
  [0, "-27.09485025"], [0.1, "-25.46460260"], [0.2, "-23.90046918"], [0.3, "-22.42728643"],
  [0.4, "-21.08836670"], [0.5, "-19.96304839"], [0.55, "-19.51791526"], [0.6, "-19.18368038"],
  [0.65, "-20.04603255"], [0.7, "-21.05530239"], [0.8, "-23.34020427"], [0.9, "-25.83691287"],
  [1, "-28.43880892"],
];
// [cluster label, N, basis vector a, basis vector b, total E, S.S]
const LSS_TABLE_I = [
  ["12", 12, "(2,0)", "(0,2)", "-5.444875216"],
  ["24", 24, "(1,2)", "(-3,2)", "-10.589965547"],
  ["30", 30, "(2,1)", "(-2,4)", "-13.154318948"],
  ["36a", 36, "(-2,3)", "(4,0)", "-15.787874847"],
  ["36b", 36, "(3,0)", "(-3,4)", "-15.806927756"],
  ["36c", 36, "(3,0)", "(-1,4)", "-15.814334002"],
  ["36d", 36, "(4,-2)", "(-2,4)", "-15.781555118"],
  ["42a", 42, "(-1,3)", "(5,-1)", "-18.395959984"],
  ["42b", 42, "(-2,4)", "(4,-1)", "-18.401988921"],
];
// The same table's odd-N clusters and 18a (2026-12-03). Each E / N reproduces the table's E/N column.
const LSS_TABLE_I_ODD = [
  ["15", 15, "(2,-1)", "(-1,3)", "-6.589143829"],
  ["18a", 18, "(2,-1)", "(0,3)", "-8.064482605"],
  ["21", 21, "(2,1)", "(-1,3)", "-9.172279619"],
  ["27a", 27, "(2,1)", "(-3,3)", "-11.793996213"],
  ["27b", 27, "(3,0)", "(0,3)", "-11.779504985"],
  ["33", 33, "(1,2)", "(4,-3)", "-14.410195048"],
  ["39a", 39, "(-1,3)", "(5,-2)", "-17.038187797"],
  ["39b", 39, "(1,3)", "(-3,4)", "-17.020192866"],
];

const beforeC = [added, created];
for (const [J2, printed] of RS_TABLE_1) {
  const N = 40, E = +printed;
  const id = J2 === 0 ? "Heisenberg/square_40_P" : `J1J2/square_40_P_${J2}`;
  put(id,
    { model: J2 === 0 ? "Heisenberg" : "J1J2", lattice: "square", n_sites: N, boundary: "P", params: J2 === 0 ? {} : { J2 }, dof: N, einf: 0 },
    { energy: +(4 * E).toPrecision(12), sigma: null, src: RS, method: ED, why: ED_WHY, read: ED_READ,
      reported: `E_GS(S = 0) = ${printed} (total, S.S, J1 = 1), N = 40, J2 = ${J2}`,
      note: `Table 1, "Ground state energy E_GS(S = 0) ...", row J2 = ${J2}. The tilted 40-site square-lattice cluster of the paper's Fig. 1 with periodic boundaries (Sec. 2); E/N = ${(E / N).toFixed(7)} in S.S units, Pauli total = 4 E. ${J2 === 0 ? "J2 = 0 is the plain Heisenberg antiferromagnet on this cluster." : "The paper's J2 grid is 0, 0.1, ..., 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9, 1.0."}` });
}
for (const [label, N, a, b, printed] of LSS_TABLE_I) {
  const E = +printed;
  const lattice = label === "12" ? "kagome-2x2" : `kagome-${label}`;
  put(`Heisenberg/${lattice}_${N}_P`,
    { model: "Heisenberg", lattice, n_sites: N, boundary: "P", params: {}, dof: N, einf: 0 },
    { energy: +(4 * E).toPrecision(12), sigma: null, src: LSS, method: ED, why: ED_WHY, read: ED_READ,
      reported: `Total E = ${printed} (S.S), cluster ${label}`,
      note: `Table I, "Cluster studied in this work", row N = ${label}: basis vectors a = ${a}, b = ${b} in units of the kagome lattice vectors a1, a2 (each of length 2a), periodic (torus). E/N = ${(E / N).toFixed(6)} as printed in the table's own E/N column; Pauli total = 4 E. ${label === "36d" ? "The 36d cluster (|a| = |b| = d = sqrt 12) is the standard 36-site kagome cluster with the full symmetry of the plane." : label === "12" ? "The (2,0),(0,2) cluster is 2 x 2 unit cells, kagome-2x2 in the VarBench naming." : ""}`.trim() });
}
for (const [label, N, a, b, printed] of LSS_TABLE_I_ODD) {
  const E = +printed;
  put(`Heisenberg/kagome-${label}_${N}_P`,
    { model: "Heisenberg", lattice: `kagome-${label}`, n_sites: N, boundary: "P", params: {}, dof: N, einf: 0 },
    { energy: +(4 * E).toPrecision(12), sigma: null, src: LSS, method: ED, why: ED_WHY, read: ED_READ,
      source: "exact-2026-12-03", checked: "2026-12-03",
      reported: `Total E = ${printed} (S.S), cluster ${label}`,
      note: `Table I, "Cluster studied in this work", row N = ${label}: basis vectors a = ${a}, b = ${b} in units of the kagome lattice vectors a1, a2 (each of length 2a), periodic (torus). E/N = ${(E / N).toFixed(6)} as printed in the table's own E/N column; Pauli total = 4 E. ${N % 2 ? "Odd N: the table's caption gives the gap 'from the S = 1/2 ground-state to the lowest S = 3/2 state for odd samples', so E is the S = 1/2 ground-state energy." : "18a is the table's second 18-site cluster; 18b is kagome-2x3."}` });
}
console.log(`batch C: ${added - beforeC[0]} exact rows (${created - beforeC[1]} new instances)`);

// ---------------------------------------------------------------------------------------
// Batch D: the 200-site Heisenberg chains, open and periodic, solved by the Bethe ansatz. The
// energies are I. P. McCulloch's, from his bethe library with arbitrary-precision reals, sent to
// QMBL on 2026-10-27 (50 digits, S.S units); an unpublished exact solution (RULES.md 8.3,
// 2026-11-09). QMBL's own Bethe solver (checks/bethe-heisenberg-chain/) re-evaluates them: the two
// agree to a relative 1e-49, and the same solver reproduces the 20-site ED rows to all 16 digits.
// Pauli totals, 4 x the S.S energy. The commit is the library's main branch when the values were
// sent. The method papers are the ones the library's CITATIONS.md names for each program: Karbach,
// Hu & Muller, Computers in Physics 12, 565 (1998), arXiv:cond-mat/9809163, Eqs. (6)-(9) (periodic);
// Mei & Bolech, Phys. Rev. E 95, 032127 (2017), arXiv:1609.08045, Eqs. (11)-(12) (open).
const BETHE = { code: "https://github.com/Uni20-dev/bethe", commit: "5909c21" };
const BETHE_CHECK = "https://github.com/quantum-many-body-leaderboard/quantum-many-body-leaderboard/tree/9289be7c/checks/bethe-heisenberg-chain";
for (const [bc, name, prog, method, sent, pauli, ours, dmrg, gap] of [
  ["O", "open", "bethe-xxx-obc", "Bethe ansatz (Mei & Bolech 2017)", "-88.44155556950091289093195216050812503118715776351299", "-353.76622227800365156372780864203250012474863105405196", "-353.76622227800365156372780864203250012474863105405", "-353.766222278", "3.7e-12"],
  ["P", "periodic", "bethe-xxx-pbc", "Bethe ansatz (Karbach, Hu & Muller 1998)", "-88.6335532522416202610829833054283564902576889217038", "-354.5342130089664810443319332217134259610307556868152", "-354.53421300896648104433193322171342596103075568681", "-354.534213002", "7.0e-9"],
]) put(`Heisenberg/chain_200_${bc}`,
  { model: "Heisenberg", lattice: "chain", n_sites: 200, boundary: bc, params: {}, dof: 200, einf: 0 },
  { energy: +pauli, sigma: null,
    src: { ref: `I. P. McCulloch, ${BETHE.code} @ ${BETHE.commit} (Bethe ansatz, ${name} chain; unpublished, sent to QMBL on 2026-10-27)`, pr: false },
    method, why: `Bethe-ansatz solution of the ${name} chain; deterministic (RULES.md 8.3, exact solution)`,
    read: "values sent by mail with the build and run commands, re-evaluated by QMBL (RULES.md 8.3)",
    reported: `${sent} (S.S units, total, 50 digits, as sent)`,
    note: `Pauli total = 4 x ${sent} = ${pauli}. The DMRG row, ${dmrg}, lies ${gap} above it.`,
    source: "mcculloch-2026-10-27", checked: "2026-11-09",
    fields: {
      provenance: "unpublished",
      artifacts: { ...BETHE, evaluation: `cmake -S bethe -B . -DUNI20_ENABLE_MPREAL=ON && make && ./${prog} --precision digits-50 200` },
    },
    verifiedExtra: {
        reevaluated: { energy: +ours, command: `python3 checks/bethe-heisenberg-chain/bethe_xxx.py 200 ${bc} 70`, code: BETHE_CHECK,
          agreement: `QMBL's own Bethe solver (mpmath, 70 and 90 digits), an independent solution of the same equations: ${ours}, relative difference below 1e-49; it reproduces the 20-site ${name} chain's ED row to all 16 digits` },
    } });

// ---------------------------------------------------------------------------------------
// Batch G: eight exact diagonalizations submitted through QMBL's unpublished-result issue form
// (issues #10, #11, #13-#18, 2026-12-14/15). Seven are on instances whose only exact energy was
// QMBL's own check of batch B3. They are unpublished exact solutions (RULES.md 8.3, deterministic-solution
// clause): code at a fixed commit and the command, no state or log required. QMBL's checks of batch
// B3 are the independent solution of the same equations that re-evaluates them; no submitted code
// was run. The submitted energy is the full value in the log at the commit (the issue prints it
// rounded); the two agree to a relative 1e-12 or better. Submitted by an AI system and not checked
// by a person, as the issues state (submitted_by).
// Issue #13 (J1J2/square_36_P_0.35) has no QMBL check: QMBL ran the submitted code at its commit in a
// sandbox without network (RULES.md 8.4, 2026-12-16; checks/j1j2-6x6-issue-13/), which reproduced the
// log in all digits. Its sector is assumed to hold the ground state, as in the published 6 x 6 EDs.
const ED_SUB = { account: "jjoshua2", system: "Grok Bot (agent)", human_checked: false };
const ED_REPO = "https://github.com/jjoshua2/open-problems";
const ED_ISSUE = n => `https://github.com/quantum-many-body-leaderboard/quantum-many-body-leaderboard/issues/${n}`;
const ED_CHECK = dir => `https://github.com/quantum-many-body-leaderboard/quantum-many-body-leaderboard/tree/5da06387/checks/${dir}`;
const edSub = ({ issue, commit, full, folder, evaluation, log, sector, check, checkCmd, ours, how }) => ({
  src: { ref: `jjoshua2, ${ED_REPO} @ ${commit} (exact diagonalization, folder ${folder}; unpublished, QMBL issue #${issue})`, pr: false },
  method: "Exact diagonalization (Lanczos)", why: `Lanczos exact diagonalization of ${sector}; deterministic (RULES.md 8.3, exact solution)`,
  read: `submitted through QMBL issue #${issue} with the code at a fixed commit, the command and the log; re-evaluated by QMBL against its own diagonalization (RULES.md 8.3)`,
  source: `qmbl-issue-${issue}`, checked: "2026-12-16",
  fields: {
    provenance: "unpublished",
    submitted_by: { ...ED_SUB, issue: ED_ISSUE(issue) },
    artifacts: { code: ED_REPO, commit, evaluation, log: `${ED_REPO}/blob/${full}/${folder}/logs/${log}`, licence: "Apache-2.0" },
  },
  verifiedExtra: {
    reevaluated: { energy: +ours, command: checkCmd, code: ED_CHECK(check),
      agreement: `QMBL's own exact diagonalization of batch B3 (checks/${check}/), an independent solution of the same equations: ${ours}; ${how}` },
  },
});
const HUB_SUB = { commit: "fa324eba", full: "fa324eba1aec8b775920c16aed38b839e43e7757", folder: "qmbl-ed-hubbard-4x4", check: "hubbard-4x4-open-ed" };
for (const [issue, n, printed, rayleigh, res, ours, ritzB, dim] of [
  [10, 7, "-10.121893696", "-10.121893695594153", "3.0e-7", "-10.121893695594185", "-10.12189369559474", "130,873,600"],
  [11, 8, "-6.808414466", "-6.808414466441979", "9.6e-8", "-6.808414466441927", "-6.80841446644252", "165,636,900"],
]) put(`Hubbard/square_16_O_${n}_8`,
  { model: "Hubbard", lattice: "square", n_sites: 16, boundary: "O", params: { Nf: n, U: 8 }, dof: 2 * n, einf: (8 * n * n) / 16 },
  { energy: +rayleigh, sigma: null,
    ...edSub({ ...HUB_SUB, issue, evaluation: `pip install numpy scipy numba && python ed.py --bc O --nf ${n} --U 8 --out sq16_O_${n}_8`, log: `sq16_O_${n}_8.log`,
      sector: `the full (N_up, N_dn) = (${n}, ${n}) space, no symmetry imposed`,
      checkCmd: `hub_fact.py --lattice square --L 4 --n ${n} --U 8 --obc --threads 8 --k 1 --ncv 12 (code A); ed_full2.py --model hubbard --lattice square --L 4 --nup ${n} --ndn ${n} --U 8 --obc --tol 1e-10 (code B)`,
      ours, how: `code B gives ${ritzB}; the submitted value lies within ${Math.max(Math.abs(rayleigh - ours), Math.abs(rayleigh - ritzB)).toExponential(1)} of both` }),
    reported: `${printed} (issue #${issue}, rounded) | Rayleigh E ${rayleigh}, residual ${res} (logs/sq16_O_${n}_8.log at the commit)`,
    note: `Total energy, t = 1, U = 8, open 4x4 lattice (24 bonds), N_up = N_dn = ${n}; two-pass Lanczos over all ${dim} states, random start vector (seed 1234), Rayleigh quotient of the final vector; the ground state is even under spin flip. E/N = ${(+rayleigh / 16).toPrecision(10)}.` });
const SPIN_SUB = { commit: "a4378772", full: "a437877269b3793de23bed61f5a6788a58ed14a7", folder: "qmbl-ed-small-spin" };
for (const [issue, h, submitted, res] of [
  [14, "1", "-26.8605046395279", "5.7e-14"], [15, "2", "-35.90725762040889", "1.7e-14"],
  [16, "3", "-50.18662388277774", "4.6e-14"], [17, "3.5", "-57.824369776403735", "1.1e-13"],
]) {
  const [ea, eb] = TFI4[h];
  put(`TFIsing/square_16_O_${h}`,
    { model: "TFIsing", lattice: "square", n_sites: 16, boundary: "O", params: { h: +h }, dof: 16, einf: 0 },
    { energy: +submitted, sigma: null,
      ...edSub({ ...SPIN_SUB, issue, check: "tfising-4x4-open-ed", log: `tfi_square_16_O_${h}.log`,
        evaluation: `pip install numpy scipy && python ed_spin.py tfi --Lx 4 --Ly 4 --bc O --h ${h} --out logs/tfi_square_16_O_${h}`,
        sector: "the full 2^16-state space, no symmetry imposed",
        checkCmd: `python -I ed_tfim_4x4.py ${h}`, ours: ea,
        how: `code B gives ${eb}; the submitted value lies within ${Math.max(Math.abs(submitted - ea), Math.abs(submitted - eb)).toExponential(1)} of both` }),
      reported: `${submitted} (issue #${issue}; E_total in logs/tfi_square_16_O_${h}.log at the commit), residual ${res}`,
      note: `Total energy, H = - sum_<ij> Z_i Z_j - h sum_i X_i (Pauli) on the open 4x4 lattice (24 bonds), h = ${h}; scipy eigsh over the full space of 65,536 states. E/N = ${(+submitted / 16).toPrecision(10)}.` });
}
{
  const ss = "-7.1422963606167755", pauli = 4 * +ss, ours = "-28.5691854424671194555711899928";
  put("Heisenberg/chain_16_P",
    { model: "Heisenberg", lattice: "chain", n_sites: 16, boundary: "P", params: {}, dof: 16, einf: 0 },
    { energy: pauli, sigma: null,
      ...edSub({ ...SPIN_SUB, issue: 18, check: "heisenberg-chain-16-ed", log: "heis_chain_16_P.log",
        evaluation: "pip install numpy scipy && python ed_spin.py heis --Lx 16 --bc P --out logs/heis_chain_16_P",
        sector: "the full S^z = 0 space (12,870 states), no spatial symmetry imposed",
        checkCmd: "uv run --with numpy --with scipy python -I ed_chain.py 16; checks/bethe-heisenberg-chain/bethe_xxx.py 16 P 30", ours,
        how: `the Bethe-ansatz value; the two ED codes give -28.56918544246714 and -28.56918544246712; the submitted value lies within ${Math.abs(pauli - ours).toExponential(1)} of it` }),
      reported: `${ss} (S.S total; E/N -0.44639352253854847, issue #18 and E_total in logs/heis_chain_16_P.log at the commit), residual 6.2e-15`,
      note: `Pauli total = 4 x ${ss} = ${pauli}. H = sum_i S_i.S_{i+1} on the periodic chain (16 bonds); the S^z = 0 space holds a member of every spin multiplet, so its lowest level is the ground state.` });
}
{
  const ss = "-19.637451952778946", pauli = 4 * +ss;
  const sub13 = edSub({ commit: "9c42198e", full: "9c42198ea9ab5a995a3a96f385cee3d40447c7e5", folder: "qmbl-ed-j1j2-36", issue: 13,
    check: "j1j2-6x6-issue-13", log: "sq36_035.log", ours: pauli,
    evaluation: "pip install numpy numba && python ed_j1j2.py --L 6 --J2 0.35 --out sq36_035",
    sector: "the symmetry sector S^z = 0, k = (0, 0), C4v A1, even under spin inversion (15,804,956 states), assumed to hold the ground state as in the published 6 x 6 diagonalizations",
    checkCmd: "python -I ed_j1j2.py --L 6 --J2 0.35 --threads 8 --out out/sq36_035 (the submitted code at its commit, inside checks/j1j2-6x6-issue-13/sbx.sh)", how: "" });
  sub13.read = "submitted through QMBL issue #13 with the code at a fixed commit, the command and the log; re-evaluated by QMBL by running that code (RULES.md 8.3, 8.4)";
  sub13.verifiedExtra.reevaluated = { energy: pauli, command: sub13.verifiedExtra.reevaluated.command,
    code: "https://github.com/quantum-many-body-leaderboard/quantum-many-body-leaderboard/tree/main/checks/j1j2-6x6-issue-13",
    agreement: `QMBL ran the submitted code at its commit in a sandbox without network on an AMD EPYC 9554 (8 threads, 3173 s, 2026-12-16): E_total (S.S) ${ss}, identical in all digits to the submitted log, as is every Lanczos value the log prints` };
  put("J1J2/square_36_P_0.35",
    { model: "J1J2", lattice: "square", n_sites: 36, boundary: "P", params: { J2: 0.35 }, dof: 36, einf: 0 },
    { energy: pauli, sigma: null, ...sub13,
      reported: `-0.5454847764660818 (per site, S.S; issue #13) | E_total_pauli -78.54980781111578, residual estimate 1.4e-7 (logs/sq36_035.log at the commit)`,
      note: `Pauli total = 4 x ${ss} = ${pauli}. H = J1 sum_<ij> S_i.S_j + J2 sum_<<ij>> S_i.S_j on the 6 x 6 torus (72 + 72 bonds), J2 = 0.35. The sector is assumed to hold the ground state, as in the published 6 x 6 exact diagonalizations; Becca, Capriotti, Parola & Sorella (arXiv:0905.4854, Table 1.1) print E0 = -0.54548 for this cluster, which agrees to its printed digits.` });
}
console.log("batch G: 8 unpublished exact rows submitted through issues #10, #11, #13-#18 (exact diagonalization), re-evaluated by QMBL's checks of batch B3 or, for #13, by running the submitted code");

// ---------------------------------------------------------------------------------------
// Batch E: full CI QMBL ran itself where no published exact energy is carried (2026-10-09 rule of
// batch B3). The open STO-3G hydrogen chains H4 ... H16 at R = 0.8 Å = 1.51178 bohr carry only
// TenCirChem's UCCSD energies (arXiv:2303.10825, Table 1), which the paper measures against full CI
// without printing it. checks/hchain-fci/fci_all.py (PySCF 2.14, 2026-10-21): protons on the z axis
// at z_i = i x 0.8 Å, STO-3G (PySCF's default spherical form; s-only for hydrogen), RHF (conv_tol
// 1e-12), then full CI in the RHF orbitals (conv_tol 1e-10); totals in hartree with the nuclear
// repulsion. The same script reproduces all 31 published exact energies of the track-3 pass to their
// printed digits, among them Motta et al.'s H10 STO-6G and the H12 STO-3G value at 1 Å of
// arXiv:2505.08635 (checks/hchain-fci/comparison.md). Carried to 10 decimals, the convergence
// tolerance. TenCirChem's energy minus its printed error agrees with these within the rounding of the
// two columns (0.01 mHa) except at H10, where it is 0.03 mHa lower; the rows here are not changed by it.
const HCHAIN_FCI = "https://github.com/quantum-many-body-leaderboard/quantum-many-body-leaderboard/tree/e0917e54/checks/hchain-fci";
for (const [N, full, enuc, s2, uccsd, err] of [
  [4, "-2.1675605441340533", "2.86637655915", "1.3e-31", "-2,167.55", "0.01"],
  [6, "-3.2044118794841108", "5.754802168754997", "1.0e-30", "-3,204.14", "0.27"],
  [8, "-4.243391012646839", "9.090508516161425", "5.9e-14", "-4,242.52", "0.88"],
  [10, "-5.28355245181676", "12.75957550735178", "3.1e-13", "-5,282.21", "1.37"],
  [12, "-6.3244185696268325", "16.694567410090322", "5.2e-13", "-6,322.29", "2.13"],
  [14, "-7.365732865247676", "20.850820763198968", "1.3e-13", "-7,362.81", "2.92"],
  [16, "-8.407347465980042", "25.196550571865973", "1.5e-13", "-8,403.63", "3.72"],
]) {
  const energy = +(+full).toFixed(10);
  const vqe = +uccsd.replace(",", "") / 1000, implied = (+uccsd.replace(",", "") - +err).toFixed(2);
  put(`Hchain/chain_${N}_O_R1.51178_sto3g`,
    { model: "Hchain", lattice: "chain", n_sites: N, boundary: "O", params: { N_up: N / 2, N_dn: N / 2, R: 0.8 / 0.52917721092, basis: "STO-3G" }, dof: N, einf: null },
    { energy, sigma: null,
      src: { ref: `QMBL, checks/hchain-fci/ (full CI of the open H${N} chain in STO-3G at R = 0.8 Å, PySCF)`, pr: false },
      method: "FCI", why: "full configuration interaction in the instance's basis, computed by QMBL; deterministic (RULES.md 13.4)",
      read: `checks/hchain-fci/fci_all.py (PySCF 2.14: RHF with conv_tol 1e-12, then pyscf.fci.FCI in the RHF orbitals with conv_tol 1e-10), 16 CPU threads, 2026-10-21; results in checks/hchain-fci/results.jsonl`,
      reported: `${full} (results.jsonl, field E; unit Angstrom, R 0.8, basis sto-3g)`,
      note: `Total in hartree, nuclear repulsion included (${enuc}); E/N = ${(+full / N).toFixed(9)}. Geometry: ${N} protons on a line, spacing 0.8 Å = 1.51178 bohr (PySCF's bohr 0.52917721092 Å), open chain; STO-3G as PySCF ships it; S_z = 0, <S^2> = ${s2} (singlet). Carried to 10 decimals, the full CI convergence tolerance. The UCCSD row (TenCirChem, arXiv:2303.10825, Table 1, ${uccsd} mHa) lies ${((vqe - energy) * 1000).toFixed(2)} mHa above it; that table's energy minus its printed error vs FCI (${err} mHa) is ${implied} mHa.`,
      source: "qmbl-verify-2026-10-21", checked: "2026-10-21", fields: { computed_by: "qmbl" } });
}
console.log("batch E: 7 exact rows computed by QMBL where none was published (STO-3G hydrogen chains H4-H16, R = 0.8 Å)");

// ---------------------------------------------------------------------------------------
// Batch F (2026-11-18: four variational rows from exact diagonalization with a phonon cutoff,
// checks/holstein-ed-2026-11/) was removed on 2026-11-24: QMBL adds no rows of its own beyond the
// exact rows above (RULES.md 8.2). The check folder stays.

console.log(`added ${added} exact rows (${created} new instances)`);
