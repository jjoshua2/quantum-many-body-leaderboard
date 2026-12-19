# Small-spin solver diagnostics

This is a research benchmark, **not** a new leaderboard submission. The five 16-spin
exact ground states submitted by jjoshua2 (open-problems commit a4378772,
`qmbl-ed-small-spin`) and 19 existing 4x4 periodic J1-J2 exact values
(`checks/cost/ed/results/`) are independent answer keys.
The script reconstructs explicit Pauli Hamiltonians and checks those numbers before each run.

## What the tests measure

- ED independently solves the sparse spin Hamiltonian and records its two lowest
  eigenvalues' gap, eigenpair residual, and full sector dimension. TFI uses all
  65,536 configurations; the SU(2)-symmetric 16-spin cases use all 12,870 Sz=0
  configurations. The latter includes a component of every spin multiplet.
- RBM, symmetric RBM, GCNN and ViT reuse the architectures in ../run_nqs.py and
  ../vit.py. Open-square symmetries are the eight actual spatial automorphisms,
  not translations across missing edges. TFI uses single-spin flips; Heisenberg
  and J1-J2 use exchanges with the Marshall gauge. Independent sampled Hamiltonian
  row checks account for that gauge. Existing ViT assumes 2x2 square patches;
  the 1D ring is explicitly incompatible, rather than silently using a new model.
- DMRG uses the same TeNPy two-site method class as ../run_dmrg.py, with explicit
  open-grid or periodic-ring/grid interactions in a finite MPS. It starts from an
  alternating-spin product state and increases bond dimension. Dense MPS tensor
  entry counts include symmetry zeros; these are not equivalent to the independent
  real-parameter count of a neural network.

Neither variational solver is taught the ED coefficients. After training, every
basis configuration is enumerated to get energy, energy variance and squared
overlap (fidelity) against the independent ED state. These evaluations do not have
Monte Carlo standard errors; `sigma: null` means deterministic enumeration, not
zero uncertainty across independently trained seeds. Training's last sampled
energy and its error bar are separately recorded and are not final energies.
Exact evaluation is a diagnostic for small systems, not a scalable large-system
method. Energy error per site is Pauli total error / 16; to convert the
Heisenberg/J1J2 numbers to S dot S per site divide by 64 instead.

The CPU pilot uses the same 80 steps, 128 samples per step, 32 chains, discard 8,
10-step warmup to learning rate .01, CG cap 30, one fixed seed 20260921 for neural
models (and Cholesky where small enough). This deliberately short run is not a
convergence claim, nor a compute-equivalent comparison against the original
2000-step H100 protocol. New CPU timings include setup, ED, compilation,
training, exact evaluation and concurrent CPU load. Do not infer GPU scaling
from them. A different seed may change rankings. The DMRG ladder instead uses
chi=8,16,32,64 with up to 12 sweeps per rung, plus separate higher-bond checks
for the ring and J1-J2 at J2=0.5. The first five DMRG results were obtained
before adding explicit MPS canonicalization; they passed both independent energy
checks. Canonicalization was added after the initial frustrated J1-J2 attempt
failed the MPO-vs-enumerated consistency check at chi=32. The rerun passed.
Small negative energy errors around floating point roundoff are numerical zero.

## Run

From the repository root with a Python 3.12 virtual environment:

```sh
python -m pip install -r checks/cost/small_spin/requirements.txt
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
export JAX_PLATFORMS=cpu
export XLA_FLAGS=--xla_cpu_multi_thread_eigen=false
python checks/cost/small_spin/run_suite.py --out /tmp/spin-pilot
# All 24 reference ED computations (five plus J1-J2 ladder):
python checks/cost/small_spin/run_suite.py --models ed --all-j1j2 --out /tmp/spin-ed
# Longer neural comparison (GPU recommended; unset CPU-specific variables first):
python checks/cost/small_spin/run_suite.py --models rbm rbmsymm gcnn vit --full --out /tmp/spin-full
# Higher-bond DMRG check:
python checks/cost/small_spin/benchmark.py --instance J1J2/square_16_P_0.5 \
  --model dmrg --chi 32 64 128 256 --sweeps 15 --out /tmp/spin-j1j2-extended.json
```

For full protocol, use the existing 2000 steps, 4096 samples, 1024 chains,
discard 16, CG cap 300, 200 warmup steps; the original H100 implementation has
additional recovery logic and final MCMC evaluation rather than enumeration.
Repeated seeds, matched wall-clock scaling curves, and per-model convergence
are needed before comparing ultimate performance. Set explicit affinity with
taskset if needed. NetKet 3.22.4 had an import-time annotation error under this
Python; 3.23.0 imports and was used for the pilot.

`existing_results.json` is a snapshot of existing published data and four
historical H100 cost runs on J2=.5. These are **not** fresh CPU runs and should
not be conflated with them. `pilot_results.json` records fresh results and
coverage, including any missing runs. `ed_all.json` records the 24 independent
reference confirmations. The full J1-J2 ladder has exact reference checks; the
fresh neural/DMRG pilot is restricted to J2=.5.

## Results of this pilot

28 validated model/instance pairs: all compatible model pairs for the five
original cases, plus RBM, symmetric RBM, GCNN and DMRG on J1-J2 at J2=.5.
The ring ViT is incompatible and the J1-J2 ViT CPU pilot was not run (its existing
H100 result is archived). Two extended DMRG runs at chi<=256 essentially matched
ED on the ring and J1-J2. In addition to the 24 exact confirmations, the file
`j1j2_existing_ladder.json` compares the archived approximate methods across
all 19 J1-J2 values, without a fresh training run. They are distinct from the pilot.

The h=1 TFI symmetric RBM runs had a tiny energy error but only 50.08% ground-state
fidelity. `parity_probe.py` reruns the same seed/budget, then projects the trained
amplitudes onto the even global spin-flip symmetry sector using psi(s)+psi(-s).
This is not a fit to the ED state. Fidelity rose to 99.96%, despite a slightly
larger energy error. It is a separate diagnostic in the collected JSON, not a
replacement of the original result. Reproduce with:

```sh
python checks/cost/small_spin/parity_probe.py --instance TFIsing/square_16_O_1 \
  --model rbmsymm --steps 80 --samples 128 --chains 32 --discard 8 --warmup 10 \
  --cg-maxiter 30 --chunk 128 --out /tmp/parity-h1.json
```
