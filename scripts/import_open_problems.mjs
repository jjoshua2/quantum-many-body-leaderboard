// Verified entries of QMBL: Open Problems as rows (RULES.md 8.3, 2026-12-10): writes
// passes/open-problems/rows.json, which build.sh appends (add_stored_rows.mjs passes/open-problems)
// after the instance ids are final.
//
//   node scripts/import_open_problems.mjs     (maintainer step 5 of open-problems, after the merge)
//
// Reads results/<model>/<instance>/<entry>.json and the entry's metadata.yaml from a checkout of
// quantum-many-body-leaderboard/open-problems beside this one or at OPEN_PROBLEMS_DIR, and asks
// GitHub (gh) who opened each pull request. An entry becomes a row when its re-measurement
// verified it and raised no flag, and QMBL holds a copy of its checkpoint (links.checkpoint_copy).
// The row carries the entrant's own energy and error bar, as every row carries its authors' (2026-12-11);
// QMBL's combined re-measurement, which admitted it (the submitted value lies no more than 2.5
// combined error bars below it), is verified.reevaluated.
// Its published method string is the entry's system: map a new one in method_names.mjs. The file
// is rewritten whole, so an entry removed from results/ leaves the table on the next build.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { perSiteDivisor } from "./units.mjs";

const OP = path.resolve(process.env.OPEN_PROBLEMS_DIR || fileURLToPath(new URL("../../open-problems/", import.meta.url)));
const OP_REPO = "quantum-many-body-leaderboard/open-problems";
const OUT = "passes/open-problems/rows.json";
const { parseYaml } = await import(pathToFileURL(path.join(OP, "scripts/validate.mjs")).href);

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(path.join(OP, "results")).filter(f => f.endsWith(".json")).sort();
const byInstance = new Map(), skipped = [];
const sig = (x, s) => s == null ? `${x}` : `${x} +/- ${s}`;
// The measurement with the verifier's second sampler and local-energy code (maintainer/add_second.mjs).
const second = m => !m ? "" : ` Second measurement (${m.verifier}, second sampler, ${m.measured}): ${sig(m.energy_per_site, m.sigma_per_site)} ` +
  `(seed ${m.seed}, ${m.n_samples} samples) per site, ${m.agreement_sigmas} combined error bars from the measurement with seed ${m.paired_with_seed}; ` +
  (m.claim_ready ? "ready for a public claim." : `not ready for a public claim: ${m.problems.join("; ")}.`) +
  (m.earlier ?? []).map(x => ` It replaces ${sig(x.energy_per_site, x.sigma_per_site)} (seed ${x.seed}, ${x.n_samples} samples, ${x.measured}), ` +
    `${x.agreement_sigmas} combined error bars from the measurement with seed ${x.paired_with_seed}.`).join("");

for (const file of files) {
  const e = JSON.parse(fs.readFileSync(file, "utf8"));
  const why = !e.verified ? "not verified" : e.flags?.length ? `flagged: ${e.flags.join("; ")}` : !e.links?.checkpoint_copy ? "no checkpoint copy" : null;
  if (why) { skipped.push(`${e.entry}: ${why}`); continue; }
  const p = `data/${e.instance_id}.json`;
  if (!fs.existsSync(p)) throw new Error(`${e.entry}: no instance ${e.instance_id} in data/`);
  const inst = JSON.parse(fs.readFileSync(p, "utf8"));
  const div = perSiteDivisor(inst) ?? 1;
  const meta = parseYaml(fs.readFileSync(path.join(OP, e.entry, "metadata.yaml"), "utf8"));
  const s = meta.state;
  const m = s.code_url.match(/^(https:\/\/github\.com\/[^/]+\/[^/]+)\/tree\/([0-9a-f]{7,40})$/);
  if (!m) throw new Error(`${e.entry}: code_url ${s.code_url} is not https://github.com/<owner>/<repo>/tree/<commit>`);
  const [, code, commit] = m;
  const log = fs.readdirSync(path.join(OP, e.entry)).find(f => f === "log.txt" || f.endsWith(".log"));
  const pr = Number(e.links.pr?.match(/\/pull\/(\d+)$/)?.[1]);
  if (!pr) throw new Error(`${e.entry}: no pull request link`);
  const account = execFileSync("gh", ["pr", "view", String(pr), "--repo", OP_REPO, "--json", "author", "--jq", ".author.login"], { encoding: "utf8" }).trim();
  const spec = s.framework === "flax" ? s.entry_point : `${s.framework}:${s.entry_point}`;
  const command = `python op_verify.py score --instance-file ${e.instance_id.split("/")[1]}.json --state ${spec}${s.kernel ? ` --kernel ${s.kernel}` : ""} --seed <seed> (open-problems maintainer/remeasure.sh, twice)`;
  const total = x => x == null ? null : +(x * div).toPrecision(12);
  const ms = e.measurements ?? [];
  const row = {
    energy: total(e.energy_per_site), sigma: total(e.sigma_per_site),
    energy_variance: null, dof: null, einf: null, v_score: null,
    method: e.system, method_detail: "", method_as_published: e.system,
    bound_type: "variational",
    bound_type_reason: "variational state, its energy measured by QMBL's verifier (RULES.md 8.3, QMBL: Open Problems)",
    reference: `${e.team}, ${code} @ ${commit.slice(0, 7)}, QMBL: Open Problems entry ${path.basename(e.entry)} (unpublished, ${e.links.pr})`,
    peer_reviewed: false,
    source: `open-problems:${e.entry}`,
    provenance: "unpublished",
    submitted_by: { account, issue: e.links.pr, system: e.ai_model ? `${e.ai_model}${e.harness ? ` (${e.harness})` : ""}` : null, human_checked: e.ai_involvement !== "ai" },
    artifacts: {
      code, commit: commit.slice(0, 7),
      checkpoint: e.links.checkpoint, checkpoint_copy: e.links.checkpoint_copy,
      checkpoint_sha256: s.checkpoint_sha256.toLowerCase(),
      evaluation: command,
      log: `https://github.com/${OP_REPO}/blob/main/${e.entry}/${log}`,
      licence: e.licence ?? null,
    },
    verified: {
      checked_on: e.measured,
      method: "re-measured twice by QMBL with new seeds, the submitted code in a sandbox without network (RULES.md 8.3 and 8.4; QMBL: Open Problems, maintainer/remeasure.sh); the row carries the submitted value",
      reported_as: `${sig(e.energy_per_site, e.sigma_per_site)} per site, as submitted (metadata.yaml)`,
      note: `${e.verifier}; measurements ${ms.map(x => `${sig(x.energy_per_site, x.sigma_per_site)} (seed ${x.seed}, ${x.n_samples} samples)`).join(" and ")} per site, combined ${sig(e.remeasured.energy_per_site, e.remeasured.sigma_per_site)}, ${e.remeasured.agreement_sigmas} combined error bars from the submitted value.${second(e.second_measurement)}`,
      secondary_of: null,
      reevaluated: {
        energy: total(e.remeasured.energy_per_site), sigma: total(e.remeasured.sigma_per_site), seed: ms.map(x => x.seed),
        command, verifier: e.verifier,
        gpu_hours: ms.length ? +(ms.reduce((t, x) => t + (x.wall_s ?? 0), 0) / 3600).toFixed(2) : null,
      },
    },
    compute: {
      parameters: null, gpu_hours: e.compute?.gpu_hours ?? null, cpu_core_hours: e.compute?.cpu_core_hours ?? null,
      device: e.compute?.hardware ?? null, n_devices: null, samples: meta.samples ?? null, wall_clock: null,
      bond_dimension: null, iterations: null,
      reported_as: e.compute?.notes ?? null,
      source: `${e.entry}/metadata.yaml (compute), QMBL: Open Problems`,
      scope: "row", confidence: "high",
    },
  };
  if (!byInstance.has(e.instance_id)) byInstance.set(e.instance_id, []);
  byInstance.get(e.instance_id).push(row);
}

const pass = {
  about: `Verified entries of QMBL: Open Problems (github.com/${OP_REPO}, results/), one row per entry, written by scripts/import_open_problems.mjs; energies in the instance's stored convention (per-site value x perSiteDivisor).`,
  instances: [...byInstance].map(([instance_id, rows]) => ({ instance_id, rows })),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(pass, null, 1) + "\n");
const n = pass.instances.reduce((t, i) => t + i.rows.length, 0);
console.log(`${OUT}: ${n} row${n === 1 ? "" : "s"} on ${pass.instances.length} instance${pass.instances.length === 1 ? "" : "s"}` +
  (skipped.length ? `; not imported:\n- ${skipped.join("\n- ")}` : ""));
