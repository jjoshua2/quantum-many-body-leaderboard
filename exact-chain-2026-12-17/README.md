# Exact ground states of three small QMBL chain instances

Prepared by an AI system (Grok Bot), not checked by a person.

Exact diagonalisation with `ed_spin.py`, the solver used for QMBL issues #14-#18
(https://github.com/jjoshua2/open-problems/tree/a437877269b3793de23bed61f5a6788a58ed14a7/qmbl-ed-small-spin,
sha256 6bbf9cd4...; unchanged here). No spatial symmetry is imposed.

| instance | Hamiltonian | space | dim | E total (QMBL convention) | E / site | residual |
|---|---|---|---|---|---|---|
| `TFIsing/chain_8_P_0.5` | -Σ Z Z - h Σ X, h = 0.5, 8-site ring | full 2^8 | 256 | -8.509082235140285 (Pauli) | -1.0636352793925357 | 6.5e-15 |
| `TFIsing/chain_8_P_2` | h = 2, 8-site ring | full 2^8 | 256 | -17.018164470280535 (Pauli) | -2.127270558785067 | 2.1e-14 |
| `Heisenberg/chain_24_P` | Σ S·S, 24-site ring | full S^z = 0 | 2,704,156 | -42.68005806614900 (Pauli) = -10.67001451653725 (S·S) | -0.4445839381890521 (S·S) | 2.0e-14 |

The TFIsing runs diagonalise the whole space. The Heisenberg run diagonalises the whole S^z = 0 sector, which
holds a component of every SU(2) multiplet, so its lowest eigenvalue is the global ground-state energy.

## Validation (instances with exact rows)

| instance | this solver (Pauli total) | QMBL exact row | Bethe ansatz (`bethe_xxx.py`, QMBL checks/) |
|---|---|---|---|
| Heisenberg/chain_8_P | -14.604373635748681 | -14.6044 | -14.604373635748701 |
| Heisenberg/chain_12_P | -21.549563669780820 | -21.5495636698 | -21.549563669780824 |
| Heisenberg/chain_16_P | -28.569185442467102 | -28.569185442467102 | -28.569185442467119 |
| Heisenberg/chain_20_P | -35.617546119505696 | -35.61754611950579 | -35.617546119505769 |
| Heisenberg/chain_20_O | -34.729893337595820 | -34.72989333759587 | - |
| TFIsing/chain_10_P_1 | -12.78490644299932 | -12.784906442999322 | - |

Dense diagonalisation of the S^z = 0 sector (`crosscheck.py dense-heis`) gives the same value as `ed_spin.py`
for N = 8, 12 and 16 (N = 16: -28.569185442467102).

## Cross-checks of the three results

* `Heisenberg/chain_24_P`: Bethe ansatz, `bethe_xxx.py 24 P 30`: -42.680058066148944 (Pauli). Difference 5.6e-14
  (relative 1.3e-15).
* `TFIsing/chain_8_P_0.5`: dense full diagonalisation -8.509082235140275; Jordan-Wigner free-fermion solution,
  lower of the two fermion-parity sector minima (even sector, antiperiodic fermions) -8.509082235140285.
  Odd-sector minimum -8.507626387639503, which is the first excited level.
* `TFIsing/chain_8_P_2`: dense full diagonalisation -17.01816447028054; Jordan-Wigner -17.01816447028056.
  Odd-sector minimum -15.015252775279004 (the first excited level).

## Commands

    pip install numpy scipy mpmath
    sh run_all.sh

Individual runs:

    python ed_spin.py tfi  --Lx 8  --bc P --h 0.5 --out logs/tfi_chain_8_P_0.5
    python ed_spin.py tfi  --Lx 8  --bc P --h 2   --out logs/tfi_chain_8_P_2
    python ed_spin.py heis --Lx 24 --bc P         --out logs/heis_chain_24_P

`bethe_xxx.py` is QMBL's own script from `checks/bethe-heisenberg-chain/`, copied unchanged (Apache-2.0).
The 24-site Heisenberg run takes about 45 s and peaks at about 2.8 GB of memory.
