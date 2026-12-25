"""linear EXR -> bloom, lens, AgX, grain -> PNG.  finish.py <indir> <outdir> [frames]"""
import sys, os, numpy as np, OpenEXR, PyOpenColorIO as ocio, glob
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
EXPO=0.; CFG=os.environ.get('BLENDER_OCIO','/Applications/Blender.app/Contents/Resources/5.3/datafiles/colormanagement/config.ocio'); _p=None
def disp():
    global _p
    if _p is None:
        c=ocio.Config.CreateFromFile(CFG); t=ocio.DisplayViewTransform(src='Linear Rec.709',display='sRGB',view='AgX'); g=ocio.GroupTransform()
        try: look=ocio.LookTransform(src='Linear Rec.709',dst='Linear Rec.709',looks='AgX - Medium High Contrast'); 
        except Exception: look=None
        t.setLooksBypass(True); lv=ocio.LegacyViewingPipeline(); lv.setDisplayViewTransform(t); lv.setLooksOverrideEnabled(True); lv.setLooksOverride('AgX - Medium High Contrast'); _p=lv.getProcessor(c).getDefaultCPUProcessor()
    return _p
def rd(p):
    with OpenEXR.File(p) as f:
        ch=f.channels(); return np.ascontiguousarray((ch['RGB'].pixels if 'RGB' in ch else np.stack([ch[k].pixels for k in 'RGB'],-1)).astype(np.float32))
def one(a):
    src,dst=a; im=rd(src); im=np.nan_to_num(im,posinf=100.).clip(0,400); h,w,_=im.shape; s=w/1920
    small=im[:h//4*4,:w//4*4].reshape(h//4,4,w//4,4,3).mean((1,3)); lum=small.max(-1,keepdims=True); hi=small*np.clip((lum-.9)/(lum+1e-6),0,1); hi=np.minimum(hi,40.)
    b=sum(k*np.stack([gaussian_filter(hi[...,c],r*s/4) for c in range(3)],-1) for r,k in((4,.10),(12,.055),(36,.030),(110,.014)))
    B=np.stack([zoom(b[...,c],(h/b.shape[0],w/b.shape[1]),order=1) for c in range(3)],-1); im=im+B*np.array([1.,.88,.72])
    y,x=np.mgrid[0:h,0:w].astype(np.float32); u=(x-w/2)/(w/2); v=(y-h/2)/(w/2); r2=u*u+v*v
    for c,k in((0,.0007),(2,-.0007)): im[...,c]=map_coordinates(im[...,c],[y+v*k*r2*w/2,x+u*k*r2*w/2],order=1,mode='nearest')
    im*=(1-.30*np.clip(r2/1.3,0,1)**1.2)[...,None]*2**EXPO; im=np.ascontiguousarray(im.astype(np.float32)); disp().applyRGB(im); L=(im*np.array([.2126,.7152,.0722],np.float32)).sum(-1,keepdims=True); im=np.clip(L+(im-L)*1.32,0,1); im=np.clip(im-.055*(1-im)**5,0,1); im=im+.16*im*(1-im)*(2*im-1)*1.6
    g=np.random.default_rng(int(''.join(filter(str.isdigit,os.path.basename(src))) or 0)); n=gaussian_filter(g.normal(size=(h,w)),.6*s); im=im+(n/n.std()*.0085*(1-.5*im.mean(-1)))[...,None]
    Image.fromarray((im.clip(0,1)*255+g.random((h,w,1))).clip(0,255).astype(np.uint8)).save(dst,compress_level=2)
if __name__=='__main__':
    i,o=sys.argv[1:3]; os.makedirs(o,exist_ok=True); J=[(p,f'{o}/{os.path.basename(p)[:-4]}.png') for p in sorted(glob.glob(i+'/*.exr'))]; J=[j for j in J if not os.path.exists(j[1]) or os.path.getmtime(j[1])<os.path.getmtime(j[0])]
    with ProcessPoolExecutor(6) as ex: list(ex.map(one,J))
    print(len(J),'finished')
