import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { leaksIn } from "../checks/cost/scrub.mjs";
import { expectedDof, expectedEinf, vScore, perSiteDivisor, groundStateExact, stochasticExact, exactEligible, classEligible, BEST_CLASSES, printedTolerance } from "./units.mjs";
import { classBest } from "./summary.mjs";
import { FAMILIES } from "./views.mjs";
import { detailIssue } from "./method_names.mjs";
const FAMILY_NAMES = new Set([...FAMILIES.map(([f]) => f), "other"]);
const issues = [], rounding = [], belowExact = [], ansatzFamily = new Map(); let rows = 0, checkedD = 0, checkedE = 0, checkedV = 0, checkedC = 0, checkedCov = 0, checkedS = 0;
for (const m of fs.readdirSync("data")) {
  const dir = path.join("data", m);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    const inst = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const eD = expectedDof(inst), eE = expectedEinf(inst);
    // The values the instance shows (RULES.md 6): the exact energy is an eligible ground-state
    // row, and each class's best is an unflagged row of that class that the automatic flag
    // does not pass over (6.2), with no such row of its class lower. The rows the flag catches
    // are listed below the count, not counted as issues: they stay in the tables, marked.
    const best = classBest(inst);
    for (const r of best.below) belowExact.push(`${inst.instance_id}: ${r.bound_type} ${r.energy} below exact ${best.exact.energy} "${r.method.slice(0, 38)}"`);
    if (best.exact && !exactEligible(best.exact)) issues.push(`BEST ${inst.instance_id}: exact value ${best.exact.energy} is not an eligible ground-state row`);
    for (const c of BEST_CLASSES) {
      const open = inst.rows.filter(r => r.bound_type === c && classEligible(r) && !best.below.includes(r));
      if (best[c] && (!open.includes(best[c]) || open.some(r => r.energy < best[c].energy)))
        issues.push(`BEST ${inst.instance_id}: best ${c} ${best[c].energy} is not the lowest eligible ${c} row`);
      if (!best[c] && open.length) issues.push(`BEST ${inst.instance_id}: ${open.length} eligible ${c} rows and no best ${c}`);
    }
    for (const [i, r] of inst.rows.entries()) {
      rows++;
      const at = `${inst.instance_id}[${i}]`;
      // Every row is named (scripts/method_names.mjs): a method, an ansatz where it has one, a
      // detail that may be empty, the published string, and a family the figures know.
      if (!r.method || typeof r.method_detail !== "string" || !r.method_as_published)
        issues.push(`METHOD ${at}: not named, published "${r.method_as_published ?? r.method}" (add it to scripts/method_names.mjs)`);
      else if (!FAMILY_NAMES.has(r.family)) issues.push(`FAMILY ${at}: "${r.family}" for "${r.method}"`);
      // A VMC row names its wave function (method_names.mjs, splitName), and one ansatz is in
      // one family on every VMC row (2026-10-23).
      if (r.method === "VMC" && !r.ansatz) issues.push(`ANSATZ ${at}: VMC row without an ansatz, published "${r.method_as_published}"`);
      if (r.ansatz != null && (typeof r.ansatz !== "string" || !r.ansatz)) issues.push(`ANSATZ ${at}: ${JSON.stringify(r.ansatz)}`);
      if (r.method === "VMC" && r.ansatz) {
        const f0 = ansatzFamily.get(r.ansatz);
        if (f0 && f0 !== r.family) issues.push(`ANSATZ ${at}: "${r.ansatz}" in family "${r.family}", elsewhere "${f0}"`);
        else ansatzFamily.set(r.ansatz, r.family);
      }
      // Symmetry and extrapolation in the detail are written in slots (method_names.mjs).
      const di = typeof r.method_detail === "string" ? detailIssue(r.method_detail) : null;
      if (di) issues.push(`DETAIL ${at}: ${di} in "${r.method_detail}"`);
      // Whether the energy was sampled is read from the source (RULES.md 6): `sampled` is a
      // boolean, stated by the corrections.mjs entry that carries the evidence.
      if (r.sampled !== undefined && (typeof r.sampled !== "boolean" || !(r.corrections || []).some(c => c.field === "sampled" && c.to === r.sampled)))
        issues.push(`SAMPLED ${at}: sampled ${JSON.stringify(r.sampled)} without the corrections entry that states it`);
      if (eD != null && r.dof != null) { checkedD++; if (r.dof !== eD) issues.push(`DOF   ${at}: stored ${r.dof}, expected ${eD}`); }
      if (eE != null && r.einf != null) { checkedE++; if (Math.abs(r.einf - eE) > 1e-9 * Math.max(1, Math.abs(eE))) issues.push(`EINF  ${at}: stored ${r.einf}, expected ${eE}`); }
      if (r.v_score != null) { checkedV++;
        const v = vScore(r.energy_variance, r.dof, r.energy, r.einf);
        if (v == null || Math.abs(v - r.v_score) > 1e-9 * v) issues.push(`VSCORE ${at}: stored ${r.v_score}, recomputed ${v}`); }
      // Variational principle: no strict bound may sit below an exact row in the same
      // instance. Every exact row states the ground-state energy: the lowest state of one
      // symmetry sector, which an unconstrained variational state may validly sit
      // below, is not a row (apply_spectrum.mjs moves it to the instance's `spectrum`,
      // checked below), and a row still carrying one is an issue of its own. Violations
      // within 3 sigma, or under a relative 1e-8 where no error bar is stated, are tolerated
      // and only counted.
      // A stochastic exact energy (sign-problem-free QMC) is exact only within its error bar,
      // so the error bar is required (RULES.md 4).
      if (r.sector && !groundStateExact(r)) issues.push(`SECTOR ${at}: the minimum of sector ${r.sector} is a row, not in the spectrum (apply_spectrum.mjs moves it once the instance has a ground-state row; units.mjs names the sector)`);
      if (stochasticExact(r) && r.sigma == null) issues.push(`SIGMA ${at}: exact (stochastic) row without an error bar "${r.method.slice(0,38)}"`);
      if (r.bound_type === "exact" && perSiteDivisor(inst) != null) {
        // A stochastic exact reference carries an error bar of its own; the two combine.
        const refSigma = stochasticExact(r) ? r.sigma : null;
        for (const o of inst.rows) {
          if (o.bound_type !== "variational" || o.energy >= r.energy) continue;
          const rel = (r.energy - o.energy) / Math.abs(r.energy);
          // A variational MC energy may sit below the exact value by a fraction of the
          // combined error bar without violating anything. Only flag past 3 sigma.
          const gap = r.energy - o.energy;
          const sigma = o.sigma != null || refSigma != null ? Math.hypot(o.sigma ?? 0, refSigma ?? 0) : null;
          // Where neither states an error bar, a row is below the exact energy only if the whole
          // interval its printed digits allow lies below it (RULES.md 9.4; units.mjs, printedTolerance).
          const realViolation = sigma != null ? gap > 3 * sigma : rel > 1e-8 && gap > printedTolerance(o, r) * (1 + 1e-9);
          // A row whose flag was lifted (a `defect` correction to null, RULES.md 10) has had this
          // relation checked, e.g. a printed interval that holds the exact energy (RULES.md 9.4):
          // it is counted with the tolerated ones and is not an issue. So is a row that carries
          // the `below-exact` flag (RULES.md 9.4): the violation is ruled and shown on the row.
          const ruled = o.defect?.flag === "below-exact" || (o.corrections || []).some(c => c.field === "defect" && c.to === null);
          (realViolation && !ruled ? issues : rounding).push(
            `BOUND ${at}: variational ${o.energy} below ${stochasticExact(r) ? "exact (stochastic)" : "exact"} ${r.energy} (rel ${rel.toExponential(1)}) "${o.method.slice(0,38)}"`);
        }
      }
      // `compute` is self-reported, so the validator checks that it names its source and
      // that it holds no normalised value such as an "H100-equivalent" (see DATA.md,
      // "What a number cost: the `compute` block").
      if (r.compute != null) {
        checkedC++;
        const c = r.compute;
        if (typeof c !== "object" || Array.isArray(c)) issues.push(`COMPUTE ${at}: not an object`);
        else {
          if (!c.reported_as) issues.push(`COMPUTE ${at}: no reported_as, so the number cannot be checked against the paper`);
          // Zero parameters is a statement (a projected wavefunction with nothing to fit); zero
          // hours or samples is not.
          for (const k of ["parameters", "gpu_hours", "n_devices", "samples", "cpu_core_hours", "bond_dimension", "iterations"])
            if (c[k] != null && !(typeof c[k] === "number" && (c[k] > 0 || (k === "parameters" && c[k] === 0))))
              issues.push(`COMPUTE ${at}: ${k} is ${c[k]}`);
          if (c.gpu_hours != null && !c.device) issues.push(`COMPUTE ${at}: gpu_hours without a device model`);
          // A DMRG run's schedule (DATA.md, `sweep_schedule`): one maximum bond dimension per
          // sweep, at least the sweeps the row counts, variance evaluations inside the run.
          if (c.sweep_schedule != null) {
            const s = c.sweep_schedule;
            if (!Array.isArray(s.maxdim) || !s.maxdim.length || s.maxdim.some(m => !(Number.isInteger(m) && m > 0)))
              issues.push(`COMPUTE ${at}: sweep_schedule.maxdim is not a list of bond dimensions`);
            else {
              if (c.iterations == null || s.maxdim.length < c.iterations) issues.push(`COMPUTE ${at}: sweep_schedule has ${s.maxdim.length} sweeps, iterations ${c.iterations}`);
              if ((s.variance_after || []).some(k => !(Number.isInteger(k) && k >= 1 && k <= s.maxdim.length))) issues.push(`COMPUTE ${at}: sweep_schedule.variance_after outside the run`);
            }
            if (!(s.eigensolver_applications == null || s.eigensolver_applications > 0) || !s.eigensolver_source) issues.push(`COMPUTE ${at}: sweep_schedule eigensolver setting without its source`);
            if (!s.code || !s.lattice || !["chain", "snake", "edges", "itensor-triangular", "tenpy"].includes(s.lattice.order) || !(s.lattice.site_dimension > 1))
              issues.push(`COMPUTE ${at}: sweep_schedule without code or a lattice order the FLOP model knows`);
          }
          // How the run evaluated its state (DATA.md, `evaluation`; nqs-v2): positive counts, known rules,
          // stages whose iterations add up to the row's.
          if (c.evaluation != null) {
            const ev = c.evaluation, pos = x => x == null || (typeof x === "number" && x > 0);
            for (const k of ["evaluations_per_amplitude", "proposals_per_sample", "reuse"]) if (!pos(ev[k])) issues.push(`COMPUTE ${at}: evaluation.${k} is ${ev[k]}`);
            if (!(ev.head_parameters == null || (ev.head_parameters >= 0 && (c.parameters == null || ev.head_parameters <= c.parameters)))) issues.push(`COMPUTE ${at}: evaluation.head_parameters ${ev.head_parameters}`);
            if (ev.local_energy != null && !["all", "nonzero"].includes(ev.local_energy)) issues.push(`COMPUTE ${at}: evaluation.local_energy ${ev.local_energy}`);
            if (ev.sr != null && !["dense", "onthefly_dense", "cg", "minsr", "none"].includes(ev.sr.kind)) issues.push(`COMPUTE ${at}: evaluation.sr.kind ${ev.sr.kind}`);
            if (ev.stages != null) {
              if (!Array.isArray(ev.stages) || !ev.stages.length || ev.stages.some(st => !(st.iterations > 0) || !pos(st.samples) || !pos(st.parameters) || !pos(st.evaluations_per_amplitude)))
                issues.push(`COMPUTE ${at}: evaluation.stages malformed`);
              else if (c.iterations != null && ev.stages.reduce((x, st) => x + st.iterations, 0) !== c.iterations)
                issues.push(`COMPUTE ${at}: evaluation.stages add up to ${ev.stages.reduce((x, st) => x + st.iterations, 0)} iterations, the row states ${c.iterations}`);
            }
          }
          if (c.vmc_schedule?.kind === "mvmc") {
            const v = c.vmc_schedule;
            for (const k of ["n_proc", "NVMCSample", "NSROptItrStep", "NMPTrans", "NSPGaussLeg", "n_size", "parameters_real"]) if (!(v[k] > 0) && !(k === "parameters_real" && v[k] == null)) issues.push(`COMPUTE ${at}: vmc_schedule.${k} is ${v[k]}`);
          }
          if (c.circuit_schedule != null) {
            const cs = c.circuit_schedule;
            if (!(cs.gates > 0) || !Array.isArray(cs.runs) || cs.runs.some(x => !(x.projector_terms > 0 && x.iterations > 0))) issues.push(`COMPUTE ${at}: circuit_schedule without gates or runs`);
          }
          for (const k of Object.keys(c))
            if (/normali[sz]ed|equivalent|h100_eq/i.test(k)) issues.push(`COMPUTE ${at}: normalised field ${k}; DATA.md forbids normalisation`);
        }
      }
      // A row QMBL computed itself (DATA.md, `computed_by`) must name its run: a cost run its
      // checks/cost/ run and the measured cost, a row from a check (exact, or ED with a boson
      // cutoff) its checks/ folder and the code at a commit; any other row that carries the field is
      // an issue.
      if (r.computed_by != null) {
        if (r.computed_by !== "qmbl") issues.push(`RUN ${at}: computed_by ${r.computed_by}`);
        if (r.baseline) issues.push(`RUN ${at}: both computed_by and baseline`);
        if (/^QMBL, checks\/(?!cost\/)/.test(r.reference || "") || (r.bound_type === "exact" && !/checks\/cost\//.test(r.reference || ""))) {
          if (!/^QMBL, checks\/[^\s/]+\//.test(r.reference || "")) issues.push(`RUN ${at}: check row does not name its QMBL checks/ folder`);
          if (!r.artifacts?.code || !/^[0-9a-f]{7,40}$/.test(r.artifacts?.commit || "")) issues.push(`RUN ${at}: check row without its code at a commit`);
        } else {
          if (!/checks\/cost\//.test(r.reference || "")) issues.push(`RUN ${at}: reference does not name checks/cost/`);
          const c = r.compute;
          if (!c || (c.gpu_hours == null && c.cpu_core_hours == null) || !c.device || c.scope !== "row" || !/checks\/cost\/results\//.test(c.source || ""))
            issues.push(`RUN ${at}: QMBL run without a measured compute block (hours, device, scope row, results file)`);
        }
        if (!r.verified?.reported_as) issues.push(`RUN ${at}: QMBL run without verified.reported_as`);
        const leak = leaksIn(JSON.stringify(r));
        if (leak.length) issues.push(`RUN ${at}: names the cluster (${leak.join(", ")}); public text names the hardware only`);
      }
      // `venue_type` (optional, RULES.md 8.1) is one of three values.
      if (r.venue_type != null && !["proceedings", "book_chapter", "thesis"].includes(r.venue_type))
        issues.push(`VENUE ${at}: venue_type ${r.venue_type}`);
      // `quote_shown` (optional, DATA.md) is "cell", and only on a row quoted from another paper.
      if (r.quote_shown != null && (r.quote_shown !== "cell" || !(r.verified?.secondary_of || r.provenance === "secondary")))
        issues.push(`QUOTE ${at}: quote_shown ${r.quote_shown} (the one value is "cell", on a quoted row)`);
      // `provenance` is one of four values; an unpublished row (RULES.md 8.3) names its
      // artifacts, carries QMBL's re-evaluation and the measured cost, and came through a
      // submission (DATA.md, unpublished rows).
      if (r.provenance != null && !["imported", "primary", "secondary", "unpublished"].includes(r.provenance))
        issues.push(`PROV ${at}: provenance ${r.provenance}`);
      if (r.provenance === "unpublished") {
        const a = r.artifacts || {}, re = r.verified?.reevaluated || {};
        const url = s => typeof s === "string" && /^https:\/\/\S+$/.test(s);
        // A deterministic exact solution (RULES.md 8.3, 2026-11-09): code, commit and command only,
        // re-evaluated by QMBL to the precision given; no checkpoint, log, seed or compute block. A
        // deterministic variational calculation (2026-12-16) is the same and names its subspace.
        const solution = r.sigma == null && a.checkpoint == null &&
          (r.bound_type === "exact" || (r.bound_type === "variational" && typeof a.basis === "string" && a.basis.trim() !== ""));
        if (solution) {
          if (!url(a.code) || !/^[0-9a-f]{7,40}$/.test(a.commit || "") || !a.evaluation)
            issues.push(`UNPUB ${at}: deterministic solution without code, commit and evaluation command`);
          if (typeof re.energy !== "number" || !/^\d{4}-\d{2}-\d{2}$/.test(r.verified?.checked_on || "") || !re.command || !re.agreement || !url(re.code))
            issues.push(`UNPUB ${at}: deterministic solution without QMBL's re-evaluation (energy, command, agreement, code)`);
          else if (Math.abs(r.energy - re.energy) > 1e-12 * Math.abs(r.energy))
            issues.push(`UNPUB ${at}: re-evaluated ${re.energy} differs from ${r.energy}`);
        } else if (!url(a.code) || !/^[0-9a-f]{7,40}$/.test(a.commit || "") || !url(a.checkpoint) || !/^[0-9a-f]{64}$/.test(a.checkpoint_sha256 || "") || !a.evaluation || !url(a.log))
          issues.push(`UNPUB ${at}: artifacts incomplete (code, commit, checkpoint, checkpoint_sha256, evaluation, log)`);
        if (!(r.reference || "").includes(a.commit || "\0")) issues.push(`UNPUB ${at}: reference does not name the commit`);
        if (r.peer_reviewed !== false) issues.push(`UNPUB ${at}: peer_reviewed is ${r.peer_reviewed}`);
        if (r.computed_by != null || r.baseline) issues.push(`UNPUB ${at}: also computed_by or baseline`);
        if (!solution && !r.submitted_by) issues.push(`UNPUB ${at}: no submitted_by`);
        const c = r.compute;
        if (!solution && (!c || (c.gpu_hours == null && c.cpu_core_hours == null) || !c.device)) issues.push(`UNPUB ${at}: no compute block with hours and device`);
        if (solution) {}
        else if (typeof re.energy !== "number" || !/^\d{4}-\d{2}-\d{2}$/.test(r.verified?.checked_on || "") || !re.command || re.seed == null)
          issues.push(`UNPUB ${at}: no re-evaluation (verified.checked_on, reevaluated.energy, command, seed)`);
        else if (r.sigma != null && re.sigma != null) {
          if (Math.abs(r.energy - re.energy) > 3 * Math.hypot(r.sigma, re.sigma))
            issues.push(`UNPUB ${at}: re-evaluated ${re.energy} is more than three combined error bars from ${r.energy}`);
        } else if (!re.agreement) issues.push(`UNPUB ${at}: no error bars to compare and no reevaluated.agreement`);
        const leak = leaksIn(JSON.stringify(r));
        if (leak.length) issues.push(`UNPUB ${at}: names the cluster (${leak.join(", ")}); public text names the hardware only`);
      }
      // The code behind a published row (DATA.md, "The code behind a row") carries its
      // provenance: the statement it was read from, verbatim, where, when, and the pass file.
      // An unpublished row's artifacts came with its submission and are checked above.
      if (r.artifacts?.code != null && r.provenance !== "unpublished") {
        const a = r.artifacts, f = a.read_from || {};
        if (typeof a.code !== "string" || !/^https:\/\/\S+$/.test(a.code)) issues.push(`CODE ${at}: artifacts.code ${a.code} is not an https url`);
        if (a.commit != null && !/^[0-9a-f]{7,40}$/.test(a.commit)) issues.push(`CODE ${at}: artifacts.commit ${a.commit}`);
        if (!f.quote || !f.location || !/^\d{4}-\d{2}-\d{2}$/.test(f.checked_on || "") || !f.pass || !fs.existsSync(f.pass))
          issues.push(`CODE ${at}: artifacts.code without its provenance (read_from.quote, location, checked_on, pass)`);
      }
      // The libraries the authors used carry the same provenance, and only on a row with no
      // code of its own: the code column shows one or the other, never both.
      if (r.artifacts?.libraries != null) {
        const a = r.artifacts, f = a.libraries_read_from || {};
        if (a.code != null) issues.push(`LIBRARY ${at}: artifacts.libraries on a row with artifacts.code`);
        if (!Array.isArray(a.libraries) || !a.libraries.length ||
            a.libraries.some(l => !l?.name || typeof l.name !== "string" || !/^https:\/\/\S+$/.test(l.url || "") || !(l.version === null || (typeof l.version === "string" && l.version.trim()))))
          issues.push(`LIBRARY ${at}: artifacts.libraries needs [{name, version (string or null), url (https)}]`);
        if (!f.quote || !f.location || !/^\d{4}-\d{2}-\d{2}$/.test(f.checked_on || "") || !f.pass || !fs.existsSync(f.pass))
          issues.push(`LIBRARY ${at}: artifacts.libraries without its provenance (libraries_read_from.quote, location, checked_on, pass)`);
      }
      // `submitted_by` (DATA.md): the account and the issue or pull request a row came
      // through, and, for an AI system, its name and whether a person checked the submission.
      // A verified QMBL: Open Problems entry came through a pull request there (2026-12-10).
      if (r.submitted_by != null) {
        const s = r.submitted_by;
        if (!s.account || typeof s.account !== "string") issues.push(`SUBMIT ${at}: no account`);
        if (!/^https:\/\/github\.com\/quantum-many-body-leaderboard\/(quantum-many-body-leaderboard\/(issues|pull)|open-problems\/pull)\/\d+$/.test(s.issue || ""))
          issues.push(`SUBMIT ${at}: issue ${s.issue} is not an issue or pull request of the repository or a pull request of open-problems`);
        if (s.system != null && (typeof s.system !== "string" || !s.system.trim())) issues.push(`SUBMIT ${at}: system ${s.system}`);
        if (s.system == null ? s.human_checked != null : typeof s.human_checked !== "boolean")
          issues.push(`SUBMIT ${at}: human_checked ${s.human_checked} with system ${s.system}`);
      }
      // An error bar or variance the paper does not print must say who produced it and be
      // checkable against a committed file (DATA.md, the `error_metrics` block).
      if (r.error_metrics != null) {
        const m = r.error_metrics;
        if (!["authors", "qmbl"].includes(m.measured_by)) issues.push(`ERRMET ${at}: measured_by ${m.measured_by}`);
        if (!Array.isArray(m.fields) || !m.fields.length || m.fields.some(k => r[k] == null))
          issues.push(`ERRMET ${at}: fields ${JSON.stringify(m.fields)} not all set on the row`);
        const text = m.source_file && fs.existsSync(m.source_file) ? fs.readFileSync(m.source_file, "utf8") : null;
        if (text == null) issues.push(`ERRMET ${at}: source_file ${m.source_file} missing`);
        else if (!m.reported_as || m.reported_as.split(" | ").some(s => !text.includes(s)))
          issues.push(`ERRMET ${at}: reported_as not verbatim in ${m.source_file}`);
      }
    }
    // `qmbl_ed_cost` is instance level (DATA.md): measured, reproducing a stored exact energy,
    // checkable against its committed results file, and naming the CPU, never the cluster.
    if (inst.qmbl_ed_cost != null) {
      const x = inst.qmbl_ed_cost, at = `EDCOST ${inst.instance_id}`;
      for (const k of ["core_hours", "wall_clock", "cores", "cpu", "energy", "reproduces", "sector", "lanczos_steps", "code", "results_file", "commit"])
        if (x[k] == null) issues.push(`${at}: no ${k}`);
      if (!(x.core_hours > 0)) issues.push(`${at}: core_hours ${x.core_hours}`);
      if (!inst.rows.some(r => r.bound_type === "exact" && r.energy === x.reproduces?.energy)) issues.push(`${at}: reproduces no exact row`);
      if (x.results_file && !fs.existsSync(x.results_file)) issues.push(`${at}: results file ${x.results_file} missing`);
      const leak = leaksIn(JSON.stringify(x));
      if (leak.length) issues.push(`${at}: names the cluster (${leak.join(", ")}); public text names the hardware only`);
    }
    // `coverage` is instance level: when its literature was last checked and by what.
    // A check that found nothing counts the same as one that added a row, so `found: 0` is
    // valid; an instance page needs it in order not to read as authoritative.
    if (inst.coverage != null) {
      if (!Array.isArray(inst.coverage)) issues.push(`COVERAGE ${inst.instance_id}: not an array`);
      else for (const [j, c] of inst.coverage.entries()) {
        checkedCov++;
        const at = `${inst.instance_id}.coverage[${j}]`;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checked_on || "")) issues.push(`COVERAGE ${at}: checked_on ${c.checked_on}`);
        if (!c.method) issues.push(`COVERAGE ${at}: no method`);
        if (!Number.isInteger(c.found) || c.found < 0) issues.push(`COVERAGE ${at}: found ${c.found}`);
        if (!Array.isArray(c.screened) && !Number.isInteger(c.screened_count))
          issues.push(`COVERAGE ${at}: neither a screened list nor a screened_count`);
      }
    }
    // `spectrum` is instance level (DATA.md): the minimum of every symmetry sector but the
    // ground state's, each the complete row it was. Beside a ground-state row, exact, naming a
    // sector that is not the ground state's, and no lower than the ground state, which is the
    // minimum over all sectors (tolerated as in the bound check above).
    if (inst.spectrum != null) {
      const gs = inst.rows.filter(groundStateExact);
      if (!Array.isArray(inst.spectrum)) issues.push(`SPECTRUM ${inst.instance_id}: not an array`);
      else {
        if (!gs.length) issues.push(`SPECTRUM ${inst.instance_id}: no ground-state row beside the spectrum`);
        for (const [j, s] of inst.spectrum.entries()) {
          checkedS++;
          const at = `${inst.instance_id}.spectrum[${j}]`;
          if (s.bound_type !== "exact") issues.push(`SPECTRUM ${at}: bound_type ${s.bound_type}`);
          if (!s.sector) issues.push(`SPECTRUM ${at}: no sector`);
          else if (groundStateExact(s)) issues.push(`SPECTRUM ${at}: sector ${s.sector} is the ground state's, which is a row`);
          if (typeof s.energy !== "number" || !s.reference) issues.push(`SPECTRUM ${at}: no energy or no reference`);
          for (const g of gs) {
            if (!(s.energy < g.energy)) continue;
            const gap = g.energy - s.energy, rel = gap / Math.abs(g.energy);
            const refSigma = stochasticExact(g) ? g.sigma : null;
            const sigma = s.sigma != null || refSigma != null ? Math.hypot(s.sigma ?? 0, refSigma ?? 0) : null;
            ((sigma != null ? gap > 3 * sigma : rel > 1e-8) ? issues : rounding).push(
              `SPECTRUM ${at}: sector ${s.sector} at ${s.energy}, below the ground state ${g.energy} (rel ${rel.toExponential(1)})`);
          }
        }
      }
    }
  }
}
// The TFIsing unit convention, checked against the exact solution.
//
// The transverse-field Ising chain is exactly solvable, so the stored number can be derived.
// H = -sum s^z s^z - h sum s^x with PBC has ground state -sum_k 2 sqrt(h^2 - 2h cos k + 1)
// over the antiperiodic momenta k = pi(2n+1)/N. A mismatch with the stored `exact` rows means
// the convention or the reference data has changed. The per-site divisor is N (Pauli
// convention); the Heisenberg models use 4N.
const tfisingExactPBC = (N, h) => {
  let E = 0;
  for (let n = 0; n < N / 2; n++) {
    const k = Math.PI * (2 * n + 1) / N;
    E -= 2 * Math.sqrt(h * h - 2 * h * Math.cos(k) + 1);
  }
  return E;
};
let checkedT = 0;
for (const f of fs.readdirSync(path.join("data", "TFIsing"))) {
  const inst = JSON.parse(fs.readFileSync(path.join("data", "TFIsing", f), "utf8"));
  if (inst.lattice !== "chain" || inst.boundary !== "P") continue;
  const ex = inst.rows.find(r => r.bound_type === "exact");
  if (!ex) continue;
  checkedT++;
  const want = tfisingExactPBC(inst.n_sites, inst.params.h);
  if (Math.abs(ex.energy - want) > 1e-9 * Math.abs(want))
    issues.push(`TFCONV ${inst.instance_id}: exact row ${ex.energy}, free-fermion ${want}`);
  if (perSiteDivisor(inst) !== inst.n_sites)
    issues.push(`TFCONV ${inst.instance_id}: perSiteDivisor ${perSiteDivisor(inst)}, expected ${inst.n_sites} (Pauli convention)`);
}

// Atoms and molecules (RULES.md 13.1): the id's charge and sector against the electrons, the nuclei against the
// geometry, a diatomic's R and a hashed label against the stored positions. A pseudopotential instance holds
// the valence electrons only, so its count is checked to lie below the all-electron one.
const Z = Object.fromEntries("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr".split(" ").map((e, k) => [e, k + 1]));
let checkedM = 0;
for (const m of ["Atom", "Molecule"]) {
  if (!fs.existsSync(path.join("data", m))) continue;
  for (const f of fs.readdirSync(path.join("data", m))) {
    const inst = JSON.parse(fs.readFileSync(path.join("data", m, f), "utf8")), p = inst.params, id = inst.instance_id;
    checkedM++;
    const k = id.match(/^(?:Atom|Molecule)\/(.+?)_q(-?\d+)_s(-?\d+)_([a-z0-9]+)((?:_[a-z0-9]+)*)$/);
    if (!k) { issues.push(`MOLID ${id}: id does not parse (RULES.md 13.1)`); continue; }
    const [, head, q, sz, , variants] = k, nuclei = m === "Atom" ? [{ el: p.element, r: [0, 0, 0] }] : p.geometry;
    if (p.N_up - p.N_dn !== +sz || p.charge !== +q) issues.push(`MOLID ${id}: N_up - N_dn = ${p.N_up - p.N_dn}, charge ${p.charge}`);
    if (inst.n_electrons !== p.N_up + p.N_dn) issues.push(`MOLID ${id}: n_electrons ${inst.n_electrons} is not N_up + N_dn`);
    const all = nuclei.reduce((a, n) => a + Z[n.el], 0) - +q, ecp = variants && !/^_fc\d*$/.test(variants);
    if (ecp ? inst.n_electrons >= all : inst.n_electrons !== all) issues.push(`MOLID ${id}: ${inst.n_electrons} electrons, the nuclei and charge give ${all}${ecp ? " (a pseudopotential removes core electrons)" : ""}`);
    if (inst.n_sites !== nuclei.length) issues.push(`MOLID ${id}: n_sites ${inst.n_sites}, ${nuclei.length} nuclei`);
    if (m !== "Molecule") continue;
    const dist = (a, b) => Math.hypot(a.r[0] - b.r[0], a.r[1] - b.r[1], a.r[2] - b.r[2]);
    const label = head.slice(head.indexOf("-") + 1);
    if (/^R[\d.]+$/.test(label)) {
      if (nuclei.length !== 2) issues.push(`MOLID ${id}: an R label on ${nuclei.length} nuclei`);
      else if (Math.abs(dist(nuclei[0], nuclei[1]) - +label.slice(1)) > 1e-4) issues.push(`MOLID ${id}: R ${label.slice(1)}, the positions give ${dist(nuclei[0], nuclei[1])}`);
    } else if (nuclei.length === 2) issues.push(`MOLID ${id}: a diatomic is labelled by R (RULES.md 13.1)`);
    else if (/^g[0-9a-f]{6}$/.test(label)) {
      const pairs = [];
      for (let i = 0; i < nuclei.length; i++) for (let j = i + 1; j < nuclei.length; j++) pairs.push(`${[nuclei[i].el, nuclei[j].el].sort().join("-")}:${dist(nuclei[i], nuclei[j]).toFixed(4)}`);
      const h = crypto.createHash("sha256").update(pairs.sort().join(";")).digest("hex").slice(0, 6);
      if (h !== label.slice(1)) issues.push(`MOLID ${id}: label g${label.slice(1)}, the positions hash to g${h}`);
    }
  }
}
console.log(`atoms and molecules checked: ${checkedM}`);

// Solids (RULES.md 13.1, 2026-11-29): the id against the params; the cubic cell's volume against
// N (4π/3) rs³; every nucleus's nearest neighbours under the periodic images against the named
// structure (count and distance), so the stored positions are the structure the id names.
const SHELL = { sc: [6, 1], bcc: [8, Math.sqrt(3) / 2], fcc: [12, Math.SQRT1_2], diamond: [4, Math.sqrt(3) / 4] };
const PER_CELL = { sc: 1, bcc: 2, fcc: 4, diamond: 8 };
const SHIFTS = [-1, 0, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(z => [x, y, z])));
let checkedSolid = 0;
if (fs.existsSync(path.join("data", "Solid"))) for (const f of fs.readdirSync(path.join("data", "Solid"))) {
  const inst = JSON.parse(fs.readFileSync(path.join("data", "Solid", f), "utf8")), p = inst.params, id = inst.instance_id;
  checkedSolid++;
  const k = id.match(/^Solid\/([A-Za-z0-9]+)-([a-z0-9]+)-(\d+)x(\d+)x(\d+)_(\d+)_P_rs([\d.]+)_([a-z0-9]+)((?:_[a-z0-9]+)*)$/);
  if (!k) { issues.push(`SOLIDID ${id}: id does not parse (RULES.md 13.1)`); continue; }
  const [, formula, structure, k1, k2, k3, n, rs, basis, rest] = k;
  if (formula !== "H" || !SHELL[structure]) { issues.push(`SOLIDID ${id}: only hydrogen in sc, bcc, fcc or diamond is checked so far`); continue; }
  if (p.formula !== formula || p.structure !== structure || inst.lattice !== structure || p.supercell !== `${k1}x${k2}x${k3}` || String(p.rs) !== rs || p.basis !== basis
    || inst.n_sites !== +n || inst.boundary !== "P" || (rest && rest !== `_tw${p.twist}`) || (!rest && p.twist !== "Gamma"))
    issues.push(`SOLIDID ${id}: params ${JSON.stringify({ ...p, geometry: undefined, cell: undefined })}`);
  if (+k1 * +k2 * +k3 * PER_CELL[structure] !== +n || p.geometry.length !== +n) issues.push(`SOLIDID ${id}: ${k1}x${k2}x${k3} ${structure} cells hold ${+k1 * +k2 * +k3 * PER_CELL[structure]} atoms, ${p.geometry.length} stored`);
  if (inst.n_electrons !== +n || p.N_up + p.N_dn !== +n) issues.push(`SOLIDID ${id}: ${inst.n_electrons} electrons, N_up + N_dn = ${p.N_up + p.N_dn}, ${n} protons`);
  const [A, B, C] = p.cell, L = A[0];
  if (!(k1 === k2 && k2 === k3) || A[1] || A[2] || B[0] || B[2] || C[0] || C[1] || B[1] !== L || C[2] !== L) { issues.push(`SOLIDID ${id}: only cubic cells are checked so far`); continue; }
  const want = Math.cbrt(4 * Math.PI * +n / 3) * +rs;
  if (Math.abs(L - want) > 1e-9 * want) issues.push(`SOLIDID ${id}: cell side ${L}, N (4π/3) rs³ gives ${want}`);
  const [count, frac] = SHELL[structure], d0 = frac * L / +k1, bad = [];
  for (const [i, a] of p.geometry.entries()) {
    let m = 0, min = Infinity;
    // Every image within one cell of the box, so a neighbour that is its own image (2 x 2 x 2 sc) counts twice.
    for (const b of p.geometry) for (const s of SHIFTS) {
      const d = Math.hypot(...[0, 1, 2].map(x => { const t = (a.r[x] - b.r[x]) / L; return (t - Math.round(t) + s[x]) * L; }));
      if (d > 1e-9) { if (d < min - 1e-9) { min = d; m = 1; } else if (Math.abs(d - min) <= 1e-9) m++; }
    }
    if (a.el !== "H" || m !== count || Math.abs(min - d0) > 1e-6) bad.push(`${i} (${m} at ${min})`);
  }
  if (bad.length) issues.push(`SOLIDID ${id}: nuclei without ${count} nearest neighbours at ${d0}: ${bad.slice(0, 3).join(", ")}`);
}
console.log(`solids checked: ${checkedSolid}`);

// Holstein and Hubbard-Holstein (RULES.md 2.1, 2026-11-16): the id against the params, and every
// `converted` row names what it was converted from (DATA.md).
let checkedH = 0;
const fmtP = x => String(+(+x).toPrecision(6));
for (const m of ["Holstein", "HubbardHolstein"]) {
  if (!fs.existsSync(path.join("data", m))) continue;
  for (const f of fs.readdirSync(path.join("data", m))) {
    const inst = JSON.parse(fs.readFileSync(path.join("data", m, f), "utf8")), p = inst.params, id = inst.instance_id;
    checkedH++;
    const k = m === "Holstein" ? id.match(/^Holstein\/(.+)_(\d+)_([A-Z]+)_([fe])(\d+)_w([-\d.e]+)_g([-\d.e]+)$/)
      : id.match(/^HubbardHolstein\/(.+)_(\d+)_([A-Z]+)_(e)(\d+)_U([-\d.e]+)_w([-\d.e]+)_g([-\d.e]+)$/);
    if (!k) { issues.push(`HOLID ${id}: id does not parse (RULES.md 2.1)`); continue; }
    const [, lat, n, b, kind, ne] = k, [U, w, g] = m === "Holstein" ? [null, k[6], k[7]] : [k[6], k[7], k[8]];
    if (inst.lattice !== lat || inst.n_sites !== +n || inst.boundary !== b) issues.push(`HOLID ${id}: lattice, n_sites, boundary ${inst.lattice} ${inst.n_sites} ${inst.boundary}`);
    if (p.t !== 1 || fmtP(p.w) !== w || fmtP(p.g) !== g || (U != null && fmtP(p.U) !== U)) issues.push(`HOLID ${id}: params ${JSON.stringify(p)}`);
    if ((kind === "f") !== (p.spinless === true)) issues.push(`HOLID ${id}: spinless ${p.spinless} for ${kind}${ne}`);
    if (expectedDof(inst) !== +ne) issues.push(`HOLID ${id}: ${expectedDof(inst)} electrons in params, ${ne} in the id`);
    if (kind === "e" && p.N_up - p.N_dn !== +ne % 2) issues.push(`HOLID ${id}: N_up ${p.N_up}, N_dn ${p.N_dn}`);
    if (kind === "e" && +ne === 1) issues.push(`HOLID ${id}: one electron is a spinless instance (f1)`);
    for (const [i, r] of inst.rows.entries()) if (r.converted && (typeof r.converted.shift !== "number" || !r.converted.from || !r.converted.note))
      issues.push(`HOLCONV ${id}[${i}]: converted without from, shift and note (DATA.md)`);
  }
}
console.log(`Holstein and Hubbard-Holstein instances checked: ${checkedH}`);

// Bose-Hubbard (RULES.md 2.1, 2026-11-11): the id against the params.
let checkedB = 0;
if (fs.existsSync(path.join("data", "BoseHubbard"))) for (const f of fs.readdirSync(path.join("data", "BoseHubbard"))) {
  const inst = JSON.parse(fs.readFileSync(path.join("data", "BoseHubbard", f), "utf8")), p = inst.params, id = inst.instance_id;
  checkedB++;
  const k = id.match(/^BoseHubbard\/(.+)_(\d+)_([A-Z]+)_b(\d+)_U([-\d.e]+)$/);
  if (!k) { issues.push(`BHID ${id}: id does not parse (RULES.md 2.1)`); continue; }
  const [, lat, n, b, nb, U] = k;
  if (inst.lattice !== lat || inst.n_sites !== +n || inst.boundary !== b) issues.push(`BHID ${id}: lattice, n_sites, boundary ${inst.lattice} ${inst.n_sites} ${inst.boundary}`);
  if (p.t !== 1 || p.N_b !== +nb || fmtP(p.U) !== U) issues.push(`BHID ${id}: params ${JSON.stringify(p)}`);
}
console.log(`Bose-Hubbard instances checked: ${checkedB}`);

// Two-dimensional quantum dots (RULES.md 16): the id against the params, and the closed-form
// two-electron energies. With N_up = N_dn = 1 the centre of mass separates (energy ω) and the
// relative motion, -∇² + ω²r²/4 + 1/r, has polynomial solutions where its series terminates:
// ω = 1 gives E = 3 and ω = 1/6 gives E = 2/3 (M. Taut, J. Phys. A 27, 1045 (1994)). An exact row
// there must carry that energy.
const QDOT_CLOSED = [[1, 3], [1 / 6, 2 / 3]];
let checkedQ = 0;
if (fs.existsSync(path.join("data", "QDot2D"))) for (const f of fs.readdirSync(path.join("data", "QDot2D"))) {
  const inst = JSON.parse(fs.readFileSync(path.join("data", "QDot2D", f), "utf8")), p = inst.params, id = inst.instance_id;
  checkedQ++;
  const k = id.match(/^QDot2D\/harmonic_(\d+)_O_(\d+)_(\d+)_w([\d.e-]+)$/);
  if (!k) { issues.push(`QDID ${id}: id does not parse (RULES.md 16.1)`); continue; }
  const [, n, up, dn, w] = k;
  if (inst.lattice !== "harmonic" || inst.n_sites !== +n || inst.boundary !== "O" || +up + +dn !== +n) issues.push(`QDID ${id}: lattice, n_sites, boundary ${inst.lattice} ${inst.n_sites} ${inst.boundary}`);
  // ω in the id: 6 significant digits, trailing zeros dropped (RULES.md 16.1, 2026-11-29).
  if (p.N_up !== +up || p.N_dn !== +dn || w !== String(+(+p.omega).toPrecision(6))) issues.push(`QDID ${id}: params ${JSON.stringify(p)}`);
  const closed = p.N_up === 1 && p.N_dn === 1 ? QDOT_CLOSED.find(([om]) => Math.abs(p.omega - om) < 1e-12)?.[1] : null;
  for (const r of inst.rows) if (closed != null && r.bound_type === "exact" && Math.abs(r.energy - closed) > Math.max(r.sigma ?? 0, 5e-6 * closed))
    issues.push(`QDOT2 ${id}: exact row ${r.energy} is not the closed-form ${closed} ("${r.method}")`);
}
console.log(`2D quantum-dot instances checked: ${checkedQ}`);

console.log(`rows=${rows}  dof_checked=${checkedD}  einf_checked=${checkedE}  vscore_checked=${checkedV}  tfising_exact_checked=${checkedT}`);
console.log(`compute_blocks=${checkedC}  coverage_entries=${checkedCov}  spectrum_entries=${checkedS}`);
console.log(`automatic below-exact flags (RULES.md 6.2; listed, not issues): ${belowExact.length}${belowExact.length ? "\n  " + belowExact.join("\n  ") : ""}`);
console.log(`tolerated bound violations (within 3 sigma, or rel < 1e-8 or within the printed digits where neither states one, or ruled: flagged below-exact, or a flag was lifted; ignored): ${rounding.length}`);
console.log(issues.length ? `\n${issues.length} ISSUES:\n` + issues.slice(0, 25).join("\n") : "\nall checks pass");
