#!/bin/sh
# Reproduce the three exact chain energies and their checks.
# Needs numpy and scipy (solver and cross-checks) and mpmath (Bethe ansatz).
set -e
cd "$(dirname "$0")"
mkdir -p logs
PY=${PY:-python3}
BETHE_PY=${BETHE_PY:-$PY}
run() { echo 1000 > /proc/self/oom_score_adj 2>/dev/null || true; "$@"; }
# validation on instances with exact rows
for n in 8 12 16; do run $PY ed_spin.py heis --Lx $n --bc P --out logs/check_heis_chain_${n}_P; done
run $PY ed_spin.py heis --Lx 20 --bc P --out logs/check_heis_chain_20_P
run $PY ed_spin.py heis --Lx 20 --bc O --out logs/check_heis_chain_20_O
run $PY ed_spin.py tfi --Lx 10 --bc P --h 1 --out logs/check_tfi_chain_10_P_1
# the three instances
run $PY ed_spin.py tfi --Lx 8 --bc P --h 0.5 --out logs/tfi_chain_8_P_0.5
run $PY ed_spin.py tfi --Lx 8 --bc P --h 2 --out logs/tfi_chain_8_P_2
run $PY ed_spin.py heis --Lx 24 --bc P --out logs/heis_chain_24_P
# independent cross-checks
for n in 8 12 16 20 24; do run $BETHE_PY bethe_xxx.py $n P 30 > logs/bethe_chain_${n}_P.log; cat logs/bethe_chain_${n}_P.log; done
for n in 8 12 16; do run $PY crosscheck.py dense-heis $n; done
run $PY crosscheck.py tfi 8 0.5
run $PY crosscheck.py tfi 8 2
run $PY crosscheck.py tfi 10 1
