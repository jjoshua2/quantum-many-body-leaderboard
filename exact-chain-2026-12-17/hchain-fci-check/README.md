# Independent PySCF FCI check of the Hchain/chain_N_O_R1.51178_sto3g instances

Prepared by an AI system (Grok Bot), not checked by a person.

`pyscf_hchain_fci.py` reads each instance's `data/Hchain/chain_N_O_R1.51178_sto3g.json` (spacing R in bohr,
basis STO-3G, N_up = N_dn = N/2, open chain), runs RHF and then FCI with PySCF 2.15.1, and prints the total
energy including nuclear repulsion. Logs: `logs/pyscf_fci.log`.

    python -m venv venv && venv/bin/pip install pyscf
    venv/bin/python pyscf_hchain_fci.py ../../data/Hchain/chain_{4,6,8,10,12,14}_O_R1.51178_sto3g.json

| instance | QMBL FCI (`checks/hchain-fci/comparison.md`) | PySCF FCI (this check) | difference | listed best |
|---|---|---|---|---|
| Hchain/chain_4_O_R1.51178_sto3g | -2.16756054 | -2.167560544134 | -4.1e-09 | -2.16755, VQE |
| Hchain/chain_6_O_R1.51178_sto3g | -3.20441188 | -3.204411879484 | +5.2e-10 | -3.20414, VQE |
| Hchain/chain_8_O_R1.51178_sto3g | -4.24339101 | -4.243391012647 | -2.6e-09 | -4.24252, VQE |
| Hchain/chain_10_O_R1.51178_sto3g | -5.28355245 | -5.283552451823 | -1.8e-09 | -5.28221, VQE |
| Hchain/chain_12_O_R1.51178_sto3g | -6.32441857 | -6.324418569645 | +3.6e-10 | -6.32229, VQE |
| Hchain/chain_14_O_R1.51178_sto3g | -7.36573287 | -7.365732865252 | +4.7e-09 | -7.36281, VQE |
| Hchain/chain_16_O_R1.51178_sto3g | -8.40734747 | not run | - | -8.40363, VQE |

Every difference is within the rounding of QMBL's 8-decimal values. N = 16 (165,636,900 determinants) was not
run: PySCF's Davidson solver keeps up to 12 subspace vectors and their products, 1.33 GB per vector, and the
N = 14 run (11.8 million determinants) already peaked at about 2.8 GB, so N = 16 was estimated to need well
over 9 GB. QMBL's own check script `checks/hchain-fci/fci_all.py` also uses PySCF, so this is a separate run
with a separately written driver, not a different FCI code.
