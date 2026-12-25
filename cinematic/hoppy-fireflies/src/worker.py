"""Render worker for another laptop. Run with Blender's own Python: worker.py <server url with token> <blender binary>. Stop: create a file called STOP next to src/."""
import sys, os, json, time, subprocess, urllib.request
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); U,B=sys.argv[1].rstrip('/'),sys.argv[2]; D=f'{R}/out'; os.makedirs(D,exist_ok=True)
def call(p,data=None):
    for k in range(6):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(f'{U}/{p}',data=data,method='PUT' if data else 'GET'),timeout=180).read())
        except Exception as e: err=e; time.sleep(5*(k+1))
    raise SystemExit(f'lost the main laptop: {type(err).__name__}')
n=4
while not os.path.exists(f'{R}/STOP'):
    j=call(f'next/{n}'); fs=j['frames']
    if j['done']: print('ALL DONE',flush=True); break
    if not fs: time.sleep(20); continue
    t=time.time()
    subprocess.run([B,'-b','--factory-startup','-P',f'{R}/src/scene.py','--','still',','.join(map(str,fs)),D,j['spp'],j['pct']],stdout=open(f'{R}/blender.log','a'),stderr=subprocess.STDOUT,timeout=3000)
    dt=time.time()-t; res={}
    for f in fs:
        p=f'{D}/{f:04d}.exr'
        if os.path.exists(p): res[f]=call(f'frame/{f:04d}',open(p,'rb').read()); os.remove(p)
        else: res[f]='missing'
    print(f'{len(fs)} frames {dt:.0f}s {dt/len(fs):.0f}s each {res}',flush=True); n=max(2,min(12,round(300/(dt/len(fs)))))
