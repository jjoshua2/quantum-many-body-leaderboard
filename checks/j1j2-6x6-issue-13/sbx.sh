#!/bin/bash
# QMBL review sandbox (RULES.md 8.4): run inside `unshare -rmn --propagation private`, so there is no
# network. The submission folder is bound to /dev/shm; home, scratch, the user runtime dir and /tmp are
# hidden behind empty tmpfs mounts, and the command runs with an empty environment.
#   sbx.sh <run dir> <uid> <workdir inside run dir> <command...>
set -euo pipefail
RUN=$1; OUID=$2; WD=$3; shift 3
S=/dev/shm/qmbl-sbx-$$
mkdir -p "$S"
mount --bind "$RUN" "$S"
for d in /home/tzerweck /scratch/tzerweck "/run/user/$OUID" /tmp /var/tmp; do mount -t tmpfs tmpfs "$d"; done
cd "$S/$WD"
exec env -i PATH=/usr/bin:/bin HOME="$S" SBX="$S" NUMBA_NUM_THREADS=8 OMP_NUM_THREADS=8 NUMBA_CACHE_DIR="$S/.numba" timeout 4h "$@"
