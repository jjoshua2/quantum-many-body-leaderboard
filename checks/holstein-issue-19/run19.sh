#!/bin/bash
# The 17 commands of QMBL issue #19, one after the other, inside the review sandbox.
cd "$SBX/qmbl-holstein-polaron"
P="$SBX/venv/bin/python -I holstein1.py"
while read -r args; do
  echo "=== $args"; $P $args
done <<'L'
--N 4 --w 0.5 --g 0.707106781187 --gen 25
--N 4 --w 0.5 --g 1 --gen 25
--N 4 --w 0.5 --g 1.09544511501 --gen 30
--N 6 --w 1 --g 1 --gen 20
--N 6 --w 1 --g 1.41421356237 --gen 25
--N 16 --w 1 --g 1.41421356237 --gen 19
--N 30 --w 0.5 --g 0.574456264654 --gen 20
--N 30 --w 0.5 --g 0.812403840464 --gen 20
--N 30 --w 0.5 --g 0.994987437107 --gen 20
--N 30 --w 0.5 --g 1.14891252931 --gen 20
--N 30 --w 0.5 --g 1.28452325787 --gen 25 --R 5
--N 30 --w 0.5 --g 1.40712472795 --gen 35 --R 4
--N 30 --w 0.5 --g 1.51986841536 --gen 35 --R 4
--N 30 --w 0.5 --g 1.62480768093 --gen 35 --R 4
--N 30 --w 0.5 --g 1.72336879396 --gen 35 --R 4
--N 32 --w 1 --g 1 --gen 16
--N 32 --w 1 --g 1.41421356237 --gen 19
L
echo ALL-DONE
