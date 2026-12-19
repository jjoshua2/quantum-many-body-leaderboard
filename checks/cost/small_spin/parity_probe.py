#!/usr/bin/env python3
"""Separate diagnostic: project an already-trained TFI wavefunction to even parity.

The full TFI basis is ordered by ascending binary mask, so reversal flips all
spins. Projection is a physical symmetry operation, not supervised fitting to ED.
"""
import json
import sys
from pathlib import Path
import numpy as np
import benchmark as b


def main():
    if "--instance" not in sys.argv or not sys.argv[sys.argv.index("--instance")+1].startswith("TFIsing/"):
        raise SystemExit("Use a TFIsing instance")
    if "--model" not in sys.argv or sys.argv[sys.argv.index("--model")+1] not in ("rbm", "rbmsymm", "gcnn", "vit"):
        raise SystemExit("Use a neural model")
    evaluate = b.evaluate
    def with_parity(psi, H, ground, E):
        metrics = evaluate(psi, H, ground, E)
        psi = np.asarray(psi).reshape(-1)
        psi = psi / np.linalg.norm(psi)
        parity = float(np.vdot(psi, psi[::-1]).real)
        projected = (psi + psi[::-1]) / 2
        metrics["spin_flip_parity"] = parity
        metrics["even_sector_weight"] = (1+parity)/2
        metrics["even_projected"] = evaluate(projected, H, ground, E)
        return metrics
    b.evaluate = with_parity
    b.main()

if __name__ == "__main__":
    main()
