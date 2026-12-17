# Copyright 2026 jjoshua2. Licensed under the Apache License, Version 2.0 (SPDX-License-Identifier: Apache-2.0).
"""Independent RHF + FCI check of QMBL Hchain/chain_N_O_R1.51178_sto3g instances with PySCF.

  python pyscf_hchain_fci.py ../../data/Hchain/chain_4_O_R1.51178_sto3g.json [...]

The geometry, spacing, basis and electron counts are read from the instance JSON. The spacing R in the
instance params is in bohr (the instance note says R = 0.8 Angstrom = 1.51178 bohr). Open chain: atom i at
(0, 0, i R). Charge 0, spin N_up - N_dn. Prints one JSON line per instance: total FCI energy including
nuclear repulsion (Hartree), RHF energy, <S^2>.
"""
import json, sys, time
from pyscf import gto, scf, fci, lib

lib.num_threads(2)
for path in sys.argv[1:]:
    d = json.load(open(path))
    p = d["params"]
    N, R = d["n_sites"], p["R"]
    assert d["model"] == "Hchain" and d["boundary"] == "O", d["instance_id"]
    t = time.time()
    mol = gto.M(atom=[("H", (0.0, 0.0, i * R)) for i in range(N)], unit="Bohr",
                basis=p["basis"].lower().replace("-", ""), charge=0, spin=p["N_up"] - p["N_dn"], verbose=0)
    assert mol.nelectron == p["N_up"] + p["N_dn"], (mol.nelectron, p)
    mf = scf.RHF(mol)
    mf.conv_tol = 1e-12
    e_rhf = mf.kernel()
    cisolver = fci.FCI(mf)  # builds h1e, eri in the MO basis and adds nuclear repulsion
    cisolver.conv_tol = 1e-11
    e_fci, ci = cisolver.kernel()
    ss, mult = cisolver.spin_square(ci, mol.nao, mol.nelec)
    print(json.dumps({"instance": d["instance_id"], "N": N, "R_bohr": R, "basis": p["basis"],
                      "nao": mol.nao, "nelec": list(mol.nelec), "E_nuc": mol.energy_nuc(),
                      "E_RHF": e_rhf, "E_FCI": e_fci, "S2": ss, "seconds": round(time.time() - t, 1)}), flush=True)
