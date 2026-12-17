#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/emit.mjs | tail -n +2
node scripts/add_stored_rows.mjs
node scripts/add_exact_rows.mjs
node scripts/add_allresults_rows.mjs
# Track 3 (RULES.md 13): the hydrogen chains and sheets of passes/track3/.
node scripts/add_track3_rows.mjs
node scripts/add_repo_data_rows.mjs
node scripts/add_cost_runs.mjs
node scripts/add_error_metrics.mjs
node scripts/add_compute.mjs
node scripts/add_coverage.mjs
# After every script that attaches by VarBench's instance names; everything below uses the new ones.
node scripts/apply_relabels.mjs
node scripts/apply_defects.mjs
node scripts/apply_removals.mjs
node scripts/apply_corrections.mjs
# Verified entries of QMBL: Open Problems (RULES.md 8.3), on the final instance ids; written by
# scripts/import_open_problems.mjs.
node scripts/add_stored_rows.mjs passes/open-problems
# Unpublished rows that came through an issue rather than QMBL: Open Problems (RULES.md 8.3).
node scripts/add_stored_rows.mjs passes/unpublished
# After every script that matches rows by their published method string.
node scripts/apply_method_names.mjs
# The rows are final: a sector minimum other than the ground state's leaves them for the
# instance's `spectrum` (DATA.md), taking whatever the overlays wrote on it.
node scripts/apply_spectrum.mjs
# The code behind a row, matched on the final instance ids, energies and references.
node scripts/add_code_links.mjs
# For a row with no code of its own, the libraries its source says the authors used.
node scripts/add_libraries.mjs
# Instance-level, after the names are final: the exact row a QMBL ED run reproduced is matched by its published string.
node scripts/add_ed_cost.mjs
# Instance-level: the cluster of instances no family script creates.
node scripts/add_clusters.mjs
# Instance-level: a fact the single source of an instance's rows does not print (RULES.md 8).
node scripts/not_printed.mjs
node scripts/validate.mjs
# QMBL's cost runs leave the table for data/_cost_runs.json; pareto.mjs still draws them.
node scripts/split_cost_runs.mjs
# QMBL's own exact rows leave the table for data/_checks.json, after the validator has used them.
node scripts/split_qmbl_checks.mjs
# Track 4, the thermodynamic limit (RULES.md 14): tdl/ is rebuilt from its pass files and checked.
node scripts/add_tdl_rows.mjs
node scripts/validate_tdl.mjs
# The citation cache (sources/openalex.json) for papers the rows cite and it lacks; without an
# entry the source cell prints the bare identifier. Fetches only the missing ones; offline it
# warns and the build goes on with the cache as it is.
node scripts/enrich_sources.mjs | tail -n 1 || echo "enrich_sources: fetch failed, citation cache not refreshed" >&2
# Last, and in this order: the summary counts the final tree, and the README table is
# generated from it. Neither is ever hand-edited.
node scripts/summary.mjs > /dev/null
node scripts/readme_table.mjs
node scripts/figures.mjs
node scripts/size_accuracy.mjs
node scripts/pareto.mjs
node scripts/logo.mjs
# Generated output, gitignored. Built here too so a site that no longer renders the data
# fails locally rather than in the Pages workflow.
node scripts/site.mjs
