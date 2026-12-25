"""One performance, 24 fps, frames [0,360). Everything (cast, camera, light, flies) is a function of the frame."""
import numpy as np, wave, os, math
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FPS=24; N=360
OFF=19; _C=[70,110,151,250,300]; CUTS=[c-OFF for c in _C]; # OFF: film starts 19 frames into the source beat
NFLY=64; AIR=.034; FLYEMIT=420.; FLYPOW=.55
FORCE=None # shot index held past its cut, so a shot's last frame keeps its motion blur
def shot(f):
    if FORCE is not None: return FORCE
    return sum(f>=c for c in _C)
def ss(x,a,b): t=min(max((x-a)/(b-a),0),1); return t*t*t*(10-15*t+6*t*t)
def keys(t,*K):
    if t<=K[0][0]: return K[0][1]
    for (a,u),(b,v) in zip(K,K[1:]):
        if t<=b: return u+(v-u)*ss(t,a,b)
    return K[-1][1]
def wob(t,s,f=1.): return .5*math.sin(t*2.1*f+s)+.3*math.sin(t*3.7*f+s*2.3)+.2*math.sin(t*6.1*f+s*4.1)
w=wave.open(ROOT+'/refs/audio_long.wav'); _a=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).mean(1)/32768
_e=np.array([np.sqrt((_a[i*2000:(i+1)*2000]**2).mean()) if (i+1)*2000<=len(_a) else 0 for i in range(N+OFF+4)]); _e=np.convolve(np.clip(_e/.13,0,1)**.7,[.12,.24,.28,.24,.12],'same')
def voice(f,a,b): t=f/FPS; return float(_e[int(f)])*ss(t,a-.08,a+.04)*(1-ss(t,b-.05,b+.12))
def blink(t,at): return max((1-abs(t-x)/.13) if abs(t-x)<.13 else 0 for x in at)
OPEN,SHUT=-.76,.66
def cam(cam,aim,lens,focus,fstop,roll=0): return dict(cam=cam,aim=aim,lens=lens,focus=focus,fstop=fstop,roll=roll)
def rot(p,r): # euler XYZ
    x,y,z=r; cx,sx,cy,sy,cz,sz=math.cos(x),math.sin(x),math.cos(y),math.sin(y),math.cos(z),math.sin(z)
    R=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); return R@np.array(p,float)
def hoppy(f):
    t=f/FPS; s=shot(f); br=math.sin(t*2.3)
    c=dict(pose='A',loc=[0,.74,.965+.004*br],turn=0,head=[.02,0,0],gaze=[0,0],cross=0,lid=[OPEN,OPEN],lidlo=.72,brow=[0,0],jaw=0.,smile=0.,oh=0.,ear=[[.03*wob(t,1),.03*wob(t,2)],[.04*wob(t,3),.05*wob(t,4)]])
    if s<=1:
        look=keys(t,(.25,-.34),(.6,-.34),(.85,.30),(1.45,.30),(1.75,0)); c['head']=[.03+.05*ss(t,1.7,2.1),.05*wob(t,5,.5)+.07,look*.75]; c['gaze']=[look*.6,-.10*ss(t,1.6,1.9)]
        b=blink(t,[.72,2.35]); shut=ss(t,3.15,3.42); L=OPEN+(SHUT-OPEN)*max(b,shut); c['lid']=[L,L]; c['lidlo']=.72-.12*shut
        c['brow']=[.03+.05*ss(t,2.9,3.2)-.05*ss(t,4.1,4.5),.32*(1-.6*ss(t,4.1,4.5))]
        inh=ss(t,3.35,3.75)*(1-ss(t,3.95,4.25)); c['oh']=.55*inh; c['jaw']=.34*inh; c['head'][0]-=.13*inh-.05*ss(t,4.2,4.5); c['loc'][2]+=.020*inh; c['smile']=.15+.4*ss(t,4.15,4.55)
        for e,k in zip(c['ear'],(1,.8)): e[0]+=k*(.10*inh-.10*(ss(t,3.75,4.0)*(1-ss(t,4.1,4.5))))
    elif s==2:
        c['pose']='B'; c['loc'][1]=1.02; c['lid']=[SHUT,SHUT]; c['lidlo']=.6; c['smile']=.4; op=ss(t,4.85,5.9); c['head']=[-.02-.10*op,0,.02]; c['loc'][2]+=.03*op
    else:
        c['pose']='B'; c['loc']=[0,1.02,1.0+.004*br]; v=voice(f,7.65,9.8); hop=0.
        for a in(7.72,8.42,8.98,9.4): hop+=math.exp(-((t-a)/.10)**2)
        wake=ss(t,6.55,6.95); L=SHUT+(OPEN-.05-SHUT)*wake; b=blink(t,[7.45,9.92]); L=L+(SHUT-L)*b
        joy=ss(t,7.4,7.75); c['lid']=[L,L]; c['lidlo']=.60+.14*wake-.30*joy*(1-.5*ss(t,10.4,10.9)); c['brow']=[.03+.06*wake,.10*(1-joy)]
        c['smile']=.25+.65*joy+.2*(1-wake); c['jaw']=.95*v+.10*joy; c['oh']=.22*math.exp(-((t-8.9)/.12)**2)
        c['head']=[.10-.14*wake+.045*hop*0+.05*math.sin(t*5.2)*joy*(t<9.9)-.05*v,.10*math.sin(t*2.6)*joy*(t<10.2),.10*math.sin(t*1.9+.5)*joy*(t<10.2)]; c['loc'][2]+=.020*hop
        c['gaze']=[.12*math.sin(t*1.9)*joy,.02-.22*(1-ss(t,7.3,7.6))]
        for e,k in zip(c['ear'],(1,.8)): e[0]+=k*.09*sum(math.exp(-(t-a-.10)*7)*math.sin((t-a-.10)*22) if t>a+.10 else 0 for a in(7.72,8.42,8.98,9.4,13.18))
        if s==4: g=ss(t,10.45,10.95); c['head']=[-.02-.16*g,.05*wob(t,7,.5),-.12*g+.24*ss(t,11.5,12.1)]; c['gaze']=[-.25*g+.5*ss(t,11.45,11.8),.10+.20*g]; c['smile']=.8; c['jaw']=.18; c['lid']=[OPEN-.08]*2
        if s==5:
            land=ss(t,12.95,13.25); up=1-land; c['head']=[-.13*up+.02*land+.035*math.exp(-((t-13.24)/.06)**2),-.08+.09*math.sin((t-12.4)*1.6),.10*up]
            x,y=flypath_rel(t); c['gaze']=[x*(1-land),y*(1-land)-.34*land*(1-ss(t,14.3,14.6))]; c['cross']=.36*land*(1-ss(t,14.3,14.6)); b=blink(t,[13.62]); L=OPEN-.08*land; c['lid']=[L+(SHUT-L)*b]*2; c['lidlo']=.66-.26*ss(t,14.2,14.6)
            c['smile']=.45+.55*ss(t,13.9,14.5); c['oh']=.35*land*(1-ss(t,13.8,14.2)); c['jaw']=.12+.16*land*(1-ss(t,13.7,14.1))+.38*ss(t,14.2,14.65); c['brow']=[.04+.05*land,.12*land]
            for e in c['ear']: e[0]+=.06*land*math.sin((t-13.2)*9)*math.exp(-(t-13.2)*2.5) if t>13.2 else 0
    return c
def flypath_rel(t): return (.55*(1-ss(t,12.5,13.2))*math.cos(t*2),.30*(1-ss(t,12.6,13.2)))
def friend(f,who):
    t=f/FPS; s=shot(f); sg=-1 if who=='elephant' else 1; ph=0 if sg<0 else 2.
    c=dict(loc=[0,0,0],turn=0,head=[0,0,0],gaze=[0,0],cross=0,lid=[OPEN+.1]*2,lidlo=.70,brow=[0,0],jaw=0.,smile=.1,oh=0.,ear=[[.03*wob(t,1+ph),.04*wob(t,2+ph,.7)],[.03*wob(t,3+ph),-.04*wob(t,2.2+ph,.7)]])
    b=blink(t,[1.3,3.9,7.2,9.3,11.7] if sg<0 else [2.0,5.0,8.2,10.2,12.3])
    if s<=2: c['loc']=[sg*1.27+(.02 if sg>0 else -.10),2.45,.40+.006*math.sin(t*2+ph)]; c['turn']=-sg*.12; c['gaze']=[-sg*.38,.12]; c['head']=[0,sg*.04,-sg*.05]; c['brow']=[.0,.22 if sg<0 else -.25]
    else:
        arr=math.exp(-(t-6.3)*3.2); c['loc']=[sg*(.80 if sg>0 else .80)+sg*.10*arr,1.10+.02*sg,.93+.03*(sg<0)-.05*arr+.006*math.sin(t*2.4+ph)]; c['turn']=-sg*.10
        awe=1-ss(t,8.0,8.5) if sg>0 else 1-ss(t,8.6,9.0); v=voice(f,10.35,11.65); joy=1-awe
        c['oh']=.8*awe*(sg>0)+.3*awe*(sg<0); c['jaw']=(.50*awe if sg>0 else .22*awe)+joy*(.30 if sg>0 else .30)+.6*v; c['smile']=.85*joy; c['lid']=[OPEN-.10*awe]*2; c['lidlo']=.74-.24*joy; c['brow']=[.07*awe+.03,.05]
        c['gaze']=[-sg*(.10+.18*math.sin(t*1.3+ph)),-.30*(1-ss(t,7.6,8.0))+.05]; c['head']=[.10-.12*ss(t,7.5,8.0)+.03*math.sin(t*4.7+ph)*joy,sg*.07+.04*math.sin(t*2.1+ph),-sg*.10+.05*math.sin(t*1.7+ph)]
        if s>=4: g=ss(t,10.6+.1*(sg>0),11.1); c['head']=[-.02-.15*g+.04*v,sg*.05+.03*math.sin(t*2+ph),-sg*.16*g+.05*math.sin(t*1.5+ph)]; c['gaze']=[-sg*.25*g,.05+.22*g]; c['loc'][2]+=.018*abs(math.sin(t*7+ph))*v
    L=c['lid'][0]; c['lid']=[L+(SHUT-L)*b]*2; return c
R=np.random.default_rng(11); _b=np.sort(6.55+R.random(NFLY)**.75*6.2); _th=R.random(NFLY)*6.283; _r=.35+1.35*R.random(NFLY)**.7; _z=.55+1.25*R.random(NFLY); _sp=R.random((NFLY,6)); _side=np.where(R.random(NFLY)<.72,1,-1)
def nose(c): return np.array(c['loc'])+.36*(rot([0,-1.02,.858],c['head'])+np.array([0,.12,-.95]))
def flies(f,H):
    t=f/FPS; out=[]
    for i in range(NFLY):
        b=_b[i] if i>3 else [7.0,6.8,7.6,8.3][i]; u=t-b
        if u<=0: out.append(((0,0,.215),0.)); continue
        st=np.array([(_sp[i,0]-.5)*.8,(_sp[i,1]-.5)*.4,.22]); a=_th[i]+.22*u*(1 if i%2 else -1); d=np.array([_r[i]*math.cos(a)*1.15,.95+_side[i]*(.30+.75*_sp[i,2])*(1 if _side[i]>0 else 1.35),_z[i]+.035*u])
        if i in(1,2,3): d=np.array([[-.42,.35,1.15],[.44,.40,1.05],[-.05,.25,1.55]][i-1])
        k=ss(u,0,3.0+_sp[i,3]); p=st*(1-k)+d*k; p[2]+=.10*math.sin(k*3.1416)*_sp[i,4]
        p+=np.array([.05*wob(u,i,1.3),.04*wob(u,i+9,1.1),.035*wob(u,i+20,1.5)])*min(1,u)
        tw=.62+.38*math.sin(u*(2.2+2*_sp[i,5])+i); br=min(1,u/.35)*tw
        if i==0:
            n=nose(H); orb=np.array([.40*math.cos(2.1*u),-.55+.20*math.sin(2.1*u),1.12+.12*math.sin(1.3*u)])*np.array([1,0,1])+np.array([0,.28,0]); p=st*(1-k)+orb*k
            q=ss(t,12.55,13.20); c1=n+np.array([.16,-.10,.24]); p=(1-q)**2*p+2*q*(1-q)*c1+q*q*n; off=ss(t,14.55,15.3); p=p+off*np.array([.10,-.12,.30]); br=(.85+.15*math.sin(u*3))*(.45-.15*ss(t,12.9,13.3))
        out.append((tuple(p),br))
    return out
def state(f):
    f=f+OFF; t=f/FPS; s=shot(f); H=hoppy(f); S=dict(hoppy=H,tiger=friend(f,'tiger'),elephant=friend(f,'elephant'))
    hx=np.array(H['loc'])+np.array([0,-.33,0])
    if s==0: k=ss(t,-1.5,4.4); S.update(cam((.05-.05*k,-4.35+.55*k,.98-.06*k),(0,.2,.585+.02*k),50,(0,.52,.9),2.8))
    elif s==1: k=(t-2.92)/1.7; S.update(cam((-.34+.10*k,-1.95+.13*k,.99),(.03,.74,.985),70,tuple(hx+np.array([-.05,0,.02])),2.0))
    elif s==2: k=ss(t,4.4,6.7); S.update(cam((.62-.22*k,-1.62+.16*k,.40+.20*k),(.04,.05,.44+.12*k),42,(.02,-.30,.42),2.8))
    elif s==3: k=ss(t,5.4,10.9); S.update(cam((.03-.03*k,-2.92+.26*k,.90+.02*k),(.0,.95,.80+.025*k),50,(0,.72,.98),2.8))
    elif s==4: k=ss(t,9.6,13.4); S.update(cam((-.55+.30*k,-2.30-.20*k,.62-.03*k),(0,.95,.93+.10*k),42,(0,.72,1.0),2.8))
    else: k=ss(t,12.0,15.6); S.update(cam((.26-.10*k,-1.42+.16*k,1.0),(.02,.95,1.015),66,tuple(np.array(H['loc'])+np.array([0,-.34,-.02])),2.2))
    op=ss(t,4.72,6.45); crack=ss(t,4.62,4.95); full=.25*crack+.75*ss(t,4.9,6.3)
    S['lid']=-1.35*op if s<3 else -math.radians(178)   # hinge is at the back; it swings up and lies flat behind the rim
    S['glow']=7.*full; fl=1+.05*wob(t,3,2.2); S['L_chest']=62.*full*fl
    S['L_spot']=2300.*(1-.55*ss(t,5.2,6.6)); S['L_beam']=9000.*(1. if s==0 else .30 if s==1 else .8*(1-.7*ss(t,5.2,6.4)) if s==2 else .16); S['L_rim']=34.; S['L_rim2']=24.; S['L_fill']=15.*(1-.2*full); S['L_catch']=5.; S['L_bounce']=(24. if s>2 else 0.)*fl; S['L_body']=(14. if s>2 else 0.)*fl; S['L_wash']=70. if s<3 else 42.; S['L_wall']=60. if s<3 else 45.
    S['fly']=flies(f,H); return S
