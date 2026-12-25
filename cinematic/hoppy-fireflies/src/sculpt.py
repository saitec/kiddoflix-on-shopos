"""Characters as signed distance fields -> meshes + fur strands. Head-local units: eye line z=0, cheek half-width ~1, face looks to -Y."""
import numpy as np, sys
from pathlib import Path
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
OUT=Path(__file__).resolve().parent.parent/'build/geo'; OUT.mkdir(parents=True,exist_ok=True)
V=lambda *a:np.array(a,float)
def ell(p,c,r):
    q=p-V(*c); r=V(*r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb):
    a,b=V(*a),V(*b); d=b-a; t=np.clip(((p-a)@d)/(d@d),0,1); return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(p,f,seed=0):
    r=np.random.default_rng(seed); o=0
    for i in range(5):
        k=r.normal(size=3); k*=f*(.7+.6*r.random())/np.linalg.norm(k); o=o+np.sin(p@k+r.random()*6.28)
    return o/5
def mesh(f,lo,hi,h):
    lo,hi=V(*lo),V(*hi); ax=[np.arange(l,u,h) for l,u in zip(lo,hi)]
    vol=np.empty([len(a) for a in ax],np.float32); Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i,x in enumerate(ax[0]): vol[i]=f(np.stack([np.full_like(Y,x),Y,Z],-1))
    v,fa,_,_=marching_cubes(vol,0,spacing=(h,)*3); v=v+lo
    # gradient projection removes stair steps
    for _ in range(2): v=v-(f(v)[:,None]*grad(f,v))
    return v,fa[:,::-1]
def grad(f,p,e=2e-3):
    g=np.stack([f(p+e*np.eye(3)[i])-f(p-e*np.eye(3)[i]) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=-1,keepdims=True),1e-9)
def sample(v,f,n,rng):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]; A=np.linalg.norm(np.cross(b-a,c-a),axis=1); i=rng.choice(len(f),n,p=A/A.sum())
    u=rng.random((n,2)); s=u.sum(1)>1; u[s]=1-u[s]; return a[i]+u[:,:1]*(b-a)[i]+u[:,1:]*(c-a)[i]
def unit(x): return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-9)
def fur(roots,N,flow,length,lift,rng,clump=.26,csize=700,curl=.09,K=5):
    n=len(roots); T=flow-(flow*N).sum(1,keepdims=True)*N; T=unit(T+.12*rng.normal(size=(n,3)))
    lift=np.broadcast_to(lift,(n,)); d0=unit(N*lift[:,None]+T*(1-lift)[:,None]); L=(length*(.72+.45*rng.random(n)))[:,None]
    P=np.zeros((n,K,3)); P[:,0]=roots-N*.012; d=d0
    for k in range(1,K):
        d=unit(d+T*.22-V(0,0,.05)+curl*rng.normal(size=(n,3))*.5); P[:,k]=P[:,k-1]+d*L/(K-1)
    # clumping: tips lean towards a guide hair
    g=rng.choice(n,max(4,n//csize*12),replace=False); _,j=cKDTree(roots[g]).query(roots); off=roots[g][j]-roots
    for k in range(1,K):
        t=(k/(K-1))**1.6; tgt=P[g][j,k]; near=np.exp(-(np.linalg.norm(off,axis=1)/(L[:,0]*1.2+1e-6))**2)
        P[:,k]+=(tgt-P[:,k])*(clump*t*near*(.4+.6*rng.random(n)))[:,None]
    return P

# ---------------- expression deltas: analytic, so skin and strands move together
class Face:
    def __init__(s,zm=-.385,w=.205,curve=1.3,yb=-.30,depth=.30): s.zm,s.w,s.c,s.yb=zm,w,curve,yb
    def zs(s,x): return s.zm+s.c*x*x
    def slit(s,p,h=.016):
        x,y,z=p[...,0],p[...,1],p[...,2]; q=np.stack([x/s.w,(y+.95)/.52,(z-s.zs(x))/h],-1)
        return (np.linalg.norm(q,axis=-1)-1)*h
    def jaw(s,p):
        x,y,z=p.T; dz=z-s.zs(x); fx=np.clip(1-(x/s.w)**2,0,1)**.62; fy=ss(-y,.25,.5); wide=np.exp(-(x/.5)**4)
        lo=np.where(dz<0,1,0); d=np.zeros_like(p)
        d[:,2]=fy*np.where(lo==1,-.33*fx*np.exp(-(np.minimum(dz,0)/-.42)**2)-.02*wide*np.exp(-((dz+.35)/.3)**2)*lo, .05*fx*np.exp(-(dz/.12)**2)); d[:,1]=fy*lo*.05*fx
        return d
    def smile(s,p):
        d=np.zeros_like(p)
        for sg in(-1,1):
            c=V(sg*s.w,-.72,s.zs(s.w)); g=np.exp(-(((p-c)/V(.24,.4,.24))**2).sum(1)); d+=g[:,None]*V(sg*.035,.03,.085)
            c=V(sg*.55,-.5,-.38); g=np.exp(-(((p-c)/V(.28,.4,.22))**2).sum(1)); d+=g[:,None]*V(sg*.01,-.045,.055)
        return d
    def oh(s,p):
        x,y,z=p.T; g=np.exp(-((x/.42)**2+((z-s.zm)/.28)**2))*ss(-y,.3,.55); d=np.zeros_like(p); d[:,0]=-.62*x*g; d[:,1]=-.07*g; return d
    def all(s,p): return dict(jaw=s.jaw(p),smile=s.smile(p),oh=s.oh(p))
EYE=dict(c=(.335,-.455,-.03),r=(.288,.275,.338))
def eyehole(p,d,k=1.05,sm=.05):
    for sg in(-1,1): d=smax(d,-ell(p,(sg*EYE['c'][0],EYE['c'][1],EYE['c'][2]),np.array(EYE['r'])*k),sm)
    return d
def eyemask(p,pad=1.0):
    m=np.ones(len(p),bool)
    for sg in(-1,1): m&=(((p-V(sg*EYE['c'][0],EYE['c'][1],EYE['c'][2]))/(np.array(EYE['r'])*pad))**2).sum(1)>1
    return m
def save(name,**k): np.savez_compressed(OUT/f'{name}.npz',**{a:np.asarray(b,np.float32 if np.asarray(b).dtype.kind=='f' else np.int32) for a,b in k.items()}); print(name,{a:np.asarray(b).shape for a,b in k.items()},flush=True)
def facemesh(name,f,face,lo,hi,h,solid,colf):
    v,fa=mesh(f,lo,hi,h); inside=ss(-solid(v),.006,.022)*(np.abs(v[:,0])<face.w*1.1)*(v[:,1]<-.35)*(np.abs(v[:,2]-face.zs(v[:,0]))<.06)
    save(name,v=v,f=fa,n=grad(f,v),col=colf(v),mouth=inside,**{'d_'+k:d for k,d in face.all(v).items()}); return v,fa,inside
def strands(name,P,col,rad,face=None,extra=None):
    r=P[:,0]; D={'d_'+k:d for k,d in face.all(r).items()} if face else {}
    save(name,P=P,col=col,rad=rad,**D,**(extra or {}))

# ---------------- ear: swept flattened tube with a dished pink front
def ear(line,wid,thk,face_dir,nu=90,nv=72,dish=.62):
    from scipy.interpolate import CubicSpline
    line=np.array(line,float); t=np.linspace(0,1,len(line)); u=np.linspace(0,1,nu); C=CubicSpline(t,line)(u); T=unit(CubicSpline(t,line)(u,1))
    F=CubicSpline(t,np.array(face_dir,float))(u); F=unit(F-(F*T).sum(1,keepdims=True)*T); S=np.cross(T,F)
    W=np.interp(u,np.linspace(0,1,len(wid)),wid); from scipy.ndimage import gaussian_filter1d as gf
    W=gf(W,3,mode='nearest')*np.sqrt(np.clip(1-((u-.55)/.4506).clip(0)**2.6,0,1)); H=thk*np.sqrt(np.clip(W/max(wid),0,1))
    a=np.linspace(0,2*np.pi,nv,endpoint=False); ca,sa=np.cos(a),np.sin(a)
    x=np.sign(ca)*np.abs(ca)**.9; prof=np.where(sa>0,sa*(1-dish*2.0*np.exp(-(ca/.62)**4)),sa)
    v=C[:,None]+(S*W[:,None])[:,None]*x[None,:,None]+(F*H[:,None])[:,None]*prof[None,:,None]
    inner=np.repeat((ss(sa,.25,.6)*ss(.80-np.abs(ca),0,.12))[None],nu,0)*ss(u,.06,.16)[:,None]*ss(.93-u,0,.07)[:,None]
    i,j=np.meshgrid(np.arange(nu-1),np.arange(nv),indexing='ij'); j2=(j+1)%nv; q=np.stack([i*nv+j,i*nv+j2,(i+1)*nv+j2,(i+1)*nv+j],-1).reshape(-1,4)
    f=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); vv=v.reshape(-1,3)
    n=np.zeros_like(vv); fn=np.cross(vv[f[:,1]]-vv[f[:,0]],vv[f[:,2]]-vv[f[:,0]])
    for k in range(3): np.add.at(n,f[:,k],fn)
    n=unit(n); cen=np.repeat(C,nv,0)
    if ((vv-cen)*n).sum(1).mean()<0: f=f[:,::-1]; n=-n
    return vv,f,n,inner.reshape(-1),np.repeat(T,nv,0),np.repeat(u,nv)
def earfur(name,E,n,L,colf,rng,inL=.35,rad=.0042):
    v,f,N,inn,T,u=E; r=sample(v,f,n,rng); d,j=cKDTree(v).query(r,k=3); w=1/(d+1e-5); w/=w.sum(1,keepdims=True); g=lambda a:(a[j]*w[...,None]).sum(1)
    I=(inn[j]*w).sum(1); U=(u[j]*w).sum(1); keep=(rng.random(n)>I*.55)&(U>.02); r,NN,TT,I,U=r[keep],unit(g(N))[keep],unit(g(T))[keep],I[keep],U[keep]
    P=fur(r,NN,TT,L*(1-(1-inL)*I),.42,rng,csize=500); strands(name,P,colf(r,I,rng),np.full(len(P),rad),None,dict(u=U))

def lidfur(name,colf,rng,n=24000,L=.050):
    """unit-sphere upper lid cap (z>0 half), scaled by the eye holder"""
    p=unit(rng.normal(size=(n*2,3))); p[:,2]=np.abs(p[:,2]); p=p[p[:,2]>.05][:n]*1.075
    P=fur(p,unit(p),np.tile(V(0,.55,1.),(len(p),1)),np.full(len(p),L*1.9),.30,rng,csize=400); strands(name,P,colf(p,rng),np.full(len(P),.0095))
def whiskers(name,rng,z=-.40,col=(.05,.045,.04),n=4,L=.75):
    P=[]
    for sg in(-1,1):
        for i in range(n):
            a=V(sg*(.36+.03*i),-.82+.05*i,z+.09-.075*i); d=unit(V(sg*1.,-.22,.10-.13*i+.03*rng.normal())); t=np.linspace(0,1,9)[:,None]*L*(.8+.3*rng.random())
            P.append(a+d*t+V(0,.25,-.16)*t*t)
    P=np.array(P); strands(name,P,np.tile(V(*col),(len(P),1)),np.full(len(P),.0055))
def brows(name,rng,col,z=.42,half=.17,n=1500,thick=.034,arch=.05,tilt=.0,solid=None,cx=.33):
    for sg,s in((-1,'L'),(1,'R')):
        t=rng.random(n)*2-1; w=thick*np.sqrt(1-np.abs(t)**2.5); o=(rng.random(n)*2-1)*w
        x=t*half; c=np.stack([x+sg*cx,np.full(n,-1.2),arch*(1-t*t)+o+tilt*t+z],1)
        for _ in range(40): c[:,1]+=np.clip(solid(c),-.05,.2)*.8
        c=c-V(sg*cx,-.60,z)+V(0,-.012,0); d=np.tile(unit(V(sg*.9,-.25,.12)),(n,1)); L=.085
        P=np.stack([c+d*L*k/3+V(0,-.02,0)*np.sin(k) for k in range(4)],1)+rng.normal(size=(n,1,3))*.004; strands(f'{name}_brow{s}',P,np.tile(V(*col),(n,1)),np.full(n,.0055))

# ================= HOPPY
def hoppy():
    rng=np.random.default_rng(1); F=Face()
    def solid(p):
        d=ell(p,(0,.10,.08),(.80,.76,.68)); 
        for s in(-1,1): d=smin(d,ell(p,(s*.38,-.05,-.36),(.57,.60,.37)),.28)
        d=smin(d,ell(p,(0,-.08,-.46),(.56,.62,.35)),.26)
        for s in(-1,1): d=smin(d,ell(p,(s*.105,-.70,-.30),(.165,.15,.115)),.10)
        d=smin(d,ell(p,(0,-.60,-.52),(.19,.14,.11)),.16); return eyehole(p,d)
    f=lambda p:smax(solid(p),-F.slit(p),.012)
    blush=lambda v:sum(np.exp(-(((v-V(s*.60,-.55,-.37))/.19)**2).sum(1)) for s in(-1,1))
    def col(v): k=np.exp(-(np.abs(F.slit(v))/.022)**2)[:,None]*(v[:,1:2]<-.4); return V(.86,.78,.74)*(1-k)+V(.42,.17,.15)*k
    v,fa,ins=facemesh('hoppy_head',f,F,(-1.15,-1.05,-1.15),(1.15,1.0,.85),.0125,solid,col)
    r=sample(v,fa,420000,rng); i=cKDTree(v).query(r)[1]; mk=(ins[i]<.02)&eyemask(r,1.05)&(np.linalg.norm((r-V(0,-.86,-.17))/V(.085,.1,.06),axis=1)>1); mk&=(F.slit(r)>.010); r=r[mk]
    r=r[(r[:,1]<.45)|(rng.random(len(r))<.45)]
    N=grad(solid,r); fl=unit(r-V(0,-1.0,-.12))*V(1,1.,1)+V(0,.35,-.18)
    e=np.minimum(*[np.sqrt((((r-V(s*EYE['c'][0],EYE['c'][1],0))/np.array(EYE['r']))**2).sum(1)) for s in(-1,1)])
    muz=np.exp(-(((r-V(0,-.8,-.32))/V(.36,.3,.26))**2).sum(1)); L=.088*ss(e,1.0,1.7)*(1-.72*muz)+.028; L*=1+.35*ss(-r[:,2],.3,.8)
    P=fur(r,N,fl,L,.34,rng); b=blush(r)
    c=V(.965,.945,.915)*(1+.03*rng.normal(size=(len(r),1)))*(1-.05*np.clip(noise(r,7)[:,None],0,1)); c=c*(1-b[:,None]*.62)+V(.98,.50,.46)*b[:,None]*.62
    strands('hoppy_fur',P,np.clip(c,0,.97),np.full(len(P),.0042),F)
    pink=lambda r,I,g:np.clip(V(.965,.945,.915)*(1-I[:,None])+V(.86,.38,.36)*I[:,None]+.02*g.normal(size=(len(r),1)),0,.97)
    # upright ear and folded ear: base at origin of ear object
    A=ear([(0,0,-.1),(-.03,.02,.22),(-.05,.05,.55),(-.03,.09,.85),(.0,.12,1.02)],[.13,.235,.285,.27,.2],.085,[(.12,-1,.05)]*5)
    B=ear([(0,0,-.1),(.10,0,.20),(.32,-.03,.37),(.60,-.08,.27),(.80,-.12,-.08),(.86,-.13,-.24)],[.13,.21,.27,.31,.30,.24],.09,[(.05,-1,.0),(.10,-.95,-.4),(-.2,-.15,-1),(-.75,.45,-.7),(-.9,.65,-.2),(-.9,.65,-.1)])
    for nm,E in(('hoppy_earL',A),('hoppy_earR',B)):
        save(nm,v=E[0],f=E[1],n=E[2],inner=E[3],u=E[5]); earfur(nm+'_fur',E,85000,.10,pink,rng)
    lidfur('hoppy_lidfur',lambda p,g:np.clip(V(.965,.945,.915)*(1+.03*g.normal(size=(len(p),1))),0,.95),rng); whiskers('hoppy_whisk',rng,col=(.35,.33,.31)); brows('hoppy',rng,(.10,.075,.065),half=.125,thick=.019,z=.43,solid=solid)
    # bodies: two arm poses
    def body(arms):
        def g(p):
            d=smin(ell(p,(0,.22,-1.95),(.60,.50,.85)),ell(p,(0,.15,-1.30),(.42,.38,.35)),.25)
            for s in(-1,1):
                a,b,c=arms; m=lambda q:(s*q[0],q[1],q[2]); d=smin(d,smin(cap(p,m(a),m(b),.17,.14),cap(p,m(b),m(c),.14,.135),.05),.1)
                h=ell(p,m(c),(.19,.20,.15))
                for k in(-1,0,1): h=smin(h,ell(p,(s*c[0]+k*.105,c[1]-.14,c[2]-.02),(.072,.10,.075)),.03)
                d=smin(d,h,.05)
            return d
        return g
    for nm,arms in(('A',((.42,.05,-1.35),(.70,-.35,-1.55),(.52,-.98,-1.09))),('B',((.42,.05,-1.38),(.86,-.22,-1.62),(1.0,-.80,-1.40)))):
        g=body(arms); v,fa=mesh(g,(-1.35,-1.35,-2.7),(1.35,.85,-.9),.022); save('hoppy_body'+nm,v=v,f=fa,n=grad(g,v))
        r=sample(v,fa,210000,rng); r=r[(r[:,2]>-2.3)&(r[:,1]<.4)]; N=grad(g,r); hand=np.exp(-((np.abs(r[:,0])-arms[2][0])**2+(r[:,1]-arms[2][1])**2)/.09)
        P=fur(r,N,np.tile(V(0,.1,-1),(len(r),1))+unit(r-V(0,.2,-1.2))*V(1,-.5,0),.10*(1-.6*hand),.36,rng); strands('hoppy_bodyfur'+nm,P,np.clip(V(.96,.94,.91)*(1+.03*rng.normal(size=(len(r),1))),0,.97),np.full(len(P),.0048))

# ================= TIGER (Toto)
def stripes(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]; w=.05*noise(p*V(1,1,1),6,3)
    # cheek stripes sweep in from the back; forehead bars
    side=ss(np.sin((z+.30*y-.22*x+w)*13.5),.52,.72)*ss(x+.45*y+.5*w,.46,.60)
    fore=ss(np.sin((z*1.0+.8*x*x+w)*21),.2,.5)*ss(z,.34,.44)*ss(.30-x,0,.12)*.0
    return np.clip(side+fore,0,1)
def tiger():
    rng=np.random.default_rng(2); F=Face(zm=-.415,w=.215,curve=1.2)
    def solid(p):
        d=ell(p,(0,.10,.02),(.82,.76,.70))
        for s in(-1,1): d=smin(d,ell(p,(s*.42,-.03,-.36),(.52,.58,.37)),.26)
        for s in(-1,1): d=smin(d,ell(p,(s*.12,-.70,-.32),(.18,.165,.125)),.09)
        d=smin(d,ell(p,(0,-.58,-.54),(.22,.15,.12)),.16); d=smin(d,ell(p,(0,-.64,-.12),(.11,.12,.14)),.12); return eyehole(p,d)
    f=lambda p:smax(solid(p),-F.slit(p),.012)
    O,W_,K=V(.94,.36,.045),V(.90,.80,.64),V(.022,.009,.006)
    def paint(r):
        x,y,z=np.abs(r[:,0]),r[:,1],r[:,2]
        wh=np.clip(np.exp(-(((np.stack([x,y,z],1)-V(.12,-.75,-.42))/V(.42,.5,.27))**4).sum(1))+np.exp(-(((np.stack([x,z],1)-V(.40,.36))/V(.20,.13))**4).sum(1))*(y<-.2)+ss(-z,.60,.75),0,1)[:,None]
        c=O*(1-wh)+W_*wh; s=(stripes(r)*(1-.9*np.exp(-((x/.4)**2+((z+.4)/.35)**2)))*(y<.9))[:,None]; return c*(1-s)+K*s
    v,fa,ins=facemesh('tiger_head',f,F,(-1.15,-1.1,-1.1),(1.15,1.05,.85),.013,solid,lambda v:(lambda k:paint(v)*.8*(1-k)+V(.10,.035,.03)*k)(np.exp(-(np.abs(F.slit(v))/.022)**2)[:,None]*(v[:,1:2]<-.4)))
    r=sample(v,fa,380000,rng); i=cKDTree(v).query(r)[1]; r=r[(ins[i]<.02)&eyemask(r,1.05)&(np.linalg.norm((r-V(0,-.88,-.16))/V(.13,.12,.08),axis=1)>1)&(F.slit(r)>.010)&~((r[:,2]>.42+.12*r[:,1])&(r[:,1]>-.45))]
    N=grad(solid,r); e=np.minimum(*[np.sqrt((((r-V(s*EYE['c'][0],EYE['c'][1],0))/np.array(EYE['r']))**2).sum(1)) for s in(-1,1)]); muz=np.exp(-(((r-V(0,-.8,-.34))/V(.4,.3,.26))**2).sum(1))
    L=.115*ss(e,1.0,1.7)*(1-.7*muz)+.028; L*=1+.7*ss(np.abs(r[:,0]),.6,.95)
    P=fur(r,N,unit(r-V(0,-1.,-.1))+V(0,.3,-.2),L,.33,rng); strands('tiger_fur',P,np.clip(paint(r)*(1+.10*rng.normal(size=(len(r),1))),.004,.96),np.full(len(P),.0044),F)
    E=ear([(0,0,-.08),(.04,.0,.08),(.08,0,.22),(.10,0,.32)],[.22,.27,.27,.2],.07,[(-.1,-1,.0)]*4)
    col=lambda r,I,g:np.clip(np.where((I[:,None]>.25),V(.95,.80,.66),V(.90,.34,.045)),0,1)
    save('tiger_ear',v=E[0],f=E[1],n=E[2],inner=E[3],u=E[5]); earfur('tiger_ear_fur',E,32000,.11,col,rng,inL=.9)
    lidfur('tiger_lidfur',lambda p,g:np.clip(V(.94,.40,.07)*(1+.05*g.normal(size=(len(p),1))),0,.95),rng); whiskers('tiger_whisk',rng,col=(.75,.72,.68)); brows('tiger',rng,(.05,.022,.015),half=.14,thick=.030,z=.42,solid=solid)
    n=2600; c=rng.integers(0,9,n); a=(c-4)/4; root=np.stack([a*.20+.02*rng.normal(size=n)+.08,-.60+.02*rng.normal(size=n),.47+.02*rng.normal(size=n)],1); P=np.zeros((n,8,3)); tw=rng.normal(size=(n,3))*.015
    for k in range(8):
        t=k/7; P[:,k]=root+np.stack([a*.16*t+.06*t,0*a-.20*t+.05*t*t,.10*t-.16*t*t*(1+.5*np.cos(c*2.))],1)+tw*(1-t)
    strands('tiger_tuft',P,np.clip(V(.95,.33,.03)*(1+.12*rng.normal(size=(n,1))),0,1),np.full(n,.006))
    def arm(p): # bare forearm + fist, right side of frame
        d=smin(cap(p,(.98,.0,-1.62),(1.05,-.35,-1.95),.21,.20),cap(p,(1.05,-.35,-1.95),(.62,-.72,-1.62),.20,.18),.06); h=ell(p,(.56,-.78,-1.55),(.235,.21,.215))
        for k in range(4): h=smin(h,ell(p,(.40+.02*k,-.90,-1.42-.085*k),(.115,.09,.056)),.022)
        return smin(d,smin(h,ell(p,(.55,-.95,-1.38),(.12,.08,.07)),.03),.05)
    v,fa=mesh(arm,(.1,-1.15,-2.3),(1.4,.3,-1.2),.018); save('tiger_arm',v=v,f=fa,n=grad(arm,v))
    r=sample(v,fa,60000,rng); s=(ss(np.sin((r[:,0]*.9+r[:,2]*.7)*17+2*noise(r,5,4)),.2,.5)*ss(r[:,0],.72,.82))[:,None]; P=fur(r,grad(arm,r),np.tile(V(-1,-.4,.1),(len(r),1)),np.full(len(r),.085),.3,rng); strands('tiger_armfur',P,np.clip((V(.93,.35,.045)*(1-s)+K*s)*(1+.1*rng.normal(size=(len(r),1))),.004,1),np.full(len(P),.0048))
    def shirt(p):
        d=smin(ell(p,(0,.18,-2.05),(.74,.56,.95)),ell(p,(0,.12,-1.32),(.52,.42,.32)),.22)
        for s in(-1,1): d=smin(d,cap(p,(s*.60,.10,-1.38),(s*.98,-.02,-1.66),.24,.29),.12)
        return d+.012*noise(p*V(1,1,.6),13,8)+.006*noise(p,24,9)
    v,fa=mesh(shirt,(-1.4,-.8,-2.5),(1.4,.9,-.95),.014); save('tiger_shirt',v=v,f=fa,n=grad(shirt,v))

# ================= ELEPHANT (Ella)
def elephant():
    rng=np.random.default_rng(3); F=Face(zm=-.50,w=.24)
    tr=[(0,-.66,-.10),(.01,-.90,-.24),(.04,-1.10,-.40),(.09,-1.30,-.47),(.15,-1.44,-.36)]; R=[.15,.165,.145,.125,.118]
    def trunk(p):
        d=cap(p,tr[0],tr[1],R[0],R[1])
        for i in range(1,4): d=smin(d,cap(p,tr[i],tr[i+1],R[i],R[i+1]),.03)
        return d
    def solid(p):
        d=ell(p,(0,.12,.06),(.82,.78,.72))
        for s in(-1,1): d=smin(d,ell(p,(s*.44,-.08,-.46),(.50,.52,.40)),.2)
        d=smin(d,ell(p,(0,-.42,-.66),(.34,.34,.2)),.18); d=eyehole(p,d); t=trunk(p); t=t+.0065*np.sin((p[...,2]*1.0-.35*p[...,1])*38)*ss(-p[...,1],.75,.95)
        t=smax(t,-cap(p,(.15,-1.45,-.35),(.20,-1.56,-.18),.05,.09),.03); return smin(d,t,.09)
    # mouth sits to the side of the trunk
    def mo(p): q=p.copy(); q[...,0]=q[...,0]+.10; return q
    class M(Face):
        def slit(s,p,h=.016): return Face.slit(s,mo(p),h)
        def jaw(s,p): return Face.jaw(s,mo(p))*(p[:,1]>-.86)[:,None]*V(1,1,.75)
        def smile(s,p): return Face.smile(s,mo(p))*.6*(p[:,1]>-.86)[:,None]
        def oh(s,p): return Face.oh(s,mo(p))*(p[:,1]>-.86)[:,None]
    F=M(zm=-.60,w=.19,curve=1.2); f=lambda p:smax(solid(p),-F.slit(p),.012)
    def col(v):
        c=np.tile(V(.36,.355,.43),(len(v),1))*(1+.10*noise(v,5,1)[:,None]); b=sum(np.exp(-(((v-V(s*.62,-.50,-.42))/.21)**2).sum(1)) for s in(-1,1))[:,None]; b=np.clip(b,0,1)*.75; return c*(1-b)+V(.80,.26,.30)*b
    v,fa=mesh(f,(-1.1,-1.65,-1.35),(1.1,1.05,.95),.0125); ins=ss(-solid(v),.006,.022)*(np.abs(v[:,0]+.10)<.22)*(np.abs(v[:,2]-F.zs(v[:,0]+.10))<.06)
    save('elephant_head',v=v,f=fa,n=grad(f,v),col=col(v),mouth=ins,**{'d_'+k:d for k,d in F.all(v).items()})
    r=sample(v,fa,60000,rng); r=r[eyemask(r,1.06)&(F.slit(r)>.01)&(ins[cKDTree(v).query(r)[1]]<.02)]; P=fur(r,grad(solid,r),np.tile(V(0,.3,-1),(len(r),1)),np.full(len(r),.05),.5,rng,clump=.05); strands('elephant_fuzz',P,np.tile(V(.52,.52,.62),(len(r),1)),np.full(len(P),.0016),F)
    # ears: big soft paddle, slab SDF with rippled edge
    def earf(p):
        x,y,z=p[...,0],p[...,1],p[...,2]; yy=y-.10-.18*x*x-.05*np.sin(z*4+x*2); o=np.minimum(smin(np.hypot(x-.46,(z-.12)*.92)-.56,np.hypot((x-.40)*1.05,(z+.55)*.85)-.40,.25),9)
        q=np.stack([np.maximum(o+.055,0),np.maximum(np.abs(yy)-.008,0)],-1); return np.linalg.norm(q,axis=-1)-.055+np.minimum(np.maximum(o+.055,np.abs(yy)-.008),0)+.02*np.exp(-((o+.28)/.2)**2)*(yy<0)
    v,fa=mesh(earf,(-.25,-.25,-1.15),(1.15,.65,.85),.016); n=grad(earf,v); x,z=v[:,0],v[:,2]; o=smin(np.hypot(x-.46,(z-.12)*.92)-.56,np.hypot((x-.40)*1.05,(z+.55)*.85)-.40,.25)
    save('elephant_ear',v=v,f=fa,n=n,inner=ss(-o,.07,.15)*(n[:,1]<-.2)*ss(x,.0,.2),u=ss(x,0,1))
    lids=lambda p,g:np.tile(V(.36,.34,.36),(len(p),1)); brows('elephant',rng,(.07,.05,.05),half=.13,thick=.020,z=.44,solid=solid)
    n=1500; c=rng.integers(0,11,n); a=(c-5)/5; n=n; root=np.stack([a*.07+.02*rng.normal(size=n),.1+.03*rng.normal(size=n),.70+0*a],1); P=np.zeros((n,9,3)); tw=rng.normal(size=(n,3))*.02; hh=.58*(1-.3*np.abs(a))*(.85+.3*rng.random(n))
    for k in range(9):
        t=k/8; P[:,k]=root+np.stack([a*.50*t**1.5,-.12*t*np.sin(c*1.7),hh*1.5*t-hh*.75*t**2.4*(.5+np.abs(a))],1)+tw*(1-.8*t)
    strands('elephant_tuft',P,np.clip(V(.075,.052,.052)*(1+.25*rng.normal(size=(n,1))),.01,1),np.full(n,.0065))
    def arms(p):
        d=9.
        for s in(-1,1):
            a=smin(cap(p,(s*.72,.05,-1.55),(s*.80,-.35,-1.92),.21,.21),cap(p,(s*.80,-.35,-1.92),(s*.27,-.78,-1.42),.21,.185),.06); h=ell(p,(s*.22,-.80,-1.34),(.20,.20,.21))
            for k in range(3): h=smin(h,ell(p,(s*.10+s*.09*k,-.93,-1.22-.02*k),(.062,.085,.09)),.03)
            d=np.minimum(d,smin(a,h,.05))
        return d+.004*noise(p,30,2)
    v,fa=mesh(arms,(-1.2,-1.15,-2.3),(1.2,.4,-1.0),.02); save('elephant_arms',v=v,f=fa,n=grad(arms,v))
    def shirt(p):
        d=smin(ell(p,(0,.2,-2.0),(.70,.55,.9)),ell(p,(0,.12,-1.32),(.50,.42,.32)),.22)
        for s in(-1,1): d=smin(d,cap(p,(s*.55,.10,-1.36),(s*.80,.0,-1.62),.24,.275),.1)
        return d+.010*noise(p*V(1,1,.6),13,5)
    v,fa=mesh(shirt,(-1.3,-.8,-2.5),(1.3,.9,-.95),.014); save('elephant_shirt',v=v,f=fa,n=grad(shirt,v))
def props():
    def bow(p):
        d=ell(p,(0,-.02,0),(.085,.10,.095)); 
        for s in(-1,1):
            q=np.stack([s*p[...,0],p[...,1]*1.7,p[...,2]],-1); w=cap(q,(.05,0,0),(.27,0,0),.05,.165)
            w=w+.016*np.sin(np.arctan2(q[...,2],q[...,0]+.02)*11)*ss(q[...,0],.03,.16)*(1-.6*ss(q[...,0],.2,.4)); d=smin(d,w,.025)
        return d
    v,fa=mesh(bow,(-.55,-.25,-.3),(.55,.25,.3),.0085); save('bow',v=v,f=fa,n=grad(bow,v))
    def tie(p):
        q=p*V(1,1.6,1); return smin(ell(p,(0,-.44,-1.24),(.10,.09,.085)),cap(q,(0,-.80,-1.32),(.03,-1.05,-2.1),.07,.17),.02)
    v,fa=mesh(tie,(-.4,-.95,-2.4),(.4,-.2,-1.0),.012); save('tie',v=v,f=fa,n=grad(tie,v))
    def collar(p):
        d=9.
        for s in(-1,1):
            q=np.stack([s*p[...,0],p[...,1],p[...,2]],-1); u=unit(V(.75,-.05,-.62)); a=V(.03,-.40,-1.13); r=q-a; al=r@u; n=unit(V(.35,-.85,.35)); h=r@n; w=r@np.cross(u,n)
            o=np.maximum(np.abs(al-.24)-.24,np.abs(w)-(.17-.12*np.clip(al/.48,0,1))); d=np.minimum(d,np.maximum(o,np.abs(h+.35*(al-.2)**2+.5*w*w)-.02)-.018)
        return d
    v,fa=mesh(collar,(-.6,-.8,-1.7),(.6,.1,-.8),.012); save('collar',v=v,f=fa,n=grad(collar,v))
if __name__=='__main__': {'props':props,'hoppy':hoppy,'tiger':tiger,'elephant':elephant}[sys.argv[1]]()
