# Holstein single polarons: QMBL's run of the code submitted in issue #19

RULES.md §8.3 (deterministic variational calculation) and §8.4 (review). This folder holds QMBL's run of the submitted code, not code of QMBL's own.

- Code: https://github.com/jjoshua2/open-problems at commit d81560ff01268602cc0a7cf8e934af3a05b85e28, folder `qmbl-holstein-polaron`, file `holstein1.py` (SHA-256 `e1ca20ea769275dfa0ff78dc955005bbeb508bf3b103980a13ce01236ed14bb7`). It was read before the run.
- Commands: the 17 commands of the issue, run one after the other by `run19.sh`. Python 3.13.5, numpy 2.5.5, scipy 1.18.1, installed before the sandbox started.
- Sandbox: `sbx.sh` (the same script as `checks/j1j2-6x6-issue-13/`), inside `unshare -rmn` (no network) and a systemd scope with MemoryMax = 64G and CPUQuota = 800%. Home, scratch, the user runtime directory and /tmp were empty tmpfs mounts, and the environment was empty.
- Hardware: AMD EPYC 9554, 2026-12-17, 57 CPU-minutes, peak memory 2.6 GB.
- Result (`run.log`): every run built the same basis as the submission (the same number of states), and every energy agrees with the submitted value to a relative 3.7e-15 or better. The residuals are below 2e-14.

Each energy is the lowest eigenvalue of H in a finite subspace of the instance's Hilbert space, so it is an upper bound (`variational`).
