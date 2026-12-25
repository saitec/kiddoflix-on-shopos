"""Final render driver: farm.py <outdir> <samples> <pct>. Coarse-to-fine order, small chunks, every frame verified against the draft."""
import subprocess, sys, os, time, json, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import finish, perform as P
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out,spp,pct=sys.argv[1],sys.argv[2],sys.argv[3]; D=f'{R}/build/{out}'; os.makedirs(D,exist_ok=True)
seen=[]
for st in(16,8,4,2,1): seen+=[f for f in range(0,P.N,st) if f not in seen]
def tiles(p,n=(6,10)):
    a=finish.rd(p).clip(0,8); h,w,_=a.shape; return a[:h//n[0]*n[0],:w//n[1]*n[1]].reshape(n[0],h//n[0],n[1],w//n[1],3).mean((1,3))
def shot(f): return sum(f>=c for c in P.CUTS)
MEAN={g:float(finish.rd(f'{R}/build/anim/{g:04d}.exr').clip(0,8).mean()) for g in range(0,P.N,3)}; LIVE=[g for g in MEAN if MEAN[g]>.1] # some draft frames came out black
def ref(f): # nearest live draft frames of the same shot
    c=sorted((g for g in LIVE if shot(g)==shot(f)),key=lambda g:abs(g-f)); d=abs(c[0]-f); a=[g for g in c[:2] if abs(g-f)<=3] or c[:1]
    return np.mean([tiles(f'{R}/build/anim/{g:04d}.exr') for g in a],0),d
def good(f):
    p=f'{D}/{f:04d}.exr'
    try: a,(b,d)=tiles(p),ref(f); k=2.6 if shot(f)==1 else 1.8 if shot(f) in(3,5) else 1 if d<=3 else 1.8; r=np.abs(np.log((a.mean(-1)+.02)/(b.mean(-1)+.02))); return abs(np.log((a.mean()+.005)/(b.mean()+.005)))<.12*k and np.quantile(r,.9)<.30*k and np.isfinite(a).all()
    except Exception as e: return False
def busy():
    t=subprocess.run(['ps','-Ao','args'],capture_output=True,text=True).stdout; return any('Blender' in l.split(' -')[0] and (' -P ' in l or '--python' in l) and 'src/scene.py' not in l for l in t.splitlines() if not l.startswith('/bin/'))
# ---- other laptops: they ask for frames over the local network and send EXRs back (token in the path; frames only, nothing else is readable or writable)
import http.server, threading, secrets, tarfile, re
LOCK=threading.RLock(); LEASE={}; REMOTE={}; PORT=8765; MAXB=80*2**20
TOKF=f'{R}/build/farm.token'
if not os.path.exists(TOKF): open(TOKF,'w').write(secrets.token_urlsafe(24)); os.chmod(TOKF,0o600)
TOK=open(TOKF).read().strip(); BUNDLE=f'{R}/build/bundle.tar'
def bundle():
    with tarfile.open(BUNDLE+'.t','w') as t:
        for p in ['src/scene.py','src/perform.py','src/worker.py']+['build/geo/'+n for n in sorted(os.listdir(f'{R}/build/geo')) if n.endswith('.npz')]+PERF: t.add(f'{R}/{p}',p)
    os.replace(BUNDLE+'.t',BUNDLE)
PERF=['refs/audio_long.wav']
def left(): # frames nobody has finished or is working on
    t=time.time(); return [f for f in seen if f not in ok and tries.get(f,0)<4 and LEASE.get(f,0)<t]
class H(http.server.BaseHTTPRequestHandler):
    timeout=120
    def log_message(s,*a): pass
    def out(s,c,b=b'',t='application/json'): s.send_response(c); s.send_header('Content-Type',t); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
    def parts(s):
        p=s.path.split('/'); return p[2:] if len(p)>2 and secrets.compare_digest(p[1].encode(),TOK.encode()) else None
    def do_GET(s):
        p=s.parts()
        if p==['bundle.tar']: 
            s.send_response(200); s.send_header('Content-Length',str(os.path.getsize(BUNDLE))); s.end_headers()
            with open(BUNDLE,'rb') as f:
                while (b:=f.read(1<<20)): s.wfile.write(b)
        elif p and p[0]=='next' and len(p)==2 and p[1].isdigit():
            with LOCK:
                fs=left()[::-1][:min(12,int(p[1]))]
                for f in fs: LEASE[f]=time.time()+1800
            s.out(200,json.dumps(dict(frames=sorted(fs),done=len(ok)==P.N,spp=spp,pct=pct)).encode())
        else: s.out(404)
    def do_PUT(s):
        p=s.parts(); n=int(s.headers.get('Content-Length') or 0)
        if not p or len(p)!=2 or p[0]!='frame' or not re.fullmatch(r'\d{4}',p[1]) or int(p[1])>=P.N or not 0<n<MAXB: return s.out(404)
        f=int(p[1]); t=f'{D}/{f:04d}.part'; b=s.rfile.read(n)
        if len(b)!=n: return s.out(400)
        with LOCK:
            if f in ok: return s.out(200,b'"already done"')
            open(t,'wb').write(b); os.replace(t,f'{D}/{f:04d}.exr'); g=good(f); LEASE.pop(f,None)
            if g: ok.add(f); REMOTE[f]=1
            else: tries[f]=tries.get(f,0)+1
        print(f'{len(ok)}/{P.N} remote frame {f} {"ok" if g else "BAD"} ({len(REMOTE)} from the other laptop)',flush=True); s.out(200,json.dumps('ok' if g else 'bad').encode())
bundle()
ok=set(f for f in seen if os.path.exists(f'{D}/{f:04d}.exr') and good(f)); tries={}
if os.environ.get('SHARE'): threading.Thread(target=http.server.ThreadingHTTPServer(('0.0.0.0',PORT),H).serve_forever,daemon=True).start()
t0=time.time()
while True:
    if not [f for f in seen if f not in ok and tries.get(f,0)<4]: break
    w0=time.time(); quiet=time.time() # start only after the GPU has been free for 10 s, so waiting sessions go first; after 12 min of waiting, take the next opening
    while True:
        if busy(): quiet=time.time()
        w=time.time()-w0
        if time.time()-quiet>=(12 if w<720 else .3) or w>5400: break
        time.sleep(.3)
    with LOCK:
        todo=left()[:10]
        for f in todo: LEASE[f]=time.time()+3300
    if not todo: time.sleep(5); continue # the rest is being rendered on the other laptop
    c=time.time(); 
    try: subprocess.run([os.environ.get('BLENDER','/Applications/Blender.app/Contents/MacOS/Blender'),'-b','--factory-startup','-P',f'{R}/src/scene.py','--','still',','.join(map(str,sorted(todo))),D,spp,pct],stdout=open(f'{D}/blender.log','a'),stderr=subprocess.STDOUT,timeout=3000)
    except subprocess.TimeoutExpired: print('timeout',flush=True)
    bad=[]
    for f in todo:
        with LOCK:
            LEASE.pop(f,None); tries[f]=tries.get(f,0)+1
            if good(f): ok.add(f)
            else: bad.append(f)
    print(f'{len(ok)}/{P.N} chunk {time.time()-c:.0f}s waited {w:.0f}s total {(time.time()-t0)/60:.0f}min bad {bad}',flush=True)
print('COMPLETE' if len(ok)==P.N else 'INCOMPLETE',sorted(set(seen)-ok),flush=True)
