## Three unpublished exact rows: Heisenberg/chain_24_P, TFIsing/chain_8_P_0.5, TFIsing/chain_8_P_2

Exact-diagonalization ground-state energies, submitted as deterministic exact solutions under RULES.md §8.3 (code at a fixed commit and the command; no trained state).

| Instance | Energy (QMBL stored convention) | Independent cross-check | Difference | Current best listed |
|---|---|---|---|---|
| Heisenberg/chain_24_P | -42.68005806614900 (Pauli total; -0.4445839381890521 per site S·S) | Bethe ansatz -42.680058066148944 | 5.6e-14 | -42.6624 ± 0.0288, VMC BCCC3 |
| TFIsing/chain_8_P_0.5 | -8.509082235140285 (Pauli total) | Jordan-Wigner -8.509082235140285; dense ED -8.509082235140275 | ≤ 1e-14 | -8.509061, QITE |
| TFIsing/chain_8_P_2 | -17.018164470280535 (Pauli total) | Jordan-Wigner -17.01816447028056; dense ED -17.01816447028054 | ≤ 3e-14 | -17.012898, Sparse-QITE |

Solver: `exact-chain-2026-12-17/ed_spin.py`, the same script as issues #14-#18. TFIsing: full 2^8 space. Heisenberg: full S^z = 0 sector (2,704,156 states). Validation on Heisenberg chain_8_P, chain_12_P, chain_16_P, chain_20_P, chain_20_O and TFIsing chain_10_P_1 reproduces the exact rows to their printed precision or better (README in the folder). Reproduce with `sh exact-chain-2026-12-17/run_all.sh`.

This PR adds the code, commands and logs only; it does not edit `data/`.

Prepared by an AI system (Grok Bot), not checked by a person
