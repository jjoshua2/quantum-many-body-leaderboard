# Literature sweep: method

How published energies get into QMBL: papers are found, their text is committed, the numbers
are read from that text, written to a pass file, and the build converts and appends them.
What counts as a row, and which version of a paper is the source of record, is in
[RULES.md](RULES.md): instances in [§2](RULES.md#2-instances), `bound_type` in
[§4](RULES.md#4-bound_type), provenance and the journal version in
[§8](RULES.md#8-provenance), the electron gas in
[§12](RULES.md#12-track-2-the-homogeneous-electron-gas).

## 1. Finding papers

All tools are run by hand from the repository root. None is part of the build, and none
writes to `data/`.

- `scripts/sweep_search.mjs` runs keyword queries against arXiv and writes
  `sweep-candidates.tsv` and a per-query audit, `sweep-queries.tsv`.
  - It pages until it reaches the date floor (`--since`, default 2019-01-01).
  - A page cap that binds (`--max-pages`, default 40) is reported as TRUNCATED with the hit
    count it did not read. Raise `--max-pages` for those queries.
  - A failed request is a hard error: it is named in `sweep-queries.tsv`, printed, and the
    exit code is non-zero.
  - New candidates are merged into the existing file; `--fresh` replaces it.
  - The arXiv API and the arxiv.org search page are rate-limited separately. `--via auto`
    (the default) uses the API and falls back to the search page. The search page has no
    operator grouping, so each `A AND (B OR C)` query is expanded into flat AND queries.
- `scripts/harvest_refs.mjs <seed ids>` reads the bibliographies of seed papers and writes
  `sweep-refs.tsv`. Comparison tables and reviews cite results that keyword search misses.
- `scripts/cited_by.mjs --seed <arxiv-id|doi>` lists the papers citing a seed, from OpenAlex
  and Semantic Scholar merged, into `sweep-cites-<tag>.tsv`. A failed request is a hard
  error, so an outage cannot read as "no citing papers". This is how an instance that one
  paper defined is screened for later work.
- `scripts/scan_fulltext.mjs` scores the candidates on their full text and caches the arXiv
  HTML under `sources/`; it writes `sweep-fulltext.tsv`.
- `scripts/extract_claims.mjs` and `scripts/triage_claims.mjs` find sentences that claim a
  record ("state of the art", "lowest energy") and drop those that cannot map to a finite
  instance. They miss papers that print a table without such a sentence; the table harvest
  below does not.

These outputs are working files: they are gitignored and not read by the build.

## 2. Source text

A number is read from the paper's text as committed under `sources/`, never from an LLM
summary of a table.

- arXiv HTML is cached by `scan_fulltext.mjs`. arXiv has no HTML for most papers before
  about December 2023.
- `scripts/fetch_pdfs.mjs <arxiv-id> ...` downloads the PDF and extracts its text with pypdf
  into `sources/<id>.txt`. The text is committed; the PDF is gitignored. Layout mode keeps
  column positions and tells a minus sign from a missing entry; it is used unless it comes
  back much shorter than the default mode. The mode used is recorded in
  `sources/_extraction.tsv`.
- A journal version, a supplement or an authors' data file is committed under `sources/`
  the same way, with its origin in the file name.

## 3. Harvesting and matching tables

- `scripts/harvest_tables.mjs` takes every energy cell out of every data table in
  `sources/`, from the HTML table cells and from the pypdf layout text, and writes
  `sweep-tables.tsv`.
  - Zero-width characters and mathematical bold digits are normalised before parsing.
  - In layout text a dash is a minus sign before a digit and a missing entry otherwise.
  - Column alignment in PDF tables: a row with as many energies as header cells fixes one
    column offset per table, which is applied to the rows with missing entries.
- `scripts/match_tables.mjs` maps cells onto instances and ranks what is worth reading. It
  writes no row. With `--all` it keeps every cell and bands it against the instance:
  SUB-EXACT (below the exact energy), BEATS (below the record), FILLS (within 1% above it),
  WEAKER. `--tsv <file>` writes the worklist.
  - A cell that misses only by a unit convention is kept, with the factor named: 4 for Pauli
    against S·S, N for a total against a per-site energy.
  - Size: `harvest_tables.mjs` reads a bare integer alone in a row label as a linear size;
    on a chain the linear size is the site count; `L x W` matches in either order.
  - Boundary conditions must agree.
  - Couplings must agree: J2, V, h, the Hubbard filling and t′. A coupling is taken from the
    column header first, then the row label, then the caption, and one known only from the
    caption is marked as such. `alpha` is not read as a coupling (in NQS papers it is the
    hidden-unit density).
  - Papers rejected as a whole are listed in `REJECTED` in the script and counted, not
    matched. See [Rejected papers](#rejected-papers).
  - Values the instance already carries are removed.

Most papers state the lattice size in the caption or the body, not in the table, so many
papers have no cell with a size. Those are read by a person or an agent from the text.

## 4. Reading

The matcher only says which paper to open. Readers then go paper by paper through the
committed text and take every finite-size ground-state energy the paper prints on an
instance QMBL carries or should carry, not only records.

- **Convention check.** Before a paper's rows are written, a value it prints is compared with
  one QMBL already carries: its exact-diagonalization column against the stored exact rows,
  or, for the electron gas, its Hartree-Fock energy against QMBL's own (`checks/heg-hf/`).
  The check fixes the unit, the normalisation, the cell and the meaning of the coupling
  labels together.
- **Geometry.** The evidence names the lattice dimensions, not only the site count: an 8x32
  cylinder and the 16x16 torus both have 256 sites.
- **Error bars.** Sigma is parsed from the printed string: `(7)` is seven units of the last
  printed digit. A superscript citation next to the last digits is not part of the number.
- **Quoted numbers.** A number the paper quotes from another paper is read in that primary
  and is `secondary` only where the primary cannot be read ([RULES.md §8](RULES.md#8-provenance)).
  A rounded quote of an exact value is that value, not a new row.
- **Thermodynamic-limit values** (iPEPS, extrapolations to infinite size or ξ → ∞) are not
  rows on a finite instance ([RULES.md §2](RULES.md#2-instances)).
- **Method strings are data.** A method string decides whether a row counts as sampled or
  deterministic ([DATA.md](DATA.md#sampled-or-deterministic-sampled)), so it is copied as
  printed.
- **Second reading.** Every row that would take a record, sits below an exact energy, or was
  filed with low confidence is read a second time by a separate reader who tries to refute
  it.

## 5. Pass files

A pass is one reading of a set of papers. Its rows are data in one file under `passes/`,
applied by the build in date order:

| file | applied by | contents |
|---|---|---|
| `passes/rows/sweep-rows-YYYY-MM-DD[-label].json` | `scripts/add_allresults_rows.mjs` | rows, read per site |
| `passes/stored-rows/<date>-<label>.json` | `scripts/add_stored_rows.mjs` | rows already in the stored convention |
| `passes/coverage/sweep-coverage-YYYY-MM-DD[-cites].json` | `scripts/add_coverage.mjs` | [`coverage`](DATA.md#when-the-literature-was-last-checked-coverage) entries |
| `passes/tdl-rows/tdl-rows-YYYY-MM-DD[-label].json` | `scripts/add_tdl_rows.mjs` | infinite-lattice rows, read per site ([DATA.md](DATA.md#the-thermodynamic-limit-tdl)): `model`, `lattice`, `params` name the instance; `how_tdl`; otherwise the fields of a `sweep-rows` file |
| `passes/compute/compute-rows-YYYY-MM-DD.json` | `scripts/add_compute.mjs` | [`compute`](DATA.md#what-a-number-cost-the-compute-block) blocks |
| `passes/error-metrics/error-metrics-YYYY-MM-DD.json` | `scripts/add_error_metrics.mjs` | [`error_metrics`](DATA.md#where-an-added-error-bar-or-variance-came-from-the-error_metrics-block) blocks |

A second pass on the same day takes a `-<label>` suffix. Each `sweep-rows` file is written
by a generator script, kept outside the repository with the pass's working notes, that re-finds
every printed string on its cited line of `sources/<id>.txt` and stops if it does not.

A `sweep-rows` file is a JSON array with one object per row:

| field | meaning |
|---|---|
| `instance_id` | the instance, `<model>/<name>` |
| `create` | the instance header (model, lattice, n_sites, boundary, params, ...), on the rows of a new instance |
| `eps`, `sigma_per_site` | energy and error bar per site, in the instance's per-site convention ([DATA.md](DATA.md#units-and-conventions)) |
| `var_per_site`, `var_rel` | variance as σ²/N, or relative variance; `variance_as_reported` is the printed form |
| `tol` | how close a stored row must be, per site, to count as the same number |
| `origin` | `own` (the paper's result) or `quoted` |
| `arxiv`, `reference`, `peer_reviewed` | the source; `doi` instead of `arxiv` for a source with no arXiv version |
| `read_method` | optional: how the source was read, where it was not the arXiv text |
| `method`, `bound_type` | as published, and its [`bound_type`](RULES.md#4-bound_type) |
| `reported_as`, `evidence`, `convention_check` | the printed string, where it was read, and the convention check |
| `confidence`, `verified_by` | the reader's confidence and who read it (first and second reading) |
| `compute`, `defect` | an optional `compute` block and defect flag |
| `same_value_distinct_method` | optional, `true` on a second method of the same paper that printed the same value; without it that row counts as one the instance already carries |
| `independent_exact` | optional, `true` on an `own` exact row whose source diagonalized the cluster itself and printed an exact energy the instance already carries ([RULES.md §6](RULES.md#6-best-values-and-ties)); without it that row counts as one the instance already carries |
| `venue_type` | optional, `proceedings` or `book_chapter` where the number was printed in neither a journal nor an arXiv preprint ([DATA.md](DATA.md#provenance-and-defects)); copied to the row |
| `precision_per_site` | optional: one unit in the last printed digit of an exact energy without an error bar, per site; stored as the row's `precision` |
| `bound_type_reason` | optional: why the row has its `bound_type`, where the source says so (the isoTNS rows of arXiv:2112.08394); without it the loader writes the generic reason |
| `scale`, `source_couplings` | optional: the source's Hamiltonian is the instance's times `scale` (couplings normalised, [RULES.md §2.1](RULES.md#21-instance-names)); `eps`, `sigma_per_site`, `var_per_site`, `precision_per_site` and `tol` are as printed, and the loader divides them by `scale` and keeps the factor and the source's couplings on the row as `normalised` |
| `shift` | optional: `{ total, from, note }`, the constant (a total in the instance's units) by which the source's Hamiltonian differs from the instance's after any `scale`: a Holstein coupling to n_i − ρ or the phonon zero-point energy ([RULES.md §2.1](RULES.md#21-instance-names), 2026-11-16). The loader adds it and keeps it on the row as `converted` (DATA.md) |
| `artifacts` | optional: the code the source names for this row, with `read_from` (quote, location, checked_on, pass) as in [DATA.md](DATA.md#the-code-behind-a-row-artifacts); copied to the row |

`add_allresults_rows.mjs` converts `eps` and `sigma_per_site` into the instance's stored
convention, skips a value the instance already carries, and writes each row with
`source: sweep-allresults-<date>`.

A `stored-rows` file holds the rows of the passes of 2026-09-10 to 2026-09-15 as they are
stored: `{ about, instances: [{ instance_id, create, rows }] }`. `about` names the source
tables and the unit conversion. `add_stored_rows.mjs` appends the rows and fills `dof`,
`einf` and `v_score`. New passes use `sweep-rows`.

## 6. Running a pass

1. Run the finding tools of section 1 for the families or seeds of the pass.
2. Fetch and commit the text of every paper to read (`fetch_pdfs.mjs`, `scan_fulltext.mjs`).
3. Run `harvest_tables.mjs`, then `match_tables.mjs --all --tsv <worklist>`.
4. Read each paper (section 4) and write the generator; it writes `passes/rows/sweep-rows-<date>.json`.
5. Add method labels for the new method strings to `scripts/method_names.mjs`.
6. Run `bash scripts/build.sh` and read its output: duplicates skipped, new instances,
   `validate.mjs` issues.
7. Have the second reading done; its results go to `scripts/corrections.mjs` and
   `scripts/verifications.mjs`.
8. If the pass screened papers for instances, add a `sweep-coverage` file.

## Passes

| file | what was read |
|---|---|
| `passes/stored-rows/*.json` (eight files) | the first passes: claim sentences, comparison tables and PDFs read on 2026-09-10 to 2026-09-15; each file's `about` names its tables |
| `sweep-rows-2026-09-15.json` | every number the table harvest of the cached sources mapped onto an instance, including Gong et al. 2014 Table I (DMRG on J1-J2 tori) and Hu, Becca, Parola & Sorella 2013 Tables I-IV |
| `sweep-rows-2026-09-17.json` | Wang, He & Lu, PRB 109, 245120 (arXiv:2308.09664) |
| `sweep-rows-2026-09-28.json` | tables read before their J1-J2 instances existed: Golubev et al. (arXiv:2606.04558) Table I, Chen et al. (arXiv:2206.14307) Tables 2, 4, 5, Nomura & Imada (PRX 11, 031034) Table I, Schulz, Ziman & Poilblanc 1996 Table II |
| `sweep-rows-2026-09-28-triangular.json` | Table 1 of arXiv:2602.02665 and the primaries it quotes |
| `sweep-rows-2026-10-07-records.json` | J1-J2 away from J2 = 0.5, 6x48 Hubbard stripes, 16x16 Hubbard with t′ |
| `sweep-rows-2026-10-16-nqspapers.json` | nine papers behind lattice results another leaderboard lists; the Hubbard 4x4 tables of arXiv:2111.10420 are on the instances at the paper's printed labels, U = 0.6, 2.15, 3.6, 7.75 (ruled 2026-11-26) |
| `sweep-rows-2026-10-16-heg.json` | electron gas: nine NQS papers |
| `sweep-rows-2026-10-17-heglit.json` | electron gas: the primaries those papers compare with (DMC, FCIQMC, coupled cluster) |
| `sweep-rows-2026-10-19-hegcorr.json` | electron gas: correlation energies stored as QMBL Hartree-Fock + E_c ([RULES.md §12](RULES.md#12-track-2-the-homogeneous-electron-gas)) |
| `sweep-rows-2026-10-19-heglit2.json` | electron gas: papers citing the 2026-10-17 primaries |
| `sweep-rows-2026-10-20-azadism.json` | electron gas: the bcc Wigner crystals (N = 64, 216, 512) of the Supplemental Material of arXiv:2201.08743, read from the publisher's file; its fluid tables were held for the twist until 2026-11-10 (`sweep-rows-2026-11-10-azadifluid.json`) |
| `sweep-rows-2026-10-20-butler.json` | electron gas: the largest-basis CCD of the data release of arXiv:2403.04645, on the instances other papers also carry |
| `sweep-rows-2026-10-20-families.json` | new families ([RULES.md §2.1](RULES.md#21-instance-names)): Kitaev (arXiv:1411.5198 Tables I-II, 2112.08394 Table III, 2009.04129 Supplement), Shastry-Sutherland (cond-mat/0605464 Tables I-II, 2311.16889 Table I, 2505.03466, 2309.10955 Table III, 2503.20122 Table VI, cond-mat/0309368), honeycomb J1-J2 (2110.06390 Table IV, 2206.07370 Table 1); written by `scripts/families_2026_10_20.mjs` |
| `sweep-rows-2026-10-21-marino.json` | Marino, Becca & Tocchio (arXiv:2111.04623) Table 2 at t′ ≠ 0: stripe and uniform VMC at U = 12 on 6 × 48 tori, and on 6 × 40 for the λ = 5 stripes; the row printed t′/t = 0.5 between 0 and 0.1 is held |
| `sweep-rows-2026-10-22-quoted.json` | the primaries behind held t′ = −0.2 quotes: Gu et al. (Nat. Commun. 17, 7838; arXiv:2507.02644) Supplementary Table 5, PBC energies at t′ = 0 and −0.2 on 8 × 8 to 32 × 8, and the two zero-variance extrapolations of the main text, read in the journal version (the arXiv text has no raw-data table); Liang (PRB 113, 155121; arXiv:2507.01856) Tables V and VI at t′ = −0.2. Held: Gu et al.'s OBC table (doping not printed) and 16 × 8 cylinder (doping and periodic direction not printed), and four error-bar values quoted by arXiv:2609.22618 that PRB 113, 155121 does not print |
| `sweep-rows-2026-10-22-tc.json` | electron gas: Tanatar & Ceperley, PRB 39, 5005 (1989), no arXiv version, Tables I and II: VMC energies of the normal (N = 26-114, rs = 1-50) and fully polarized (N = 21-113, rs = 5-75) fluids in square cells, and fixed-node GFMC at N = 58 and 57. Read from the text layer of the publisher's 1989 scan, every number checked against the page image; Rydberg, Madelung term included (QMBL's HF check). Held: Table III, the crystal, whose cell is not printed |
| `sweep-rows-2026-10-22-instances.json` | the rows the 2026-10-16 NQS-papers pass held for want of an instance, on the 22 instances created for them: 32 × 16 at t′ = 0 and −0.2, 32 × 32, the open 16 × 16 at t′ = 0 and −0.2, attractive U = −2 and −8 at δ = 1/8 (arXiv:2604.25775, arXiv:2609.22618); 12 × 12 and the 12√2 × 12√2 tilted torus at δ = 1/6, and 24 × 4 (arXiv:2511.07566); 4 × 4 at n = 7/8 (arXiv:2111.10420, arXiv:2507.10705); pyrochlore 4 × 2²× {3, 4, 6} and 4 × 2 × 4 × 6 (arXiv:2101.08787). Written by the 2026-10-16 generator in its `QMBL_PASS=2026-10-22-instances` mode; Table II of arXiv:2604.25775 names each stripe state by orientation and filling |
| `sweep-rows-2026-10-22-tj.json` | the first rows of the t-J family (RULES.md §2.1): 145 energies on 27 new instances from 12 papers, written by `scripts/tj_2026_10_22.mjs`; see [The t-J pass](#the-t-j-pass-2026-10-22) |
| `sweep-rows-2026-10-27-psrnqs.json` | Merali, Hibat-Allah et al. (arXiv:2605.13807) Table VI: the 2D minGRU energies (iterative retraining, open square Heisenberg) at the 19 sizes L = 6 to 52 not yet carried (10 × 10 and 16 × 16 came with the 2026-09-15 pass), with each size's A100 training steps and cumulative time; 7 new instances, L = 30, 36, 40, 44, 46, 50, 52, where the table prints no QMC value. Single reading |
| `sweep-rows-2026-11-09-liu.json` | Liu, Zhai, Peng, Gu & Chan, PRL 134, 256502 (arXiv:2502.13454): open-boundary Hubbard at U = 8, every printed value of each bond-dimension series (RULES.md 14.3): fPEPS by simple update and gradient optimisation at each D, SU(2) DMRG at each m and extrapolated in the truncated weight. Supplemental Material Tables I and II (4 × 4, 6 × 6, 4 × 16) and the authors' data release for Figs. 2 and 3 (8 × 8, 8 × 16, 10 × 16, 12 × 16, 16 × 16; the release's 16 × 16 header says Ne = 114, the paper's caption 224). 269 rows, 11 new instances |
| `sweep-rows-2026-11-10-azadifluid.json` | electron gas: the fluid tables I-VIII of the Supplemental Material of arXiv:2201.08743 (PRB 105, 245135), SJ and SJB, VMC and DMC (not extrapolated in the time step), fcc cells, N = 130-274, rs = 30-100. The captions say "Non-TA" and print no twist; S. Azadi confirmed Gamma by mail (2026-11-10). Held: Table I, N = 130, rs = 60, E_VMC, printed without its minus sign. 293 rows, 111 new instances |
| `sweep-rows-2026-11-10-held.json` | rows the earlier passes held, ruled 2026-11-10: the NQS row of Gu et al.'s Supplementary Table 2 (Nat. Commun. 17, 7838) on the open lattices 16 × 4 to 16 × 12 at δ = 1/8, the doping fixed by its PEPS and DMRG cells, which equal Liu et al.'s δ = 1/8 rows, with the new open 6 × 16; and the DQMC row of arXiv:2604.25775 Table IV at U = −2 (8 × 8, 12 × 12), `exact (stochastic)`: Y.-Y. He wrote (mail of 2026-11-10) that the row is ground-state projector QMC at T = 0, run separately from VarBench, and that its error bars are in the data repository of arXiv:2610.06319 (github.com/Ying-Ning/2D-attractive-Hubbard-data, Standard-Hubbard-Model/U2n0.875, PBC), from which the two error bars are taken. Held: Gu's open 16 × 16 NQS cell −0.72747 (the digits of the 16 × 8 cylinder's DMRG energy); the DQMC row of arXiv:2604.25775 Table IV at U = −8 (projector or finite temperature not stated; its 8 × 8 value equals VarBench's AFQMC row), held again after the second reading of 2026-11-10; arXiv:2609.22618's −0.7370(3) and −0.7419(2), the converged energies of the 12 × 12 state of PRB 113, 155121, whose error bars go to those rows (`error-metrics-2026-11-10.json`), and its two R-projected values (p not stated) |
| `sweep-rows-2026-11-11-ketboard.json` | papers behind lattice results two other leaderboards list (Ketboard, 2026-11-09 snapshot; tachys.org) and QMBL lacked: 22 papers read, 134 rows on existing instances (108 new after the loader's duplicate check), 0 new instances; arXiv text read, journal versions not yet. Held: 26 quoted rows until their primaries are read, 12 code links for a code-link pass, and every cell that needs an instance QMBL does not have (open-boundary J1-J2 8 × 8 to 12 × 12 of arXiv:2304.01996, the 16-site chain, kagome 300 and 972 sites, Holstein-Hubbard, Z₂ and SU(2) lattice gauge theory, Kondo-Heisenberg) |
| `sweep-rows-2026-11-11-quoted.json` | the primaries of the 26 quoted rows held by the Ketboard/tachys pass: 11 papers read (Luo & Clark 2019, Iqbal et al. 2013 and 2014, Choo et al. 2019, Mezzacapo et al. 2009, Sandvik 1997, and five whose numbers QMBL already carried), 69 rows (52 new after the loader's duplicate check and the drop of 11 rows of arXiv:1311.5038 that repeat arXiv:1209.1858; the 6 x 6 and 10 x 10 Choo et al. CNN rows were already in), 0 new instances, no record moved; arXiv text read, journal versions on the second reading (2026-11-12: 30 verified, 15 kept with a note, 7 corrections). Of the 26 quotes, 7 are copies of rows QMBL carries, 7 are now read in their primary, and 12 stayed held. Of those 12, the four 8 x 8 Choo et al. CNN values are added from their first print, Vieijra & Nys (PRB 104, 045123, Table I; `sweep-rows-2026-11-12-quoted.json`); the Nomura & Imada value of arXiv:2005.14142v1-v3 is left out, because the journal version replaces it with a value QMBL carries; and 7 stay held: figure-only or not in the arXiv text (Loehr & Clark, Zhang & Li 108 and 192, Rende et al. two values, Ferrari et al., and a value arXiv:2002.04613 attributes to Hu et al. that matches a reference line in Fig. 7 of Ferrari et al.). Code links of the earlier pass in `passes/code/code-links-2026-11-11.json` (9 linked, 3 FlowKet rows ambiguous: a general library, not run scripts) |
| `sweep-rows-2026-11-12-quoted.json` | four 8 x 8 CNN energies of Choo, Neupert & Carleo (J2 = 0, 0.45, 0.5, 0.55), held by the quoted pass: Choo et al. print 6 x 6 and 10 x 10 only, and the 8 x 8 values are first printed in Vieijra & Nys, PRB 104, 045123 (2021), Table I, row 'CNN [23]', whose acknowledgements say Choo provided them. Rows cite that first print with the quoted-in note in the source cell; totals in S.S units, bars kept as printed. 4 rows, 0 new instances, no record moved. |
| `sweep-rows-2026-11-12-frustrated.json` | a targeted pass for the frustrated-lattice and transverse-field Ising families on clusters beyond exact diagonalization, written by `scripts/frustrated_2026_11_12.mjs`: Iqbal, Poilblanc & Becca, PRB 89, 020407 (arXiv:1311.5038) Table I, the 432-site row; Iqbal, Becca & Poilblanc, PRB 84, 020407 (arXiv:1105.0341), the Dirac and uniform RVB energies on 432 sites; Iqbal, Becca & Poilblanc, PRB 83, 100404 (arXiv:1011.3954), four energies on the 576-site (36 × 4 × 4) cluster; Iqbal, Poilblanc, Thomale & Becca, PRB 97, 115127 (arXiv:1712.04579) Supplemental Tables S1 and S2 at J▽/J∆ = 1, kagome tori of 48 to 2352 sites; Kim & Han, PRB 78, 180410 (arXiv:0807.2036) Table I, pyrochlore L = 2 and 4; Astrakhantsev et al., PRB 104, L220408 (arXiv:2110.08198) Table I, the 96-site shuriken torus; Lubasch, Cirac & Bañuls, PRB 90, 064425 (arXiv:1405.3259) Tables VI-VIII, finite PEPS on the open 11 × 11 and 21 × 21 transverse-field Ising squares at B = 2 to 4; Dektor et al. (arXiv:2510.20063) Table 2, block-MPS references on the open 4 × 4 transverse-field Ising square. 101 rows, 27 new instances (kagome 432, 576, 768, 1200, 2352 sites; TFIsing open 16, 121, 441 sites), arXiv text read, journal versions on the second reading; single reading. Held: the 1768-site column of arXiv:1712.04579 Tables S1-S2 (1768 is not 3L² for an integer L), the 432-site values of arXiv:1105.0341 that it attributes to arXiv:1011.3954 (extended Dirac −0.42872(1), J′/J = ±0.10, fixed node), and the breathing-kagome rows (J▽/J∆ < 1, not in scope). No Shastry-Sutherland energy beyond those QMBL carries was found printed; Nakano & Sakai (arXiv:1810.11533, 2209.13105, up to 48 sites) and arXiv:2303.14108 show theirs in figures only |
| `sweep-rows-2026-11-16-holstein.json` | the first rows of the Holstein family (RULES.md §2.1): 36 energies on 20 new instances from 8 papers, written by `scripts/holstein_2026_11_16.mjs`; see [The Holstein pass](#the-holstein-pass-2026-11-16) |
| `sweep-rows-2026-11-18-kagome.json` | a targeted pass for the kagome energies that the second reading of the 2026-11-12 pass found printed but not carried, written by `scripts/kagome_2026_11_18.mjs`: Ran, Hermele, Lee & Wen, PRL 98, 117205 (arXiv:cond-mat/0611414) Tables I and III on the 8x8x3 and 12x12x3 tori (14 rows), and Iqbal, Becca & Poilblanc, PRB 84, 020407 (arXiv:1105.0341) on 432 sites: the extended Dirac state, and from its Supplemental Material the 2nd- and 3rd-neighbour uniform RVB states (3 rows). 17 rows, no new instance; journal versions read. Held after the second reading: that paper's SL-[π,π] value (how the θ → 0 limit was taken is not stated) and its two fixed-node energies (no cluster stated; one lies below the same trial state's 192-site value) |
| `sweep-rows-2026-11-24-holstein.json` | three VMC energies (α = 0) of Nomura, JPSJ 89, 054706 (2020), on the half-filled spinless chains of 6, 8 and 16 sites, read in the journal and in arXiv:2001.02106. Held: the 30-site data archive of arXiv:2405.08701 (boundary and column meanings not found in print). |
| `sweep-rows-2026-11-25-hubbardholstein.json` | the first finite Hubbard-Holstein instance: the BE2 and BE3 bootstrap-embedding energies of Islam, Bierman & Liu, J. Chem. Phys. 164, 124111 (2026), on the open half-filled 8-site chain (U = 8, ω = 0.25, g = 0.5), read in the journal; the boundary from the text (end fragments left out) and the authors' code. |
| `sweep-rows-2026-11-26-hubbardholstein.json`, `sweep-rows-2026-11-26-holstein.json` | values held for a fact the source implies but does not state, filed under RULES.md 8 (2026-11-26) after a full reading of each source and the code or data it cites; written by `scripts/holstein_2026_11_26.mjs`. Sandhoefer & Chan, PRB 94, 085115, Table I: 28 DMET energies on 32- and 504-site antiperiodic chains and 14 DMRG energies of Fehske and Jeckelmann on the open 32-site chain (unpublished, printed there); half filling and the zero of Eq. (1) implied. Mahajan et al., PRB 112, 184310, fig_2_hol.dat: 36 MLP energies (nH = 1, 5, 10, 20) of the one-electron polaron on the 30-site periodic chain, no error bars; boundary, columns and total energies implied. Held: that file's DMRG reference column (boundary favoured, not fixed; settings not printed). 78 rows on 51 new instances. |
| `sweep-rows-2026-11-26-reread.json`, `track3/sweep-rows-2026-11-26-hydrogen.json`, `track3/sweep-rows-2026-11-26-molecules.json`, `tdl-rows/tdl-rows-2026-11-26-reread.json` | the re-read of every value an earlier pass held: each paper read again in full with the code or data it cites, each settled or strongly implied finding checked a second time against its source before a row was drafted (RULES.md 8, 2026-11-26). 123 rows (60 lattice, 52 hydrogen, 10 molecule, 1 infinite lattice) from 25 papers; implied facts are named on each row. Still held, with the missing fact: about 156 groups, among them 2505.20406 (values only in a pickle behind a figure), ethanol (ninth nucleus not printed), 1911.01618 (totals summed by hand), 0905.3898 PEPS (no algorithm), and five infinite-lattice values. |
| `sweep-rows-2026-11-26-kbgap.json` | lattice papers behind energies two other leaderboards list (Ketboard, 2026-11-23 snapshot; tachys.org) and QMBL lacked, read with the workflow of this file: arXiv:2611.26604 (NN-GPEPS on the periodic 16 x 4, 16 x 16 and 32 x 32 Hubbard tori at δ = 1/8, U = 8, with its zero-variance extrapolations), arXiv:2611.16430 (MR-nVAFQMC and its 1/τ³ → 0 extrapolations on 16 x 16 and 32 x 32 at t′ = 0 and −0.2), arXiv:2602.02665 (the ViT 20 x 20 J1-J2 energies without symmetry and with translations only), arXiv:2608.18065 (2D cRNN on the open 10 x 10 J1-J2 lattice). 20 rows, 0 new instances; arXiv text read, journal versions left to the second reading. Held: 10 quoted cells awaiting their primary, among them the FATTN and FAMPS extrapolations quoted by arXiv:2308.09664, whose table and text assign them to different lattice sizes |
| `sweep-rows-2026-11-26-kbgapnew.json` | the energies of the same pass on instances QMBL lacked, and the rest of the J2 = 1/8 table of Iqbal et al., written by `scripts/instances_2026_11_26.mjs`: the open 24-site Hubbard chain (arXiv:2506.08329 Supplemental Table 2, fMPS, NN-fMPS and DMRG), the periodic 100-site J1-J2 chain at J2 = 0.1-0.6 (arXiv:2403.07795 Table I), the open 200-site transverse-field Ising chain at h = 1 (arXiv:2608.18065 Table 2, with the free-fermion energy it prints), the periodic 8 x 8 and 16 x 16 transverse-field Ising model at λ = 3.05 (arXiv:2308.09664 Table II), the J1-J2 triangular L x L tori at J2 = 1/8 for L = 6 to 20 (arXiv:1601.06018 Tables III and IV, arXiv:2211.07749 Table III, arXiv:2110.06390 Table IV), and Shang & Yang's two 32 x 32 rows at t′ = −0.2. Also the open 4 x 4 and 6 x 6 rows of arXiv:2506.08329 (Supplemental Tables 3-5), whose '± a × 10^-b' error bars the workflow's converter does not parse. The per-site normalisation of arXiv:2403.07795 and arXiv:2308.09664 is implied, not stated (RULES.md 8, 2026-11-26), and each row says so. 77 rows on 19 instances, 14 of them new |
| `sweep-rows-2026-11-26-qrec.json` | a citation screen of 41 seed papers, the sources of the best values on 85 instances: the works citing them in OpenAlex and Semantic Scholar, restricted to those dated 2024 or later whose text names the model at least 3 times and prints an energy to four decimals; 463 papers read with the workflow of this file. 259 rows in the file, of which the build adds 204 (the other 55 are values the table already carried); the second reading of 2026-11-28 (scripts/corrections.mjs, verifications.mjs, removals.mjs) corrected 172 fields, among them three energies stored four times too low, and removed 38 rows: 27 means over three seeds, 9 thesis repeats of a paper's numbers and 2 electron-gas rows added a second time with a spurious factor 4. Not in the file: 62 quoted rows until their primary is read, 49 low-confidence rows the second reading did not confirm, 66 rows that failed the unit check, 1 row on an instance QMBL lacks, and 1 value read from a data file rather than the paper's text |
| `sweep-rows-2026-11-27-bosehubbard.json` | the first rows of the Bose-Hubbard family (RULES.md §2.1), written by `scripts/bosehubbard_2026_11_27.mjs`: the neural backflow-Jastrow (NBFJ) energies of Denis & Carleo, Quantum 9, 1772 (2025), arXiv:2404.07869, at unit filling on periodic L x L lattices: Table 1 (8 x 8 at U/t = 8.5 and 17, 10 x 10 at U/t = 16 and 20) and Table 2 (8 x 8, 12 x 12, 16 x 16 and 20 x 20 at U/t = 16.8, backflow depths 0 to 8). The text states the periodic boundary for 16 x 16 and 20 x 20; for the other sizes it is implied by the code the paper cites, which builds every lattice with NetKet's periodic default (RULES.md 8, 2026-11-26). Held: Table 1's GFMC cells (a private communication; at U/t = 17 the GFMC value lies above the variational NBFJ value) and its NQS cells (quoted from Pei & Clark 2024). 17 rows on 8 new instances. The same commit flags the ViT row at J2 = 0.1 of the 2026-11-26 pass as a second method of its paper: its value equals the paper's DMRG value to the printed digits, and the loader had dropped it as a repeat. It also applies the second reading of the 97 rows of 2026-11-26 (qmbl-verify 2026-11-27; journal versions read 2026-11-28, same digits): one caption per table for arXiv:2506.08329, the printed σ²/N variance on the eight NN-GPEPS rows of arXiv:2611.26604 (`scripts/kbgap_variance_2026_11_28.mjs`; the authors' code defines the column as Var(H)/N), the L = 20 method string of Iqbal et al. (zero-variance fit from p = 0 and 1 only), and one value the first reading missed, arXiv:2611.16430 Sec. II D, E/N = -0.736(6) on the 32 x 32 torus at t'/t = -0.2 (parameters transferred from 16 x 16). No energy changed. |
| `sweep-rows-2026-11-28-qdot2d.json` | the first rows of track 5, the two-dimensional harmonic quantum dots (RULES.md §16), written by `scripts/qdot2d_2026_11_28.mjs`: the own VMC energies of Nordhagen et al., Front. Phys. 11, 1061580 (2023), arXiv:2210.00365, Table I (RBM, RBM+PJ, Slater-Jastrow and the reference determinant, N = 2 to 90 at ω = 0.1, 0.28, 0.5, 1) and Sec. IV; the unpolarized FermiNet energies of Perez Fadon et al., J. Chem. Phys. 162, 154305 (2025), arXiv:2410.01652, Table I; and the NN-VMC and harmonic-oscillator determinant energies of Freitas et al., Phys. Rev. B 112, 165109 (2025), arXiv:2411.02257, Tables II and III at ω = 0.28. All closed-shell, N_up = N_dn = N/2; the journal versions of the first and third papers print the same digits. Held: the quoted columns (DMC, CCSD(T), PIMC, CCSD, IM-SRG, Taut's semi-analytical N = 2 values) until their primaries are read; ω = 1/6 and the spin-polarized dots of arXiv:2410.01652 (Table III, ħω units at log10 λ), arXiv:2603.02346 and arXiv:2601.06939 until an id for a non-terminating ω is ruled; two N = 2, ω = 1 cells of arXiv:2210.00365 below the 3.0 its own table prints, until the exact row lands; arXiv:2411.02257's N = 30 NN-VMC value, printed as 123.9372(1) in Table III and as 123.9469(2) in the text. 161 rows on 36 new instances |
| `sweep-rows-2026-11-29-qdot2d.json` | the track 5 rows held on 2026-11-28 for an id at a non-terminating ω (RULES.md §16.1: ω to 6 significant digits in the id, exact in `params`, 2026-11-29), written by `scripts/qdot2d_2026_11_29.mjs`: arXiv:2210.00365 Table I at N = 2, ω = 1/6 (RBM, Slater-Jastrow, reference determinant); the own spin-polarized Fermi Sets, NN Slater-Jastrow and Hartree-Fock energies of Zaklama, Geier & Fu, arXiv:2603.02346, Tables I and II and the Fig. S2 caption (N = 6, 7, 8, 10 at λ = 1 to 10, ω = 1/λ²); the two Psiformer minima of Dai & Soljačić, arXiv:2601.06939, Table I (N = 6 polarized at C = 4, ω = 1/16, with var(H)). Energies at trap ½ r² and Coulomb strength λ are divided by λ² (`scale`). Held: the RBM+PJ cell 0.666665(1) at N = 2, ω = 1/6, below the 2/3 the same table prints; the quoted DMC and FermiNet columns of arXiv:2603.02346 Table I; the spin-polarized Table III of arXiv:2410.01652 (Table I of its JCP supplement, the same values), whose N = 2 energies at the printed log10 λ = 0, 0.25, 0.5 are the two-electron triplet energies at λ = 0.1, 10^-0.5 and 1, not at λ = 1, 10^0.25 and 10^0.5. 30 rows on 11 new instances |
| `sweep-rows-2026-11-29-qdotprimaries.json` | the primary sources behind the quoted track 5 columns, written by `scripts/qdot2d_primaries_2026_11_29.mjs` from the journal versions (journal-only cells checked against the publisher text, which is not committed): Lohne et al., Phys. Rev. B 84, 115302 (2011), arXiv:1009.4833 (Table I: N = 2 full CI in R shells, the exact two-electron energies at ω = 0.5 and 1, DMC; Table II: bare-interaction CCSD; Tables III-V: Hartree-Fock, CCSD, CCSD(T), Λ-CCSD(T) with an effective interaction, filed as approximate, and DMC); Yuan et al., J. Chem. Phys. 147, 164109 (2017), arXiv:1707.00229 (HF, MP2, IM-SRG(2), CCSD in K shells and their K → ∞ fits); Kylänpää & Räsänen, Phys. Rev. B 96, 205445 (2017) (PIMC extrapolated to T = 0, N = 6 to 60); Pederiva, Umrigar & Lipparini, Phys. Rev. B 62, 8120 (2000), as corrected by its Erratum, Phys. Rev. B 68, 089901 (2003) (HF, LSDA, VMC, DMC for N = 2 to 13 at ω = 0.28, filed in each N's ground-state spin sector); Ghosal et al., Phys. Rev. B 76, 085341 (2007), arXiv:cond-mat/0702666 (only the (L, S) states the paper names as ground states, ruled 2026-11-29); Høgberget, Master's thesis, University of Oslo (2013), hdl:10852/37167 (VMC and DMC, N = 2 to 56; the first thesis source, `venue_type: thesis`, ruled 2026-11-29); Waltersson, Wesslén & Lindroth, Phys. Rev. B 87, 035112 (2013) (CCSD in two bases; ħω printed in meV is filed at ω = ħω/11.857 20 meV to its printed digits, ruled 2026-11-29; Table IV's 'ground states' of N = 3 to 8 in the spin sectors of Pederiva et al.'s Erratum, with which it compares); Rontani et al., J. Chem. Phys. 124, 124102 (2006), arXiv:cond-mat/0508111 (full CI at N = 6, the one state it names as a ground state, ruled 2026-11-29). With the exact rows, four variational rows of arXiv:2210.00365 at N = 2 carry a below-exact defect (scripts/defects.mjs). Held: PIMC energies at a finite temperature (Kylänpää & Räsänen Table III and N = 2; all of Egger et al., PRL 82, 3320 (1999)), ruled 2026-11-29; Lohne et al.'s ω = 0.28 DMC cells of N = 6 and 12 and the other quoted columns until their primaries are rows; the N = 4 HF and LSDA cells of Pederiva et al. (another spin polarisation); Ghosal et al.'s Table III at N = 6, whose printed values cannot be in the stated unit ħω; Olsen's 2012 thesis (not released by its author); Taut 1994, which prints only relative-motion energies (ruled 2026-11-29); Waltersson et al.'s Table I states at N = 4, 5, 8 and its |30> rows (not called ground states); Rontani et al.'s other (M, S) sectors. 666 rows on 66 instances (38 new) |
| `sweep-rows-2026-11-11-egas.json` | electron gas, two papers another leaderboard lists and QMBL lacked: arXiv:2609.10186 Table I, the TorFormer rows at N = 91, rs = 30 and 40 (triangular cell, spin-polarized). The table prints (E − E_Mad)/N × rs^(3/2), with E_Mad the classical triangular Wigner-crystal energy; the conversion reproduces, to every printed digit, the two rows the table quotes from arXiv:2607.08616, which QMBL already carries. 2 rows, 0 new instances. Held: the 23 energies of arXiv:2405.19397 (PRL 133, 266504; Supplemental Material Table I, N = 56, S_z = 0, NQS and the authors' DMC), whose rectangular cell is described only as commensurate with a triangular lattice, with no side lengths or twist |
| `sweep-rows-2026-11-11-instances.json` | the cells the Ketboard/tachys pass held for want of an instance, on 19 instances created for them; written by `scripts/instances_2026_11_11.mjs`. arXiv:2304.01996 (Adv. Neural Inf. Process. Syst. 36, NeurIPS 2023), Tables 1-4: the J1-J2 model with open boundaries (Sec. 6.2) on 8 × 8 (J2 = 0.2, 0.5, 0.8), 10 × 10 and 12 × 12 (J2 = 0.2 to 0.8), energy per site in the Pauli form; RBM, PixelCNN, the two ANTN constructions and DMRG at bond dimension 8, 70 and 1024; 134 rows on 17 instances `J1J2/square_N_O_J2`, read in the NeurIPS version of record and the arXiv v3 HTML, which agree on all 159 energy cells (the older committed PDF text interleaves Tables 1 and 2). arXiv:2611.05174 Table I, L = 10: the two KagomeResNet rows on the 300-site rhombic torus `Heisenberg/kagome-10x10_300_P`. arXiv:2510.08430 Table 2: two ViT rows on the periodic 16-site chain `Heisenberg/chain_16_P`, printed in the Pauli form although the text writes S = σ/2, with the exact row QMBL computed (`checks/heisenberg-chain-16-ed/`, `add_exact_rows.mjs` batch B3). 138 rows, 19 new instances, single reading. Held: the Z₂* RVB energies of SM Table II of arXiv:2611.05174 (L = 10 and L = 18, 972 sites), quotes of Zhang & Li (PRB 102, 195106), whose arXiv text plots its energies in Fig. 5 and whose journal version was not reached; no 972-site instance is created |
| `sweep-rows-2026-11-29-qrec.json` | the citation screen of 2026-11-26 continued to the citing works dated before 2024 (2,037 with an arXiv id; 972 with only a DOI not read), restricted to those whose text names the model at least 3 times and prints an energy; with them, the primary sources of the values the 2026-11-26 file held as quoted and the 8 papers of its unconfirmed low-confidence rows read again by another reader. 459 papers read with the workflow of this file. 219 rows in the file (two H50 rows that stored an electronic energy without the nuclear repulsion were taken out on 2026-11-30; the build had never added them), of which the build adds 195; 16 of the 49 low-confidence rows held on 2026-11-26 are now carried. The second reading of 2026-11-30 (scripts/corrections.mjs, verifications.mjs, removals.mjs, defects.mjs) corrected 320 fields, among them one energy read from the arXiv version where the journal prints another value (kagome 6x6 DMRG, -0.4332 in Phys. Rev. Lett. 101, 117203), removed 31 rows (21 values the table already carried under another method string, 10 electron-gas energies computed with a model potential, not the Ewald sum of the instances) and flagged three QMC energies 5 sigma from the other QMC rows of their instances. Not in the file: 52 quoted rows until their primary is read, 43 low-confidence rows the second reading did not confirm, 91 rows whose convention or instance was not taken from the printed text (among them one value built with a Hartree-Fock energy QMBL computed and two finite-basis results put on a basis-free instance), 160 rows that failed the unit check (mostly electron-gas correlation energies) and 3 values read twice |
| `sweep-rows-2026-11-30-qrecconv.json` | rows of the 2026-11-29 file held because the first reader did not take the boundary condition, normalisation or spin convention from the printed text, read again for what the paper states or implies unambiguously (momentum labels on an L x L cluster, a caption's per-site energy, the Hamiltonian's written form); each row's convention_check quotes it. 69 rows from 11 papers, among them the AFQMC energies of Shi & Zhang, Phys. Rev. B 88, 125132 (2013). Still held: 10 rows of arXiv:2511.21651 (the coupling J of its Hamiltonian has no printed value), 1 of arXiv:2104.05085, 3 finite-basis hydrogen-chain results on a basis-free instance, 1 value built with a QMBL-computed Hartree-Fock energy, 1 H50 row awaiting its nuclear repulsion, and the 6 ED energies of arXiv:2606.04558 Table 1, which differ from the other ED rows of their instances by 1e-6 to 1.2e-5 per site |
| `sweep-rows-2026-12-01-clusters.json` | the clusters of single-source rows read in the papers their sources cite (RULES.md 8, option C, 2026-12-01): Richter, Schulenburg, Tomczak & Schmalfuß (arXiv:cond-mat/0411673) Table I, the 24-site shuriken ED energy; its cluster is implied, not printed, so the row is flagged `cluster-not-printed` |
| `sweep-rows-2026-12-01-exact.json` | printed exact energies of the instances whose exact row was QMBL's own (RULES.md 8.2, 2026-12-01): J1-J2 6x6 at J2 = 0.45 (arXiv:1112.3331), the 4x4 Hubbard torus at U = 4 and U = 8 (Anderson et al., Qin et al., Shi & Zhang, Yamazaki et al.) and its 7+7 filling at U = 8 (Liao et al., Shi & Zhang, Zhou et al.); `independent_exact` on each source's own diagonalization |
| `sweep-rows-2026-12-02-exact.json` | Shi & Zhang's ED cell of the 4x4 Hubbard torus at U = 8, printed without a minus sign in the arXiv and journal versions (only the negative reading fits its row); Misawa et al.'s ED energy at U = 4, removed under RULES.md 11 (`scripts/removals.mjs`) |
| `sweep-rows-2026-12-03-becca.json` | the J2 = 0.35 row of Becca, Capriotti, Parola & Sorella (arXiv:0905.4854, Table 1.1; Table 15.1 of the published chapter, same digits), found by the journal-version pass of 2026-12-02: pBCS -0.54134(1) per site on a new 6 x 6 instance, J1J2/square_36_P_0.35. The row's E0 and bosonic RVB cells are quoted and held |
| `sweep-rows-2026-12-11-watchinstances.json` | the new instances of the qmbl-watch weekly review of 2026-12-10, written by `scripts/instances_2026_12_11.mjs` after a reading of each paper's Hamiltonian, boundary, filling and cluster: 28 rows on 14 instances from 11 papers (Heisenberg chains of 8, 12 and 24 sites, the 14 x 14 kagome torus, four triangular 3L^2 tori, the J1-J2 YC8 cylinder at J2 = 0.5, the transverse-field Ising ring of 8 sites at h = 0.5 and h = 2 and the open 3 x 3 square, two Hubbard chains). Not created: the Fe-heme impurity model of arXiv:2611.36816, whose Hamiltonian is not printed in full. Held values and their reasons are listed in the script |
| `sweep-rows-2026-12-15-watchinstances.json` | the new lattice instances of the qmbl-watch weekly review of 2026-12-15 that the pass of the 2026-12-10 review does not already build, written by `scripts/instances_2026_12_15.mjs` after a reading of each paper's Hamiltonian, boundary and cluster: 9 rows on 6 instances from 3 papers (the edge-centered honeycomb Heisenberg tori L = 2, 4, 6, 8: ED and SSE QMC at betaJ = 2L^2; the 24-site star-lattice torus: ED and two projected parton states evaluated by exact enumeration; the triangular J1-J2 XC6 cylinder at J2 = 0.12: DMRG at D = 3072 and its truncation-error extrapolation). Not created: the Fe-heme impurity model of arXiv:2611.36816, whose Hamiltonian is not printed in full. Held values and their reasons are listed in the script |

The five passes of 2026-10-16 to 2026-10-19 had their second reading on 2026-10-19 (1079 rows, eight reader groups,
each with a skeptic). No energy was misread. The fixes went into the pass generators, so the pass files above carry
them: error bars kept to their printed digits (the generators had rounded them to two digits), method labels that a
text cleaner had cut, variances the papers print, and three DMRG energies a paper quotes, now cited to the paper that
computed them. 30 duplicates and two fits a paper prints only to reject them are in `scripts/removals.mjs`; two
fixed-node energies the source calls biased are flagged in `scripts/defects.mjs`; 699 rows carry the reading in
`scripts/verifications.mjs`. Rulings of 2026-10-20: FCIQMC is `projected` even with its initiator error converged, and
methods on a transcorrelated Hamiltonian without its three-body term are `approximate`.

### The families pass (2026-10-20)

- Finding: four arXiv queries in `sweep_search.mjs` (`kitaev-honeycomb`, `kitaev-heisenberg`,
  `shastry-sutherland`, `honeycomb-j1j2`, since 2000) gave 534 candidates. Every candidate's PDF
  was fetched and extracted (pypdf layout mode; pdftotext layout mode where pypdf failed or
  for old-style ids). The 138 texts with a negative number to three decimals were screened.
  References and citations of twelve on-target papers (Semantic Scholar) added 17 papers the
  queries had missed, among them the honeycomb J1-J2 exact-diagonalization and DMRG papers.
  76 papers were read in full.
- Reading: three readers (one per family, Kitaev split in two), then an adversarial second
  reading of every doubtful point on the session model.
- Convention checks:
  - QMBL's flux-free free-Majorana energies reproduce the Kitaev Exact values of arXiv:1411.5198
    (3 x 4 and 4 x 4 tori), 2112.08394 (open 5 x 5, 7 x 7 and 11 x 11 patches, all eight printed
    digits) and 2009.04129 (6 x 6 cylinder).
  - A Lanczos diagonalization reproduces the 4 x 4 Shastry-Sutherland energy of
    cond-mat/0309368.
  - The scripts are in the pass's working notes, not in the repository. They are checks, and
    they write no row.
- Second reading:
  - It corrected two first readings. arXiv:1411.5198 Table I is computed at alpha = 1 of its
    Eq. (28), H = 2 H_K: its energies are twice those of K = -1 (loader factor 2). 2206.07370's
    GNN numbers are copies of 2110.06390 Table IV, which is cited instead.
  - It fixed the open boundaries of 2112.08394, which the paper does not print. The
    free-Majorana check confirms them.
- What the readers got wrong:
  - The Shastry-Sutherland papers name the dimer coupling J, J', J1, J2 or J3. Two papers
    contradict themselves: cond-mat/0605464's Fig. 1 caption and 2505.03466's text swap the
    labels. The readers mapped couplings by bond, and the tables fixed which is which.
  - A sector energy (2311.16889's -0.444040, a triplet at k = 0) was screened as a ground state.
- Held, not rows:
  - Every honeycomb N = 32 energy (2110.06390 Table IV, 2206.07370 Tables 1-4 and 6): the
    cluster's printed periodic vectors span 64 sites, so the cluster is not defined.
  - Table I of 2510.02428: Kx = Ky ≠ Kz, unequal Kitaev couplings, not yet in scope.
  - 2304.00555: a field and Γ′.
  - 2212.13271: XXZ.
  - 2309.10955 Table II: the J-Q model.
  - 2603.02992's 24-site value, which sits in a field paragraph.
  - The stochastic-state-selection estimates of cond-mat/0309368, which estimate the exact
    state's energy.
  - Everything shown only in figures: Albuquerque et al. 2011, Gong et al. 2013, Zhu, Huse &
    White 2013, 2303.14108, the cylinder energies of 2104.08887.
- Normalisation (2026-10-21): couplings are normalised to |K| = 1 and Jd = 1 (RULES.md 2.1).
  The Kitaev instances were renamed from `K-2`, `K-4` and `K4` to `K-1` and `K1`. The loader
  divides the energies of arXiv:1411.5198 by 2 and those of 2112.08394 and 2009.04129 by 4, and
  records the factor on each row (`normalised`). No two instances became one, and no record
  changed its row.
- Code links (2026-10-22): of the eleven sources with rows, only arXiv:2505.03466 names the code
  that produced its energies: https://github.com/NeuralQXLab/convnextnnqs, in its Data and Code
  Availability section and Ref. [71], with no commit stated. Its three rows carry `artifacts`. The
  other ten texts were searched for URLs, repository names and availability statements and
  contain none. 2311.16889 names NetKet, a library, which is not the row's code.
- Duplicates: identical numbers from the same paper collapse to one row. This affects the
  three Wilson-loop sectors of arXiv:1411.5198 Table II. Its 3 x 4 VMC -9.546(1) matches the
  exact value to its printed digits and was dropped too, though it is another method's number;
  since the verification of 2026-10-23 (ruled 2026-10-24) it carries
  `same_value_distinct_method` and is a row.
- Exact rows under RULES.md 6 (every published diagonalization of an exact energy is a row,
  2026-10-24; applied when the pass reached `main`): the loader had held one exact row as a value
  the instance already carries, arXiv:2311.16889's -0.4517531 on the 6 x 6 cluster at J = 0.8. The
  source diagonalized the cluster itself (its Fig. 5 shows exact spin-spin correlations and its
  Fig. 8 exact triplet energies, which cond-mat/0605464 does not print), so it carries
  `independent_exact` and is a row. cond-mat/0605464's -0.451753105004501 (2006), printed to more
  digits, stays the exact energy shown. The other held values are the Wilson-loop sector repeats
  above.
- The three code-link rows carry `artifacts` in the shape `add_code_links.mjs` writes (`code`,
  `read_from` with the quote, location, date and pass).

### The t-J pass (2026-10-22)

The family was opened on a branch and ported onto `main` on 2026-10-24.

- **Finding.** `sweep_search.mjs --only tj-energy,tj-methods --since 1992-01-01` gave 823 candidates
  (58 and 806 hits). Their abstracts were screened (Haiku): 146 likely to print a finite-cluster t-J
  energy, 303 possible, 374 not. The 449 likely and possible papers were fetched
  (`fetch_pdfs.mjs`, old-style ids stored as `sources/cond-mat-XXXXXXX.txt`); 442 texts were
  extracted, and 7 PDFs could not be fetched or parsed (cond-mat/9311013, cond-mat/0605226,
  cond-mat/9212009, cond-mat/9312075, cond-mat/0409367, cond-mat/0508357, 2402.10455). The texts were
  ranked by energies printed to 3 and 4 decimals and by tables; 69 went to a full-text screen
  (Haiku), and 30 to Sonnet readers in eight batches, with an adversarial re-read of the exact,
  record-holding and converted rows. Only the texts of the 30 papers read are committed.
- **Checks by diagonalization** ([`checks/tj-ed-2026-10/`](checks/README.md)). QMBL's own Lanczos
  runs reproduce six printed exact energies: the periodic 18-site cluster, the open 4 x 4 lattice,
  the 3 x 6 ladder with antiperiodic legs (1 and 2 holes), the 2 x 11 ladder and the 24-site
  honeycomb flake with one hole. They fix the -n_i n_j / 4 term, the boundaries, the clusters and
  the factor 3 of the t/J = 3 source.
- **The 32-site cluster with t' and t''** (arXiv:cond-mat/0508035) is checked against print, not by
  diagonalization: its half-filling energy E00 = -11.329720 at J = 0.3 gives -0.6801792 per site
  for the S_i.S_j Heisenberg energy with -n_i n_j / 4 included, the 32-site value -0.680179 of
  arXiv:cond-mat/9402061 Table II (`sources/cond-mat-9402061.txt` line 1642).
- **Correction to a commit message.** Commit e7ae212 says five exact energies were reproduced by
  QMBL's diagonalization at that point; it was four (18-site, open 4 x 4, and the 3 x 6 ladder with 1
  and 2 holes). The six of `checks/tj-ed-2026-10/` came with the next commit.
- **Second reading.** It changed three rows: the method labels of the zero-variance extrapolation
  and of the pure VMC energy of arXiv:cond-mat/0110460, and the provenance of three 26-site exact
  energies. arXiv:cond-mat/0009149 credits D. Poilblanc's unpublished 26-site data, and its Exact
  column (J = 0.3, 0.5, 1, 4 holes) is reprinted without a citation in arXiv:cond-mat/0606659
  Table II. Those three rows are `secondary`, cited to the private communication through the paper
  that printed it first (RULES.md §8). The other nine exact values of arXiv:cond-mat/0606659 are not
  in any earlier paper read here and stay with it.
- **The 26-site cluster is inferred.** arXiv:cond-mat/0606659 describes its clusters as rotated by
  45 degrees with L = 2l², l odd, which excludes 26, and states no shape for it. The 12 instances use
  the square-shaped (5, 1) cluster of RULES.md §2.1; arXiv:cond-mat/0009149's 13 shells on 26 sites
  agree with it. A symmetry-resolved diagonalization (2 holes, about 3e7 states per momentum) would
  settle it. It did: QMBL's diagonalization of the (5, 1) cluster
  ([`checks/tj-exact-recompute-2026-10/`](checks/README.md), 2026-10-23) reproduces all 12 printed
  26-site exact energies (ruled 2026-10-24).
- **Held, with the reason** (not rows until the reason is resolved):
  - arXiv:cond-mat/9911071 (Hellberg & Manousakis, Tables I, II, IV, V and the text value
    E(4) = -42.23 ± 0.12; 161 energies): each cluster uses one of four boundaries, periodic with a
    0 or π phase in x and in y, and the tables do not say which. The quoted DMRG value of White &
    Scalapino (8 x 8 cylinder) waits for its primary.
  - arXiv:cond-mat/0104067 Table II (15 energies): 'the lattices and boundary conditions are chosen
    exactly the same as those chosen by Hellberg et al.', so the same open question.
  - arXiv:1812.03657 Table III (fPEPS, 4 x 4 to 12 x 12, 14 energies): the boundary is not stated.
  - arXiv:cond-mat/0009149, the 32- and 98-site rows (21 energies, including P. W. Leung's
    unpublished 32-site exact energy): no boundary or cluster is stated.
  - arXiv:0708.0788, 0801.2722, 0805.2400 (VMC with J S_i.S_j and no -n_i n_j / 4): the boundary,
    and for two of them the cluster, are not stated; 0805.2400 quotes the other two.
  - arXiv:cond-mat/9705156 (one energy): cluster, boundary and quantity are not stated.
  - arXiv:cond-mat/9607050 Table I: the model has a three-site term whose coupling the table does
    not state.
  - arXiv:cond-mat/9502097 (triangular, J = 0): the zero of the printed hole energies is not stated.
  - arXiv:cond-mat/0103096 Table I, U(1) m = 1000: quoted from White & Scalapino (1999); waits for
    its primary.
- **Not in the family**, read and rejected: arXiv:2604.25775 (its t-J table has a staggered pinning
  field), 2606.17045 (sawtooth chain with J2), 2404.11950 and cond-mat/0601301 (extra density
  terms), 2003.02850 (kagome). The other papers read print t-J energies only in figures, as
  thermodynamic-limit values, or as energies relative to the undoped cluster.
- **No code link.** None of the 12 papers with rows names a repository for its own code in the
  arXiv text, so no row carries `artifacts`.
- **Journal versions** were not reached (the publishers returned 403 to this session); every row
  says it was read from the arXiv text. arXiv:2602.21206 was published under a different title.

### The Holstein pass (2026-11-16)

The first instances of the Holstein family (RULES.md §2.1). No Hubbard-Holstein row was admitted.
Most Hubbard-Holstein energies found sit on clusters whose boundary the source does not state, or
are quoted from a primary not yet read.

- **Finding.** Two arXiv queries (`holstein-model`, `holstein-methods` in `scripts/sweep_search.mjs`,
  1992 onward) gave 816 candidates. The papers citing Jeckelmann & White, PRB 57, 6376 and Ohgoe &
  Imada, PRB 89, 195139 (`scripts/cited_by.mjs`) added 106 that the keywords missed. All 922 texts
  were fetched and ranked locally by Holstein mentions, energy-like numbers and table or
  ground-state words. 143 papers went to a screen, 67 of them to readers.
- **Reading.** One reading and one adversarial second reading per paper. The second reading
  corrected 43 of 149 readings (column swaps, line numbers, boundaries the first reading had
  inferred) and refuted none.
- **Conventions.** Each source's coupling form, phonon term and λ definition are quoted on its row
  (`convention_check`). A coupling to n_i − 1/2 (arXiv:2405.08701, cond-mat/9512046, 1403.4150
  Table II) is shifted by −g²N/(4ω) at half filling (`converted` on the row). λ goes to g with the
  source's own definition (1306.4751: λ = G²/(2tω), G = gω its coefficient of n_i(a† + a)).
  QMBL's diagonalization of the 4-site spinless chain at ω = 1, g = 1.5, ρ = 1/2, antiperiodic, in the
  source's convention gives −0.8939876 per site against the printed NQS −0.89394(7) and GFMC
  −0.895(1). The same run reproduces the shift to 1e-10 (`checks/holstein-ed-2026-11/`).
- **Rows.**
  - Half-filled spinless chains of 4 to 16 sites at ω = 1, g = 1.5 (2405.08701 MLP, cond-mat/9512046
    GFMC, 1403.4150 VMC). The GFMC rows are `exact (stochastic)`: the guiding function is positive
    everywhere (line 379) and the time step is extrapolated to Δτ = 0 (detail).
  - One electron on 4 sites, ω = 0.5, g = 1 (1403.4150 Table I).
  - Open 51-site chains with 25 fermions (2011.07412).
  - Four electrons on periodic and open chains of 12 to 60 sites (1306.4751).
  - The 4-site half-filled spin-1/2 chain at ω = 4, g = 2 (2012.13473).
  - The single polaron on 16 sites (H. Fehske's ED, printed in cond-mat/9812252) and on 32 sites
    (the Global-Local state of cond-mat/9710321).
- **Quotes dropped.** Values quoted from a primary this pass read are not rows:
  - 2405.08701's Jastrow and GFMC columns are 1403.4150's and cond-mat/9512046's own. Its Jastrow
    value at N = 8, −0.8424(3), differs from the primary's −0.8484(3) (1403.4150 Table II).
  - 1403.4150's GFMC row is cond-mat/9512046's.
- **Held** (`qmbl-runs/qmbl-worklist/2026-11-16-holstein/HELD.md`), with what would settle each:
  - Boundary not stated: 2008.08466 (L = 51 to 501, extrapolated), 2208.07205 (Hubbard-Holstein,
    8 sites, FCIQMC), 2603.11463, cond-mat/0407445 (10 sites), cond-mat/0011180 (32 and 6 sites),
    and the quoted DMRG (32 sites) and cluster ED (6 sites) values of cond-mat/9710321 and
    cond-mat/9812252.
  - Primary not yet read: Fehske, Hager & Jeckelmann, EPL 84, 57001 (the DMRG column of 1602.04195,
    whose λ also needs that primary's definition), Nomura (JPSJ 2020, the RBM column of 2405.08701),
    Marsiglio (Physica C 244, 21, the ED of 1403.4150 Table I).
  - Conventions inferred, not printed: 2310.13084 (L = 4, t = 1), 2603.09609 (the zero-point term),
    cond-mat/9704237 (two-site spectral peaks marked ≃, not said to be the ground state).
  - Not rows (RULES.md §2.1): single-polaron energies on the infinite lattice, binding energies,
    SSH, Bond and breathing-mode models, and DMET or embedding values on clusters whose boundary is
    unstated.

### Track 3: hydrogen chains and sheets

Track 3 ([RULES.md §13](RULES.md#13-track-3-atoms-molecules-and-solids)) opened on 2026-10-25 (§1). Its
passes sit in `passes/track3/`; `scripts/add_track3_rows.mjs` loads the rows file in every build (totals in Hartree,
nuclear repulsion included; `dof` = N; no `einf` or V-score), with the corrections, notes, verifications and code
links the generator has written on each row. The generators are in `scripts/track3/`; `sh scripts/track3/build.sh`, run from the repo root, rewrites the three pass files below byte for
byte, in this order (every path relative to the repo root, intermediate outputs in `scripts/track3/.out/`, not
committed):

1. `motta2017.mjs`: Motta et al. 2017 Tables II-IV (`sources/1705.01608.txt`) and the data repository
   (`sources/1705.01608-data-b99a183.tsv`).
2. `hachmann.mjs`: Hachmann, Cardoen & Chan 2006 Table VI (`sources/cond-mat-0606115.txt`).
3. `motta2020si.mjs`: Motta et al. 2020 SI Table III (`sources/1911.01618-anc-si.txt`); reads step 1 to drop duplicates.
4. `g1904.mjs`: arXiv:1904.01131 Table II as FCI + difference; citation from `passes/track3/refs-hydrogen.json`.
5. `readers.mjs`: the reader results of the citing papers (`passes/track3/read/result-*.json`), each value found again
   on its line of `sources/<id>.txt`; reads steps 1-4 to resolve quoted values.
6. `assemble.mjs`: merges steps 1-5, applies `passes/track3/verify-2026-10-24-hydrogen.json`, writes the rows and
   held files.
7. `codelinks.mjs`: code links into the rows and `passes/track3/code-links-2026-10-22-hydrogen.json`.

`refs.mjs` (arXiv API and Crossref, network) wrote `passes/track3/refs-hydrogen.json` and is not part of the run.
`common.mjs` holds the instance naming and the default paths.

| file | what was read |
|---|---|
| `passes/track3/sweep-rows-2026-10-20-hydrogen.json` | hydrogen chains: Motta et al., PRX 7, 031059 (2017), Tables II-IV and its data repository (`sources/1705.01608-data-b99a183.tsv`); Motta et al., PRX 10, 031058 (2020), SI Table III (journal and arXiv versions read); Hachmann, Cardoen & Chan, JCP 125, 144101 (2006), Table VI (H50, STO-6G), the primary of quoted values; the papers citing both seeds that print finite-N energies, including arXiv:1904.01131 Table II filed as FCI + difference (difference = method − FCI, read from the text, 2026-10-21) |
| `passes/track3/held-2026-10-20-hydrogen.json` | values read and not filed, each with its reason: periodic cells without a stated twist, sliced-basis and F12 energies, table-dataset disagreements, quoted values whose primary was not read; and the 32 rows the verify pass of 2026-10-24 removed as duplicates, each with the row that stands |
| `passes/track3/sweep-rows-2026-11-12-molecules.json` | atoms and molecules ([RULES.md §13](RULES.md#13-track-3-atoms-molecules-and-solids)), the first `Atom` and `Molecule` rows: 1029 energies on 487 instances from 19 papers on continuum neural-network states that another leaderboard lists, each read in its journal version where one exists (publisher PDF, supplement and source data) with the arXiv text alongside. FermiNet (arXiv:1909.02487, Phys. Rev. Research 2, 033429) Tables I-III and VI; PauliNet (arXiv:1909.08423, Nat. Chem. 12, 891), the journal's source data for Figs. 3, 5 and 6, geometries from the DeepQMC 0.1.1 release the paper cites; and 2010.05316, 2011.07125, 2103.12570, 2108.11661, 2112.03491, 2203.09472, 2204.13903 (no row: no geometry printed), 2211.13672, 2307.08214, 2308.16848, 2310.05607, 2403.08287, 2503.19847, 2508.02570, 2603.14515, 2605.17083, 2610.12985. Geometries from the paper, its supplement or a set it cites (G3, QUEST, W4-11, S22, BH76, CCCBDB experimental, the Orbformer data release); each number found again on its line in locally extracted text. Methylamine's FermiNet Table X is headed a0 but printed in ångström (checked by RHF against the paper's Hartree-Fock energy) and is converted with a correction record; printed sign typos are restored the same way |
| `passes/track3/held-2026-11-12-molecules.json` | the values of that pass read and not filed, per paper, each with its reason: geometries not printed or incomplete (FermiNet's ethanol lacks one hydrogen), positronic systems, excited states, a lowest state not shown to be the ground state, bond lengths the source leaves ambiguous, quoted values whose primary was not read |
| `passes/track3/sweep-rows-2026-11-29-solids.json` | solids ([RULES.md §13.1](RULES.md#131-instance)), the first `Solid` rows: 45 energies on 11 instances of hydrogen with fixed protons in a cubic cell at the Γ point, written by `scripts/track3/solids_2026_11_29.mjs`. Holzmann, Ceperley, Pierleoni & Esler, Phys. Rev. E 68, 046707 (2003), Table III (33: VMC and fixed-node DMC, bcc N = 16, 54, 128 at rs = 1.31; the primary of the DMC values later papers quote); Linteau, Moroni, Carleo & Holzmann, Phys. Rev. Research 8, L022007 (2026), Tables 1 and 3, the PBC rows (11: bcc, fcc, diamond and sc at rs = 1, 1.31 and 1.4, with σ²/N); Fu, arXiv:2601.02508, Table S1 (1: Fermi Sets at the equilibrium bcc cell). Journal versions read from the page images, the same digits. A cubic box holds N atoms of the structure only as k × k × k conventional cells, which fixes the supercell; N_up = N_dn = N/2 as for the chains |
| `passes/track3/held-2026-11-29-solids.json` | the values of that pass read and not filed, with reasons: the twist-averaged rows (Table 3 of arXiv:2504.07062 and the RMC values it quotes from Pierleoni et al. 2008), the BF-PBE RMC values provided by C. Pierleoni (private communication), the displaced geometries of arXiv:2601.02508 (atom-to-site map not printed) and arXiv:2512.17703 (quantum protons). Holzmann et al.'s σ² column, held at first, is stored as Var(H)/N since 2026-12-01: Linteau et al. reprint it as σ²/N |
| `passes/track3/sweep-rows-2026-12-15-hydrogen.json`, `passes/track3/sweep-rows-2026-12-15-molecules.json` | the track-3 instances of the qmbl-watch weekly review of 2026-12-15, written by `scripts/instances_2026_12_15.mjs`: full CI of H2 in STO-3G at eight bond lengths (arXiv:2612.17841, Table I and Table IV caption; 8 new `Hchain/chain_2_O_R<R>_sto3g` instances, R converted from the printed angstrom), and the James-Coolidge energies of H2 at R = 1.4 bohr (on `Hchain/chain_2_O_R1.4_none`) and of HeH+ at R = 1.4632 bohr (new instance `Molecule/HHe-R1.4632_q1_s0_none`) of arXiv:2612.17078, App. A. The quoted exact H2 energy of that paper is held |
| no file (2026-12-11) | the papers citing Tanatar & Ceperley, PRB 39, 5005 (1989) and Kwon, Ceperley & Martin, PRB 48, 12037 (1993) (`scripts/cited_by.mjs`: 1,364 papers), for finite-size energies of the 2D electron gas at N = 21, 26, 37, 42 (the HEG2D instances with Open Problems entries): 327 method and electron-gas texts scanned, the 12 with one of those N read. No energy on those instances: backflow and DMC values are at N = 58 (Kwon et al. 1993, Attaccalite et al. 2002), at N = 26 or 42 with rs ≤ 1 (Kwon et al. 1994, 1996; Motta et al. 2015, already rows) or in the thermodynamic limit (Holzmann et al. 2009). Not read: Rapisarda & Senatore, Aust. J. Phys. 49, 161 (1996), behind a bot check. The 236 fetched texts are in `sources/` |

`passes/track3/code-links-2026-10-22-hydrogen.json` holds the code-link reading of every paper that is the own
source of rows (rule of 2026-10-22, [DATA.md](DATA.md)): linked, ambiguous or not found, with the statement
quoted. The pass's rows carry `artifacts` where the entry is linked, in the shape `add_code_links.mjs` writes
(`code`, `read_from` with the quote, location, date and pass).

`passes/track3/verify-2026-10-24-hydrogen.json` applies the verify pass of 2026-10-23/24 (44 groups, every row read
again, a skeptic on every correction and defect; rulings of 2026-10-24). The generator's assemble step reads it,
keyed by instance + method + method detail + printed value, and fails on a key that matches no row or several.
Changed values keep the printed value in `reported_as` and the old value in `corrections` (RULES.md §11); pass
fields are `eps` (per atom) and `sigma_per_site`, which the loader converts to totals.

- Rows: 1742 before, 1710 after (1712 with the two exact rows below). Removed as duplicates (listed in the held file with the row that stands): 10 DMET
  rows with a 5-atom fragment in STO-6G that repeat the paper's FCI digits, and 22 rows of the 2017 data repository
  for H50 in STO-6G (RHF at all ten R; RCCSD and RCCSD(T) at R = 1.0 to 2.0) equal in every printed digit to
  Hachmann, Cardoen & Chan 2006, which stays primary.
- Corrections (463 on 394 rows, plus 14 records where a note was appended to an existing one): citations and
  `peer_reviewed` for six papers found published or arXiv-only; the STO-6G FCI rows carry QMBL's recomputed
  digits; where Tables II-IV truncate, the repository's digits (143 rows); the printed complete-basis fit
  uncertainty as sigma on approximate CBS rows, and the Table III UHF error bars, which the generator had divided
  by N twice (both fixed in `scripts/track3/motta2017.mjs`); no sigma on the two arXiv:1904.01131 MkMRCC rows whose printed ±
  is not explained; the arXiv:2604.02054 seed spread as sigma; UGF2 relabelled; the DMET solver, the AFQMC
  multi-determinant trial on two CBS rows, the near-linear-dependence threshold on H50 RHF/UHF rows and the CASCI
  active space as method details; arXiv:2005.11349 FCI label; arXiv:1905.06971 LRDMC; arXiv:2006.14956 FCIQMC
  `projected`; DUCC-QFlow `approximate`; the Motta 2017 DMRG rows variational with medium confidence; the R = 1.0
  MRCI+Q and MRCI-F12+Q complete-basis values relabelled as the AFQMC-based estimate of the Table III caption
  (the F12 one by the second ruling of 2026-10-24: the repository builds it the same way).
- Notes (111 rows): MRCI and MRCI+Q in STO-6G (the active space is the whole orbital space), density-fitted and
  ITHC integrals, the LMO estimator, complete-basis Hartree-Fock above cc-pV5Z, the DMRG reading, and H50
  RHF/cc-pV5Z at R = 1.2, about 36 mEh below its basis-set trend (noted, no recompute, ruled 2026-10-24).
- Verified: 1437 rows carry a `verified` block (checked 2026-10-24, scope, the version read).
- Not applied: no defect flags for values below variational or exact references, or for superseded values (rule of
  2026-10-24); three method-detail corrections the skeptic left unsettled (not applied, ruled 2026-10-24); two
  defect findings without a ruling (H30 UCCSD/cc-pVTZ at R = 1.0 inconsistent with its UHF reference, the two
  arXiv:2006.14956 FCIQMC values that differ from the thesis they cite). All are listed in the file's `not_applied`.

In track 3, CCSD(T) and other perturbative corrections to coupled cluster are `approximate`
([RULES.md §13.4](RULES.md#134-bound_type)). This is provisional (2026-10-21): the record rule
for all tracks is being rethought, and §4 keeps its wording until then.

Exact rows under RULES.md 6 (every published diagonalization of an exact energy is a row, 2026-10-24; applied
when the track opened): the generator had held 12 FCI values in STO-6G as values already carried by Motta et
al. 2017. arXiv:2305.12776's FCI of H10 at 1.8 and 3.6 bohr are its own (it compares its selected
configurations with the FCI wave functions, Fig. 7c, d), so the two carry `independent_exact` and are rows
(`readers.mjs`, `INDEPENDENT_EXACT`). The ten FCI values of arXiv:1904.01131 Table II stay held: the column is
Motta et al.'s to the printed digits and the paper does not say it computed it. arXiv:2604.02054's FCI
benchmark (H10, 1.6 bohr) stays held for its second reading: the paper does not say where it comes from.

## Rejected papers

Every energy in these papers is a thermodynamic-limit value or a lower bound, so no value
maps onto a finite instance. `match_tables.mjs` suppresses them.

- arXiv:2211.16932: iPEPS/iPESS on the infinite shuriken lattice. Its −0.440908 per site
  would sit below the records of the 96-, 216- and 384-site shuriken instances.
- arXiv:2510.04907: iPEPS on the infinite triangular and kagome lattices; the kagome value
  is an extrapolation to ξ → ∞.
- arXiv:2310.05844 and arXiv:2604.01555: SDP lower bounds and reference values quoted from
  other work.
- arXiv:1307.5794 (Spink, Needs & Drummond, PRB 88, 085121), cond-mat/0205339 (Zong, Lin & Ceperley, PRE 66, 036703) and
  cond-mat/0101339 (Lin, Zong & Ceperley, PRE 64, 016702): every finite-N energy printed is twist-averaged or
  extrapolated to N → ∞, or shown only in figures.
- Data releases: only the largest basis of a basis-size series is a row, since every basis size approximates the same
  ground state (2026-10-20). The release of arXiv:1706.09923 (doi:10.17863/CAM.14336) holds several runs per largest
  basis, many marked by the authors' own analysis, and its largest bases for CCSDTQ and above (66-162 spin orbitals)
  feed the paper's extrapolation; the paper's basis-limit values, which QMBL carries, are its results. The "mbpt"
  column of arXiv:2403.04645's release is not used (it does not approach the MP2 basis limit).
- arXiv:2505.20406 Tables 2 and 6 print V-scores and thermodynamic-limit energies; its
  finite-size energies are plotted, except at L = 6 (Table V). The rows at L = 12 to 30 come
  from the authors' data release (`scripts/add_repo_data_rows.mjs`).
