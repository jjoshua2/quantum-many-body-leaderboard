#!/usr/bin/env python3
"""Small-spin diagnostic: independent ED, existing NetKet architectures and TeNPy DMRG.

No exact wavefunction is used during training. All final metrics are evaluated
by enumeration against the same physical Pauli Hamiltonian.
"""
from __future__ import annotations

import argparse
import functools
import json
import os
from pathlib import Path
import platform
import sys
import time

START = time.perf_counter()
import numpy as np
from scipy import sparse
from scipy.sparse.linalg import eigsh

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
REFS = json.loads((HERE / "references.json").read_text())
N = 16
MODELS = ("rbm", "rbmsymm", "gcnn", "vit", "dmrg", "ed")


def spec(instance):
    kind, name = instance.split("/")
    ring = kind == "Heisenberg"
    tfi = kind == "TFIsing"
    if ring:
        edges = [(i, (i + 1) % N, 1.) for i in range(N)]
        sub = np.arange(N) % 2 == 0
        field = 0.
    else:
        periodic = not tfi
        j2 = float(name.rsplit("_", 1)[1]) if periodic else 0.
        field = float(name.rsplit("_", 1)[1]) if tfi else 0.
        edges = []
        for x in range(4):
            for y in range(4):
                i = 4*x+y
                for dx, dy, j in [(1,0,1.),(0,1,1.),(1,1,j2),(1,-1,j2)]:
                    a,b = x+dx,y+dy
                    if j and (periodic or 0<=a<4 and 0<=b<4):
                        edges.append((i, 4*(a%4)+(b%4), j))
        sub = np.array([(x+y)%2 == 0 for x in range(4) for y in range(4)])
    assert len({tuple(sorted((i,j))) for i,j,_ in edges}) == len(edges)
    return kind, edges, field, sub


def exact(instance):
    kind, edges, h, sub = spec(instance)
    masks = np.arange(1<<N, dtype=np.int64)
    spins = 2*((masks[:,None] >> np.arange(N)) & 1)-1
    if kind != "TFIsing":
        spins = spins[spins.sum(1)==0]
        masks = masks[ np.array([int(m).bit_count()==N//2 for m in masks]) ]
    lookup = np.full(1<<N, -1, dtype=int)
    lookup[masks] = np.arange(len(masks))
    dia = np.zeros(len(masks))
    rows, cols, vals = [], [], []
    for i,j,w in edges:
        dia += (-w if kind=="TFIsing" else w)*spins[:,i]*spins[:,j]
        if kind != "TFIsing":
            a = np.flatnonzero(spins[:,i]!=spins[:,j])
            rows.append(a); cols.append(lookup[masks[a] ^ (1<<i) ^ (1<<j)])
            vals.append(np.full(len(a),2*w))
    if kind=="TFIsing":
        for i in range(N):
            rows.append(np.arange(len(masks))); cols.append(lookup[masks ^ (1<<i)])
            vals.append(np.full(len(masks),-h))
    rows.append(np.arange(len(masks))); cols.append(np.arange(len(masks))); vals.append(dia)
    H = sparse.coo_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),
                          shape=(len(masks),len(masks))).tocsr()
    assert (H-H.T).nnz==0
    rng = np.random.default_rng(19)
    energies, vectors = eigsh(H,k=2,which="SA",tol=1e-12,v0=rng.normal(size=len(masks)))
    order=np.argsort(energies); energies,vectors=energies[order],vectors[:,order]
    E=float(energies[0]); residual=float(np.linalg.norm(H@vectors[:,0]-E*vectors[:,0]))
    if abs(E-REFS[instance])>1e-8 or residual>1e-8:
        raise ValueError(f"ED mismatch {instance}: {E}, {REFS[instance]}, {residual}")
    return H, masks, spins, vectors[:,0], dict(energy=E, dimension=len(masks),
                    gap=float(energies[1]-E), residual=residual, stored_reference=REFS[instance])


def evaluate(psi,H,ground,E):
    psi=np.asarray(psi,dtype=np.complex128).reshape(-1)
    norm=np.linalg.norm(psi)
    if not np.isfinite(norm) or norm<=0:
        raise ValueError("Invalid wavefunction")
    psi=psi/norm
    hp=H@psi
    energy=float(np.vdot(psi,hp).real)
    if energy<E-1e-8:
        raise ValueError(f"Variational energy below ED: {energy}, {E}")
    return dict(energy=energy,error_total=energy-E,error_per_site=(energy-E)/N,
                relative_error=(energy-E)/abs(E),energy_variance=float(np.linalg.norm(hp-energy*psi)**2),
                fidelity=float(abs(np.vdot(ground,psi))**2),sigma=None,
                evaluation="full basis, no sampling uncertainty")


def run_nqs(instance,name,args,H,masks,spins,ground,ref):
    import netket as nk
    import jax
    import flax
    import optax
    import run_nqs as existing
    kind,edges,h,sub=spec(instance)
    if kind=="Heisenberg":
        g=nk.graph.Chain(N,pbc=True)
    else:
        g=nk.graph.Square(4,pbc=kind!="TFIsing",max_neighbor_order=2 if kind=="J1J2" else 1)
    hi=nk.hilbert.Spin(.5,N,total_sz=None if kind=="TFIsing" else 0)
    if kind=="TFIsing":
        # Build directly in Pauli units; a single spin flip changes total Sz.
        z,x=nk.operator.spin.sigmaz,nk.operator.spin.sigmax
        ham=sum(-z(hi,i)*z(hi,j) for i,j,_ in edges)+sum(-h*x(hi,i) for i in range(N))
        sampler=nk.sampler.MetropolisLocal(hi,n_chains=args.chains)
    else:
        # Same Marshall-sign gauge as the existing J1J2 cost implementation.
        # Explicit edges keep the independent ED and sampled Hamiltonian consistent.
        z,plus,minus=nk.operator.spin.sigmaz,nk.operator.spin.sigmap,nk.operator.spin.sigmam
        ham=sum(w*z(hi,i)*z(hi,j)+2*w*(-1 if sub[i]!=sub[j] else 1)*
                (plus(hi,i)*minus(hi,j)+minus(hi,i)*plus(hi,j)) for i,j,w in edges)
        sampler=nk.sampler.MetropolisExchange(hi,graph=g,d_max=2,n_chains=args.chains)
    if name=="vit" and kind=="Heisenberg":
        return dict(status="incompatible",reason="Existing ViT expects a 2D square of 2x2 patches; no 1D architecture substitution.")
    if kind=="TFIsing" and name in ("rbmsymm","gcnn"):
        # Open edges break translations. Use only actual graph automorphisms.
        syms=g.automorphisms()
        if name=="rbmsymm":
            init=jax.nn.initializers.normal(stddev=0.01/np.sqrt(N))
            model=nk.models.RBMSymm(symmetries=syms,alpha=4,param_dtype=complex,
                                    kernel_init=init,hidden_bias_init=init)
        else:
            model=nk.models.GCNN(symmetries=syms,layers=4,features=8,param_dtype=complex)
        symmetry=f"open square automorphisms ({len(syms)})"
    else:
        model=existing.build_model(name,g)
        symmetry="translations" if name in ("gcnn","rbmsymm") else "none explicitly imposed"
    chunk=min(existing.MODELS[name]["chunk"],args.chunk)
    vs=nk.vqs.MCState(sampler,model,n_samples=args.samples,n_discard_per_chain=args.discard,
                     seed=args.seed,sampler_seed=args.seed+1,chunk_size=chunk)
    nparams=existing.count_params(vs)
    nreal=existing.count_real_params(vs)
    # Match the existing regularisation and solver switch.  Pilot budgets are
    # explicitly separate from the historical GPU protocol.
    solver=nk.optimizer.solver.cholesky if nreal<=args.samples else functools.partial(
        jax.scipy.sparse.linalg.cg,maxiter=args.cg_maxiter)
    sr=nk.optimizer.SR(qgt=nk.optimizer.qgt.QGTJacobianDense(chunk_size=chunk),solver=solver,
                      diag_shift=1e-6,diag_scale=.01)
    lr=optax.linear_schedule(0.,.01,args.warmup)
    driver=nk.driver.VMC(ham,nk.optimizer.Sgd(learning_rate=lr),variational_state=vs,preconditioner=sr)
    last={}
    bound=sum(abs(j)*(1 if kind=="TFIsing" else 3) for _,_,j in edges)+N*abs(h)
    def cb(step,log_data,driver):
        e=log_data["Energy"]
        mean=float(np.real(e.mean))
        if not np.isfinite(mean) or abs(mean)>2*bound:
            raise FloatingPointError(f"Unstable training at step {step}: {mean}")
        sigma=float(e.error_of_mean)
        last.update(step=int(step),mean=mean,sigma=sigma if np.isfinite(sigma) else None)
        if step%10==0: print(instance,name,step,mean,flush=True)
        return True
    t0=time.perf_counter()
    driver.run(n_iter=args.steps,callback=cb,show_progress=False)
    train_seconds=time.perf_counter()-t0
    # Check sampled operator against physical ED by evaluating a fixed random
    # vector in both bases/sign gauges, independent of the optimized weights.
    ns=np.asarray(hi.all_states())
    nm=(ns>0).astype(np.int64)@(1<<np.arange(N))
    inv=np.full(1<<N,-1,dtype=int); inv[nm]=np.arange(len(nm))
    order=inv[masks]; assert (order>=0).all()
    gauge=np.prod(spins[:,sub],axis=1) if kind!="TFIsing" else np.ones(len(masks))
    # Spot-check every connected state of 16 fixed configurations (no dense
    # matrix construction); compare row entries in the physical gauge.
    for ii in np.linspace(0,len(masks)-1,16,dtype=int):
        cfg=spins[ii]
        xp,mel=ham.get_conn(cfg)
        mm=(np.asarray(xp)>0).astype(np.int64)@(1<<np.arange(N))
        jj=np.searchsorted(masks,mm)
        actual=np.zeros(len(masks),dtype=complex)
        assert np.all(jj<len(masks)) and np.all(masks[jj]==mm)
        np.add.at(actual,jj,np.asarray(mel)*gauge[ii]*gauge[jj])
        if not np.allclose(actual,H.getrow(ii).toarray().ravel(),atol=1e-10):
            raise ValueError("Sampled Hamiltonian disagrees with independent ED")
    t1=time.perf_counter()
    # Always evaluate on all states, including the opposite Ising magnetisation
    # sector; do not trust an MCMC error bar near the tiny h=1 tunnelling gap.
    import jax.numpy as jnp
    chunks=[]
    for i in range(0,len(spins),args.eval_chunk):
        chunks.append(np.asarray(vs.log_value(jnp.asarray(spins[i:i+args.eval_chunk]))))
    logpsi=np.concatenate(chunks)
    psi=np.exp(logpsi-np.max(logpsi.real))*gauge
    metrics=evaluate(psi,H,ground,ref["energy"])
    return dict(status="ok",model=name,parameter_count=nparams,real_parameter_count=nreal,
                symmetry=symmetry,training=dict(steps=args.steps,samples=args.samples,
                chains=args.chains,discard=args.discard,warmup=args.warmup,seed=args.seed,
                cg_maxiter=args.cg_maxiter,lr=.01,diag_shift=1e-6,diag_scale=.01,last_sampled=last,
                sampler="local" if kind=="TFIsing" else "exchange"),
                timing=dict(training_seconds=train_seconds,eval_seconds=time.perf_counter()-t1),
                versions=dict(netket=nk.__version__,jax=jax.__version__,flax=flax.__version__),**metrics)


def run_dmrg(instance,args,H,masks,spins,ground,ref):
    import tenpy
    from tenpy.models.model import CouplingMPOModel
    from tenpy.models.lattice import Chain
    from tenpy.networks.site import SpinHalfSite
    from tenpy.networks.mps import MPS
    from tenpy.algorithms import dmrg
    kind,edges,h,_=spec(instance)
    class Model(CouplingMPOModel):
        def init_sites(self,p):
            return SpinHalfSite(conserve=None if kind=="TFIsing" else "Sz")
        def init_lattice(self,p):
            return Chain(N,self.init_sites(p),bc="open",bc_MPS="finite")
        def init_terms(self,p):
            for i,j,w in edges:
                i,j=sorted((i,j))
                self.add_coupling_term((-4 if kind=="TFIsing" else 4)*w,i,j,"Sz","Sz")
                if kind!="TFIsing":
                    self.add_coupling_term(2*w,i,j,"Sp","Sm",plus_hc=True)
            if kind=="TFIsing":
                for i in range(N): self.add_onsite_term(-2*h,i,"Sx")
    M=Model({})
    psi=MPS.from_product_state(M.lat.mps_sites(),["up","down"]*(N//2),bc="finite")
    runs=[]
    t0=time.perf_counter()
    for chi in args.chi:
        params=dict(trunc_params=dict(chi_max=chi,svd_min=1e-10),mixer=True,
                    max_sweeps=args.sweeps,max_E_err=1e-9,min_sweeps=4,combine=True,max_trunc_err=1.)
        eng=dmrg.TwoSiteDMRGEngine(psi,M,params)
        E,psi=eng.run()
        psi.canonical_form()
        # Recover the physical coefficients, respecting TeNPy's charge-sorted
        # local basis rather than assuming up/down order.
        tensor=psi.get_theta(0,n=N).to_ndarray().reshape((2,)*N)
        ix=tuple(np.where(spins[:,i]>0,psi.sites[i].state_index("up"),
                          psi.sites[i].state_index("down")) for i in range(N))
        coeff=tensor[ix]
        if abs(np.linalg.norm(coeff)-1)>1e-7: raise ValueError("MPS weight outside benchmark sector")
        metrics=evaluate(coeff,H,ground,ref["energy"])
        direct=float(np.real(M.H_MPO.expectation_value(psi)))
        if abs(direct-metrics["energy"])>1e-7:
            raise ValueError(f"MPO and enumerated energies differ: {direct}, {metrics['energy']}")
        runs.append(dict(chi_max=chi,chi_reached=int(max(psi.chi)),sweeps=int(eng.sweeps),
                         parameter_count=sum(int(psi.get_B(i).size) for i in range(N)),
                         parameter_count_kind="dense MPS tensor entries (includes symmetry zeros)",
                         wall_seconds=time.perf_counter()-t0,**metrics))
        print(instance,"dmrg",chi,metrics["energy"],flush=True)
    return dict(status="ok",model="dmrg",rungs=runs,versions=dict(tenpy=tenpy.__version__),
                parameter_count=runs[-1]["parameter_count"],**{k:runs[-1][k] for k in
                ("energy","error_total","error_per_site","relative_error","fidelity","energy_variance","sigma","evaluation")})


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--instance",choices=REFS,required=True)
    p.add_argument("--model",choices=MODELS,required=True)
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--steps",type=int,default=2000)
    p.add_argument("--samples",type=int,default=4096)
    p.add_argument("--chains",type=int,default=1024)
    p.add_argument("--discard",type=int,default=16)
    p.add_argument("--warmup",type=int,default=200)
    p.add_argument("--cg-maxiter",type=int,default=300)
    p.add_argument("--chunk",type=int,default=1024)
    p.add_argument("--eval-chunk",type=int,default=1024)
    p.add_argument("--seed",type=int,default=20260921)
    p.add_argument("--chi",type=int,nargs="+",default=[8,16,32,64])
    p.add_argument("--sweeps",type=int,default=15)
    args=p.parse_args()
    if min(args.steps,args.samples,args.chains,args.chunk,args.eval_chunk,args.warmup,args.cg_maxiter)<=0 or args.samples%args.chains:
        p.error("Positive budget required; samples must be a multiple of chains")
    if sorted(set(args.chi))!=args.chi or min(args.chi)<=0: p.error("chi must increase")
    start=time.perf_counter()
    H,masks,spins,ground,ref=exact(args.instance)
    ed_seconds=time.perf_counter()-start
    if args.model=="ed":
        data=dict(status="ok",energy=ref["energy"],error_total=0.,error_per_site=0.,relative_error=0.,
                  sigma=None,energy_variance=ref["residual"]**2,fidelity=1.)
    elif args.model=="dmrg":
        data=run_dmrg(args.instance,args,H,masks,spins,ground,ref)
    else:
        data=run_nqs(args.instance,args.model,args,H,masks,spins,ground,ref)
    try:
        cpu=next(l.split(":",1)[1].strip() for l in Path("/proc/cpuinfo").read_text().splitlines() if l.startswith("model name"))
    except (OSError,StopIteration): cpu=platform.processor()
    data.update(schema="qmbl-small-spin-diagnostic-1",instance=args.instance,model=args.model,
                energy_units="Pauli total",reference=ref,ed_seconds=ed_seconds,
                wall_seconds=time.perf_counter()-START,hardware=dict(cpu=cpu,
                affinity_cores=len(os.sched_getaffinity(0)) if hasattr(os,"sched_getaffinity") else os.cpu_count(),
                device="CPU" if args.model in ("ed","dmrg") else str(__import__("jax").devices())),
                software=dict(python=platform.python_version(),numpy=np.__version__,scipy=__import__("scipy").__version__))
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(data,indent=2,allow_nan=False)+"\n")
    print(json.dumps({k:data.get(k) for k in ("instance","model","status","energy","error_per_site","fidelity","wall_seconds")}),flush=True)


if __name__=="__main__":
    main()
