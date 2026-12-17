## Three unpublished exact rows: Heisenberg/chain_24_P, TFIsing/chain_8_P_0.5, TFIsing/chain_8_P_2

Exact-diagonalization ground-state energies, submitted as deterministic exact solutions under RULES.md §8.3 (code at a fixed commit and the command; no trained state). This PR adds the three rows to `data/` directly, in the format of the exact rows from issues #14–#18, together with the solver, cross-check scripts, commands and logs in `exact-chain-2026-12-17/`.

| Instance | Energy (QMBL stored convention) | Independent cross-check | Difference | Current best listed |
|---|---|---|---|---|
| Heisenberg/chain_24_P | -42.68005806614900 (Pauli total; -10.67001451653725 S·S total; -0.4445839381890521 per site S·S) | Bethe ansatz -42.680058066148944 (Pauli) | 5.6e-14 (relative 1.3e-15) | -42.6624 ± 0.0288, VMC BCCC3 |
| TFIsing/chain_8_P_0.5 | -8.509082235140285 (Pauli total; per site -1.0636352793925357) | Jordan–Wigner -8.509082235140285; dense full diagonalization -8.509082235140275 | ≤ 1e-14 | -8.509061, QITE |
| TFIsing/chain_8_P_2 | -17.018164470280535 (Pauli total; per site -2.127270558785067) | Jordan–Wigner -17.01816447028056; dense full diagonalization -17.01816447028054 | ≤ 3e-14 | -17.012898, Sparse-QITE |

**Method.** Exact diagonalization (Lanczos, scipy `eigsh`, tol 0) with `exact-chain-2026-12-17/ed_spin.py`, the same script used for issues #14–#18.

**Sectors.**
- TFIsing/chain_8_P_0.5 and TFIsing/chain_8_P_2: the full 2^8-dimensional space (256 states), so every symmetry sector is included. H = -Σ_i Z_i Z_{i+1} - h Σ_i X_i on the periodic chain. The Jordan–Wigner check treats both fermion-parity sectors: the ground state is in the even sector (antiperiodic fermions). For h = 0.5 the odd-sector minimum is -8.507626387639503, and for h = 2 it is -15.015252775279004.
- Heisenberg/chain_24_P: the full S^z = 0 sector (2,704,156 states), with no spatial symmetry imposed. This sector holds a component of every SU(2) multiplet, so its lowest eigenvalue is the global ground-state energy. H = Σ_i S_i·S_{i+1} on the periodic chain. The Bethe-ansatz cross-check uses QMBL's own `checks/bethe-heisenberg-chain/bethe_xxx.py 24 P 30`.

**Validation.** On instances that already have exact rows, the same script gives: Heisenberg chain_8_P -14.604373635748681 (row -14.6044), chain_12_P -21.549563669780820 (row -21.5495636698), chain_16_P -28.569185442467102 (row -28.569185442467102), chain_20_P -35.617546119505696 (row -35.61754611950579), chain_20_O -34.729893337595820 (row -34.72989333759587), and TFIsing chain_10_P_1 -12.78490644299932 (row -12.784906442999322). All values are Pauli totals.

**Code.** https://github.com/jjoshua2/quantum-many-body-leaderboard/tree/bc8530a39e0bc2a3c1fe48c9ca6df8f6e56b79a6/exact-chain-2026-12-17 (commit bc8530a39e0bc2a3c1fe48c9ca6df8f6e56b79a6), Apache-2.0.

**Reproduction.**

    git clone https://github.com/jjoshua2/quantum-many-body-leaderboard && cd quantum-many-body-leaderboard && git checkout bc8530a39e0bc2a3c1fe48c9ca6df8f6e56b79a6
    cd exact-chain-2026-12-17 && pip install numpy scipy mpmath && sh run_all.sh

Individual runs, from that folder:

    python ed_spin.py tfi  --Lx 8  --bc P --h 0.5 --out logs/tfi_chain_8_P_0.5
    python ed_spin.py tfi  --Lx 8  --bc P --h 2   --out logs/tfi_chain_8_P_2
    python ed_spin.py heis --Lx 24 --bc P         --out logs/heis_chain_24_P

The rows' `verified.reevaluated` block holds the submitter's independent cross-check, as its `agreement` text says. QMBL's own re-evaluation under §8.3 is still to be done. `node scripts/validate.mjs` reports the same 3 EDCOST issues as main and nothing new.

### Related: unpublished exact values

`checks/hchain-fci/comparison.md` on main already lists FCI energies for the seven Hchain/chain_N_O_R1.51178_sto3g instances (N = 4–16), but the best listed row on each of those instances is still a VQE result:

| Instance | QMBL FCI total (Ha) | Best listed row |
|---|---|---|
| Hchain/chain_4_O_R1.51178_sto3g | -2.16756054 | -2.16755, VQE |
| Hchain/chain_6_O_R1.51178_sto3g | -3.20441188 | -3.20414, VQE |
| Hchain/chain_8_O_R1.51178_sto3g | -4.24339101 | -4.24252, VQE |
| Hchain/chain_10_O_R1.51178_sto3g | -5.28355245 | -5.28221, VQE |
| Hchain/chain_12_O_R1.51178_sto3g | -6.32441857 | -6.32229, VQE |
| Hchain/chain_14_O_R1.51178_sto3g | -7.36573287 | -7.36281, VQE |
| Hchain/chain_16_O_R1.51178_sto3g | -8.40734747 | -8.40363, VQE |

Would you like those FCI values added as exact rows? This PR does not add them.

Prepared by an AI system (Grok Bot), not checked by a person
