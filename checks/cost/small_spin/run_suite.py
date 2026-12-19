#!/usr/bin/env python3
"""Run the small-spin matrix in separate processes; preserve logs and failures."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
REFS = json.loads((HERE / "references.json").read_text())
MODELS = ("ed", "dmrg", "rbm", "rbmsymm", "gcnn", "vit")
PILOT = ["--steps", "80", "--samples", "128", "--chains", "32", "--discard",
         "8", "--warmup", "10", "--cg-maxiter", "30", "--chunk", "128",
         "--eval-chunk", "1024", "--sweeps", "12"]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--models", choices=MODELS, nargs="+", default=list(MODELS))
    p.add_argument("--all-j1j2", action="store_true", help="include all 19 J1J2 instances instead of J2=0.5")
    p.add_argument("--full", action="store_true", help="use original 2000-step training budget instead of CPU pilot")
    p.add_argument("--seed", type=int, default=20260921)
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    manifest = []
    for instance in REFS:
        if instance.startswith("J1J2/") and not args.all_j1j2 and not instance.endswith("_0.5"):
            continue
        for model in args.models:
            stem = instance.replace("/", "_") + "_" + model
            output = args.out / (stem + ".json")
            log = args.out / (stem + ".log")
            if output.exists():
                raise FileExistsError(f"Use a fresh output directory: {output}")
            cmd = [sys.executable, str(HERE/"benchmark.py"), "--instance", instance,
                   "--model", model, "--out", str(output), "--seed", str(args.seed)]
            if not args.full:
                cmd += PILOT
            with log.open("w") as f:
                completed = subprocess.run(cmd, stdout=f, stderr=subprocess.STDOUT)
            status = json.loads(output.read_text())["status"] if completed.returncode == 0 else "failed"
            manifest.append(dict(instance=instance, model=model, status=status,
                                 returncode=completed.returncode, log=log.name, command=cmd))
            (args.out/"manifest.json").write_text(json.dumps(manifest, indent=2)+"\n")
            print(instance, model, status, flush=True)
    return any(x["status"] == "failed" for x in manifest)


if __name__ == "__main__":
    sys.exit(main())
