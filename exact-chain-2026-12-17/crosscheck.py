# Copyright 2026 jjoshua2. Licensed under the Apache License, Version 2.0 (SPDX-License-Identifier: Apache-2.0).
"""Independent cross-checks for the chain solves (not the submitted solver).

  python crosscheck.py tfi N h        dense full diagonalisation of H = -sum_i Z_i Z_{i+1} - h sum_i X_i on the
                                      periodic N-site ring, plus the Jordan-Wigner free-fermion solution in both
                                      fermion-parity sectors.
  python crosscheck.py dense-heis N   dense diagonalisation of H = sum_i S_i.S_{i+1} (S.S units) in the full
                                      S^z = 0 sector of the periodic N-site ring.

Jordan-Wigner. With X_j = 1 - 2 n_j (fermions count the X = -1 states), Z_j = K_j (f_j + f_j^dag) with the string
K_j = prod_{l<j} X_l, the bulk bonds are Z_j Z_{j+1} = (f_j^dag - f_j)(f_{j+1}^dag + f_{j+1}). The ring bond is
Z_N Z_1 = -(f_N^dag - f_N)(f_1^dag + f_1) * prod_j X_j and prod_j X_j = (-1)^Nf, so the fermions obey
antiperiodic boundary conditions in the even-parity sector and periodic ones in the odd-parity sector.
The quadratic form is diagonalised numerically (pairing form / BdG), which fixes the occupation of the unpaired
k = 0 and k = pi modes of the periodic sector without a separate rule: a sector's ground state is its
Bogoliubov vacuum if that vacuum has the sector's fermion parity, otherwise the vacuum plus its cheapest
quasiparticle.
"""
import sys
import numpy as np


def ring_bonds(N):
    return sorted({(min(i, (i + 1) % N), max(i, (i + 1) % N)) for i in range(N)})


def tfi_dense(N, h):
    s = np.arange(1 << N, dtype=np.int64)
    diag = np.zeros(len(s))
    for i, j in ring_bonds(N):
        diag -= 1.0 - 2.0 * (((s >> i) ^ (s >> j)) & 1)
    H = np.diag(diag)
    for i in range(N):
        H[s ^ (1 << i), s] -= h
    return np.linalg.eigvalsh(H)


def jw_fock_sector_minima(N, h):
    """Lowest energy in each fermion-parity sector, by building the Jordan-Wigner-transformed Hamiltonian as a
    dense operator in the 2^N-dimensional fermion Fock space (bit j set = fermion on site j+1) and diagonalising
    the even- and odd-particle-number blocks separately. Independent of the analytic mode formulas: the only
    inputs are the JW operator identities Z_j = K_j (f_j + f_j^dag), K_j = prod_{l<j} X_l, X_j = 1 - 2 n_j."""
    D = 1 << N

    def fop(j):
        M = np.zeros((D, D))
        for x in range(D):
            if (x >> j) & 1:
                M[x ^ (1 << j), x] = 1 - 2 * (bin(x & ((1 << j) - 1)).count('1') % 2)
        return M
    F = [fop(j) for j in range(N)]
    I = np.eye(D)
    X = [I - 2 * F[j].T @ F[j] for j in range(N)]
    Z = []
    for j in range(N):
        K = I.copy()
        for l in range(j):
            K = K @ X[l]
        Z.append(K @ (F[j] + F[j].T))
    H = -h * sum(X)
    for j in range(N):
        H = H - Z[j] @ Z[(j + 1) % N]
    assert np.abs(H - H.T).max() < 1e-12
    nf = np.array([bin(x).count('1') for x in range(D)])
    out = []
    for odd in (False, True):
        sel = np.where((nf % 2) == (1 if odd else 0))[0]
        w = np.linalg.eigvalsh(H[np.ix_(sel, sel)])
        out.append((float(w[0]), float(w[1])))
    full = np.linalg.eigvalsh(H)
    return out, full  # [(even min, even next), (odd min, odd next)], full spectrum


def majorana_bdg(N, h, odd):
    """Diagonalise the quadratic Hamiltonian through its 2N Majorana operators.
    gamma_{2j-1} = f_j + f_j^dag, gamma_{2j} = i (f_j - f_j^dag): Hermitian, {gamma_a, gamma_b} = 2 delta_ab.
    f_j + f_j^dag = gamma_{2j-1}; f_j^dag - f_j = i gamma_{2j}.
    Bulk bond: Z_j Z_{j+1} = (f_j^dag - f_j)(f_{j+1} + f_{j+1}^dag) = i gamma_{2j} gamma_{2j+1}.
    Ring bond: Z_N Z_1 = -(f_N^dag - f_N)(f_1 + f_1^dag) * P, P = (-1)^Nf = -i gamma_{2N} gamma_1 * P... use P sector value:
      Z_N Z_1 = -P * i gamma_{2N} gamma_1, with P = +1 (even) or -1 (odd).
    Field: X_j = 1 - 2 n_j = -i gamma_{2j-1} gamma_{2j}  (since i(f^dag - f)(f + f^dag)... checked numerically).
    Any quadratic Majorana Hamiltonian H = (i/4) sum_ab A_ab gamma_a gamma_b with A real antisymmetric has
    single-particle energies +-eps, eps >= 0 from the eigenvalues of iA, and the Bogoliubov vacuum energy is
    -1/4 sum |eigenvalues of iA|... computed as -1/2 sum_{eps>0} eps."""
    n = 2 * N
    A = np.zeros((n, n))  # H = (i/4) sum A_ab gamma_a gamma_b

    def add(a, b, coef_of_i_gamma_a_gamma_b):
        # term c * i * gamma_a gamma_b = (i/4) * ... : c i g_a g_b = (i/4)(4c) ... so A_ab += 2c, A_ba -= 2c
        A[a, b] += 2 * coef_of_i_gamma_a_gamma_b
        A[b, a] -= 2 * coef_of_i_gamma_a_gamma_b

    const = 0.0
    g = lambda j, part: 2 * j + part  # part 0: gamma_{2j-1} index; part 1: gamma_{2j} index
    P = -1.0 if odd else 1.0
    for j in range(N):
        k = (j + 1) % N
        # -Z_j Z_{j+1}
        if k != 0:
            add(g(j, 1), g(k, 0), -1.0)        # -i gamma_{2j} gamma_{2j+1}
        else:
            # ring: Z_N Z_1 = -P * (f_N^dag - f_N)(f_1 + f_1^dag) = -P * i gamma_{2N} gamma_1
            add(g(j, 1), g(k, 0), P)            # -Z_N Z_1 = -(-P i ...) = P i gamma gamma
        # -h X_j. X_j = 1 - 2n_j. Check: (f + f^dag) and i(f - f^dag): n = f^dag f.
        # gamma_{2j-1} gamma_{2j} = (f + f^dag) i (f - f^dag) = i[f f - f f^dag + f^dag f - f^dag f^dag] = i[-(1-n) + n] = i(2n-1)
        # so 1 - 2n = i gamma_{2j-1} gamma_{2j}.
        add(g(j, 0), g(j, 1), -h)              # -h X_j = -h i gamma_{2j-1} gamma_{2j}
    ev = np.linalg.eigvals(1j * A)
    ev = np.sort(ev.real)
    assert np.abs(ev + ev[::-1]).max() < 1e-9
    eps = ev[ev > 1e-10]
    E_vac = -0.5 * eps.sum()
    return E_vac, eps.min() if len(eps) else 0.0, A


def heis_dense(N):
    states = [v for v in range(1 << N) if bin(v).count('1') == N // 2]
    idx = {v: k for k, v in enumerate(states)}
    D = len(states)
    H = np.zeros((D, D))
    for a, v in enumerate(states):
        for i, j in ring_bonds(N):
            bi, bj = (v >> i) & 1, (v >> j) & 1
            H[a, a] += 0.25 if bi == bj else -0.25
            if bi != bj:
                H[idx[v ^ ((1 << i) | (1 << j))], a] += 0.5
    return np.linalg.eigvalsh(H)


if __name__ == '__main__':
    if sys.argv[1] == 'tfi':
        N, h = int(sys.argv[2]), float(sys.argv[3])
        w = tfi_dense(N, h)
        print(f"TFIsing N={N} P h={h}: dense full diag E0 = {w[0]!r}, next = {w[1]!r}")
        fm, full = jw_fock_sector_minima(N, h)
        print(f"  JW Fock-space full spectrum vs spin dense spectrum: max diff {np.abs(full - w).max():.3e}")
        for odd in (False, True):
            Ev, emin, A = majorana_bdg(N, h, odd)
            print(f"  JW {'odd' if odd else 'even'}-parity sector: Bogoliubov vacuum {Ev!r}, cheapest quasiparticle {emin!r};"
                  f" Fock-space sector minimum {fm[int(odd)][0]!r}")
        g = min(fm[0][0], fm[1][0])
        print(f"  JW ground state (lower sector minimum) = {g!r}; dense - JW = {w[0] - g:.3e}")
    elif sys.argv[1] == 'dense-heis':
        N = int(sys.argv[2])
        w = heis_dense(N)
        print(f"Heisenberg N={N} P, S^z=0 dense: E0(S.S) = {w[0]!r}, Pauli = {4 * w[0]!r}, next = {w[1]!r}")
