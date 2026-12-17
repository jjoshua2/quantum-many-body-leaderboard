# J1J2/square_36_P_0.35: QMBL's run of the code submitted in issue #13

RULES.md §8.3 (deterministic exact solution) and §8.4 (review). This folder holds QMBL's run of the submitted code, not code of QMBL's own.

- Code: https://github.com/jjoshua2/open-problems at commit 9c42198ea9ab5a995a3a96f385cee3d40447c7e5, folder `qmbl-ed-j1j2-36`, file `ed_j1j2.py` (SHA-256 `ad76feab5adc9c7a6eddae425a8dd2a893de8e61ccd9fd1be89a6d85d84383e7`). It was read before the run (2026-12-16).
- Command: `python -I ed_j1j2.py --L 6 --J2 0.35 --threads 8 --out out/sq36_035`. Python 3.13.5, numpy 2.5.5, numba 0.68.1, installed before the sandbox started.
- Sandbox: `sbx.sh` in this folder, inside `unshare -rmn` (no network) and a systemd scope with MemoryMax = 48G and CPUQuota = 800%. Home, scratch, the user runtime directory and /tmp were empty tmpfs mounts, and the environment was empty.
- Hardware: AMD EPYC 9554, 8 threads, 3173 s, on 2026-12-16.
- Result (`sq36_035.json`, `run.log`): E_total (S·S) = −19.637451952778946, E/N = −0.5454847764660818, Pauli total −78.54980781111578. Residual estimate 1.4e-7 after 55 Lanczos iterations.
- Agreement: the result is identical in all digits to the submitted log (`logs/sq36_035.log` at the commit), and so is every Lanczos value the log prints.

The sector (S^z = 0, k = (0, 0), C4v A1, even under spin inversion) is assumed to hold the ground state, as in the published 6 x 6 exact diagonalizations. Becca, Capriotti, Parola & Sorella (arXiv:0905.4854, Table 1.1) print E0 = −0.54548 for this cluster, which agrees with this result to its printed digits.
