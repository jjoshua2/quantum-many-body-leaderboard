#!/usr/bin/env python3
"""Combine successful pilot JSONs and explicitly mark coverage gaps."""
import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
REFS = json.loads((HERE / "references.json").read_text())


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory", type=Path)
    p.add_argument("--out", type=Path, required=True)
    args = p.parse_args()
    records = []
    for path in sorted(args.directory.glob("*.json")):
        d = json.loads(path.read_text())
        if not isinstance(d, dict) or d.get("schema") != "qmbl-small-spin-diagnostic-1":
            continue
        records.append(dict(file=path.name, **d))
    coverage = []
    for instance in REFS:
        if instance.startswith("J1J2/") and not instance.endswith("_0.5"):
            continue
        for model in ("rbm", "rbmsymm", "gcnn", "vit", "dmrg"):
            filename = instance.replace("/", "_") + "_" + model + ".json"
            match = [r for r in records if r["file"] == filename]
            if match:
                status = match[0]["status"]
            elif instance.startswith("Heisenberg/") and model == "vit":
                status = "incompatible (existing 2D architecture)"
            elif (args.directory / filename.replace(".json", ".log")).exists():
                status = "attempted but no completed validated result"
            else:
                status = "not run"
            coverage.append(dict(instance=instance, model=model, status=status))
    args.out.write_text(json.dumps({"note":"Fresh CPU research diagnostics; one seed; see README.",
        "coverage":coverage, "runs":records}, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
