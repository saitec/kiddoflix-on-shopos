"""Builds the whole film in Blender. blender -b -P src/scene.py -- build | still <frames,> <outdir> <samples> <pct>"""
import bpy, bmesh, math, sys, os, numpy as np
from mathutils import Vector, Matrix, Euler
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GEO=ROOT+'/build/geo/'; sys.path.insert(0,ROOT+'/src')
import perform as PF
C=bpy.context; D=bpy.data
for o in list(D.objects): D.objects.remove(o)
sc=C.scene; rng=np.random.default_rng(7)
def load(n): return dict(np.load(GEO+n+'.npz'))
def link(o,parent=None):
    sc.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(n,parent=None,loc=(0,0,0),scale=(1,1,1),rot=(0,0,0)):
    o=link(D.objects.new(n,None),parent); o.location=loc; o.scale=scale; o.rotation_euler=rot; return o
# ---------- node helper
class NT:
    def __init__(s,name,blend=None):
        s.m=D.materials.new(name); s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,k,inp=None,**a):
        x=s.t.nodes.new(k)
        for q,v in a.items(): setattr(x,q,v)
        for q,v in (inp or {}).items(): s.set(x,q,v)
        return x
    def set(s,x,q,v):
        i=x.inputs[q]
        if hasattr(v,'node') : s.t.links.new(v,i)
        else:
            if hasattr(i.default_value,'__len__') and not hasattr(v,'__len__'): v=[v]*len(i.default_value)
            if hasattr(i.default_value,'__len__') and len(i.default_value)==4 and len(v)==3: v=(*v,1)
            i.default_value=v
    def math(s,op,a,b=0,c=None):
        x=s.n('ShaderNodeMath',operation=op); s.set(x,0,a); s.set(x,1,b)
        if c is not None: s.set(x,2,c)
        return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ShaderNodeValToRGB',{'Fac':f}); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*c,1) if hasattr(c,'__len__') else (c,c,c,1)
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.set(x,0,f); s.set(x,6,a); s.set(x,7,b); return x.outputs[2]
    def attr(s,n,o='Color',kind='GEOMETRY'): return s.n('ShaderNodeAttribute',attribute_name=n,attribute_type=kind).outputs[o]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0): return s.n('ShaderNodeTexNoise',{'Vector':vec,'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist}).outputs[0]
    def map(s,vec,scale=(1,1,1),loc=(0,0,0)): return s.n('ShaderNodeMapping',{'Vector':vec,'Scale':scale,'Location':loc}).outputs[0]
    def coord(s,o='Object'): return s.n('ShaderNodeTexCoord').outputs[o]
    def bump(s,h,st,dist=.01,nrm=None):
        x=s.n('ShaderNodeBump',{'Height':h,'Strength':st,'Distance':dist}); 
        if nrm: s.set(x,'Normal',nrm)
        return x.outputs[0]
    def pbr(s,**k):
        x=s.n('ShaderNodeBsdfPrincipled',{a.replace('_',' '):v for a,v in k.items()}); s.t.links.new(x.outputs[0],s.out.inputs[0]); return x
def hairmat(name,rough=.34,rad=.5,coat=.0,mul=1.):
    t=NT(name); c=t.attr('col'); 
    h=t.n('ShaderNodeBsdfHairPrincipled',{'Color':c,'Roughness':rough,'Radial Roughness':rad,'Coat':coat,'Random Roughness':.15},parametrization='COLOR',model='CHIANG'); t.t.links.new(h.outputs[0],t.out.inputs[0]); return t.m
def wood(name,dark,light,scale=1.,rough=(.28,.52),axis=0,bump=.35,coat=.0):
    t=NT(name); co=t.coord(); r=t.attr('rnd','Fac'); off=t.n('ShaderNodeCombineXYZ',{0:t.math('MULTIPLY',r,37.),1:t.math('MULTIPLY',r,11.),2:t.math('MULTIPLY',r,23.)}).outputs[0]
    v=t.n('ShaderNodeVectorMath',{0:co,1:off},operation='ADD').outputs[0]; st=[6.,6.,6.]; st[axis]=.55; p=t.map(v,[q*scale for q in st])
    warp=t.noise(p,1.3,3); rings=t.math('FRACT',t.math('MULTIPLY',warp,9.)); rings=t.ramp(rings,[(0,.15),(.55,.62),(.9,1.),(1,.15)])
    s2=[60.,60.,60.]; s2[axis]=1.6; fib=t.noise(t.map(v,[q*scale for q in s2]),1.6,5,.65); pores=t.ramp(t.noise(t.map(v,[q*scale*(1.9 if i!=axis else 2.2) for i,q in enumerate(s2)]),1.,2),[(.0,0.),(.36,0.),(.47,1.),(1,1.)])
    f=t.math('ADD',t.math('MULTIPLY',rings,.55),t.math('MULTIPLY',fib,.5)); col=t.ramp(f,[(.18,dark),(.52,[(a+b)/2 for a,b in zip(dark,light)]),(.85,light)])
    col=t.mix(1.,col,t.ramp(r,[(0,.62),(1,1.15)]),'MULTIPLY'); col=t.mix(t.math('SUBTRACT',1.,pores),col,[a*.25 for a in dark])
    big=t.noise(co,2.2/1.,4); ro=t.ramp(t.math('ADD',t.math('MULTIPLY',big,.7),t.math('MULTIPLY',fib,.35)),[(.3,rough[0]),(.75,rough[1])])
    h=t.math('ADD',t.math('MULTIPLY',f,.5),t.math('MULTIPLY',pores,.6)); t.pbr(Base_Color=col,Roughness=ro,Normal=t.bump(h,bump,.006),Coat_Weight=coat,Coat_Roughness=.18); return t.m
def fabric(name,col,scale=230.,sheen=.4,rough=.85,bump=.25,sss=0.):
    t=NT(name); co=t.coord(); x=t.n('ShaderNodeSeparateXYZ',{0:co}); w=t.math('MULTIPLY',t.math('SINE',t.math('MULTIPLY',t.math('ADD',x.outputs[0],t.math('MULTIPLY',x.outputs[1],.6)),scale)),t.math('SINE',t.math('MULTIPLY',t.math('ADD',x.outputs[2],t.math('MULTIPLY',x.outputs[1],.6)),scale)))
    base=t.attr('col') if col is None else col; base=t.mix(.35,base,t.ramp(t.noise(co,14,5),[(.3,.55),(.7,1.25)]),'MULTIPLY') ; base=t.mix(t.math('MULTIPLY_ADD',w,.10,.10),base,(0.02,.02,.02)) if True else base
    t.pbr(Base_Color=base,Roughness=rough,Sheen_Weight=sheen,Sheen_Roughness=.35,Normal=t.bump(w,bump,.004),Subsurface_Weight=sss,Subsurface_Scale=.03); return t.m
def brass():
    t=NT('brass'); co=t.coord(); n=t.noise(co,9,6,.65); sc_=t.noise(t.map(co,(40,260,60)),1,3); tar=t.ramp(n,[(.42,0.),(.68,1.)])
    col=t.mix(t.math('MULTIPLY',tar,.6),(.92,.58,.17),(.30,.14,.045)); ro=t.math('ADD',t.math('MULTIPLY_ADD',tar,.25,.17),t.math('MULTIPLY',sc_,.10))
    t.pbr(Base_Color=col,Metallic=1.,Roughness=ro,Normal=t.bump(t.math('ADD',t.math('MULTIPLY',n,.6),t.math('MULTIPLY',sc_,.15)),.22,.006)); return t.m
def skin(name,mouthcol=(.23,.022,.022),sss=.25,wr=0.,rough=.6):
    t=NT(name); co=t.coord(); m=t.attr('mouth','Fac'); c=t.mix(m,t.attr('col'),mouthcol); nr=None
    if wr:
        v1=t.n('ShaderNodeTexVoronoi',{'Vector':t.map(co,(1,1,1.5)),'Scale':17.},feature='DISTANCE_TO_EDGE').outputs[0]; v2=t.n('ShaderNodeTexVoronoi',{'Vector':co,'Scale':55.},feature='DISTANCE_TO_EDGE').outputs[0]
        h=t.math('ADD',t.ramp(v1,[(0,0.),(.10,1.)]),t.math('MULTIPLY',t.ramp(v2,[(0,0.),(.2,1.)]),.5)); h=t.math('ADD',h,t.math('MULTIPLY',t.noise(co,140,3),.35)); nr=t.bump(h,wr*.5,.005); c=t.mix(.30,c,t.ramp(h,[(.2,.55),(1.,1.12)]),'MULTIPLY')
    k=dict(Base_Color=c,Roughness=t.math('SUBTRACT',rough,t.math('MULTIPLY',m,rough-.18)),Subsurface_Weight=sss,Subsurface_Radius=(1.,.35,.2),Subsurface_Scale=.045)
    if nr: k['Normal']=nr
    t.pbr(**k); return t.m
def simple(name,col,**k): t=NT(name); t.pbr(Base_Color=col,**k); return t.m
# ---------- expression / bend modifier shared by skin and strands
def deform_group():
    g=D.node_groups.new('Expression','GeometryNodeTree'); I=g.interface; I.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); I.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=g.nodes; L=g.links; gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput'); last=None
    ids={}
    for k in('jaw','smile','oh'): ids[k]=I.new_socket(k,in_out='INPUT',socket_type='NodeSocketFloat').identifier
    ids['bend']=I.new_socket('bend',in_out='INPUT',socket_type='NodeSocketVector').identifier
    def term(nm,typ,scale_sock,vec_sock=None):
        a=N.new('GeometryNodeInputNamedAttribute'); a.data_type=typ; a.inputs[0].default_value=nm; m=N.new('ShaderNodeVectorMath'); m.operation='SCALE'
        if vec_sock is None: L.new(a.outputs[0],m.inputs[0]); L.new(scale_sock,m.inputs[3])
        else:
            q=N.new('ShaderNodeMath'); q.operation='POWER'; q.inputs[1].default_value=2.; L.new(a.outputs[0],q.inputs[0]); L.new(vec_sock,m.inputs[0]); L.new(q.outputs[0],m.inputs[3])
        return m.outputs[0]
    acc=None
    for t in[term('d_'+k,'FLOAT_VECTOR',gi.outputs[k]) for k in('jaw','smile','oh')]+[term('u','FLOAT',None,gi.outputs['bend'])]:
        if acc is None: acc=t
        else: m=N.new('ShaderNodeVectorMath'); m.operation='ADD'; L.new(acc,m.inputs[0]); L.new(t,m.inputs[1]); acc=m.outputs[0]
    sp=N.new('GeometryNodeSetPosition'); L.new(gi.outputs[0],sp.inputs['Geometry']); L.new(acc,sp.inputs['Offset']); L.new(sp.outputs[0],go.inputs[0]); return g,ids
EXPR,SID=deform_group()
def expr(o): m=o.modifiers.new('expr','NODES'); m.node_group=EXPR; return m
def addattr(d,n,a,dom):
    a=np.asarray(a,np.float32); x=d.attributes.new(n,'FLOAT_VECTOR' if a.ndim==2 else 'FLOAT',dom); x.data.foreach_set('vector' if a.ndim==2 else 'value',a.ravel())
def addcol(d,n,a,dom): a=np.c_[np.asarray(a,np.float32),np.ones(len(a),np.float32)]; x=d.attributes.new(n,'FLOAT_COLOR',dom); x.data.foreach_set('color',a.ravel().astype(np.float32))
def npmesh(name,z,mat,parent=None,col=None):
    m=D.meshes.new(name); v,f=z['v'],z['f']; m.vertices.add(len(v)); m.vertices.foreach_set('co',v.ravel().astype(np.float32)); m.loops.add(f.size); m.loops.foreach_set('vertex_index',f.ravel().astype(np.int32))
    m.polygons.add(len(f)); m.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32)); m.update(calc_edges=True); m.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    for k in z:
        if k in('mouth','inner','u') or k.startswith('d_'): addattr(m,k,z[k],'POINT')
    c=col if col is not None else z.get('col'); 
    if c is not None: addcol(m,'col',c,'POINT')
    m.materials.append(mat); return link(D.objects.new(name,m),parent)
def strands(name,mat,parent=None,thin=1.,width=1.):
    z=load(name); P=z['P']; n,K,_=P.shape
    if thin<1: s=rng.random(n)<thin; z={k:v[s] for k,v in z.items()}; P=z['P']; n=len(P); width*=thin**-.45
    h=D.hair_curves.new(name); h.add_curves([K]*n); h.position_data.foreach_set('vector',P.ravel().astype(np.float32))
    t=np.linspace(0,1,K); prof=(1-.86*t**1.6); r=(z['rad'][:,None]*width*prof[None]).ravel().astype(np.float32); h.points.foreach_set('radius',r)
    addcol(h,'col',z['col'],'CURVE')
    for k in z:
        if k=='u' or k.startswith('d_'): addattr(h,k,z[k],'CURVE')
    h.materials.append(mat); return link(D.objects.new(name,h),parent)
def bm_obj(name,bm,mat,parent=None,bevel=0.,seg=3,smooth=True):
    m=D.meshes.new(name); bm.to_mesh(m); bm.free(); m.materials.append(mat); o=link(D.objects.new(name,m),parent)
    if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),bool))
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.harden_normals=False; w=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def boxes(name,L,mat,parent=None,bevel=.008,seg=3):
    """list of (center,size[,rot]) -> one mesh with a random value per box"""
    bm=bmesh.new(); lay=bm.faces.layers.float.new('rnd')
    for q in L:
        c,s=q[0],q[1]; M=Matrix.Translation(c)@(q[2].to_matrix().to_4x4() if len(q)>2 else Matrix())@Matrix.Diagonal((*s,1)); nf=len(bm.faces); bmesh.ops.create_cube(bm,size=1,matrix=M); bm.faces.ensure_lookup_table(); r=rng.random()
        for f in bm.faces[nf:]: f[lay]=r
    return bm_obj(name,bm,mat,parent,bevel,seg)
def sphere(name,mat,parent=None,loc=(0,0,0),scale=(1,1,1),seg=48,rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=1); o=bm_obj(name,bm,mat,parent); o.location=loc; o.scale=scale; o.rotation_euler=rot; return o
def tube(name,pts,r,mat,parent=None,cyclic=False):
    c=D.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.points.foreach_set('co',np.c_[np.array(pts),np.ones(len(pts))].ravel()); s.use_cyclic_u=cyclic; s.use_smooth=True; c.materials.append(mat); c.use_fill_caps=True; return link(D.objects.new(name,c),parent)

# ================= MATERIALS
M=dict(wood=wood('mahogany',(.030,.0085,.0045),(.175,.058,.026),1.6,(.22,.48),coat=.25),lidwood=wood('lidwood',(.045,.016,.008),(.26,.105,.050),1.6,(.25,.5),coat=.2),inwood=wood('inwood',(.16,.075,.03),(.52,.30,.13),1.6,(.4,.6)),
 floor=wood('floor',(.050,.020,.0095),(.27,.125,.058),.8,(.17,.46),coat=.35),wall=wood('wall',(.020,.0085,.005),(.115,.050,.026),.35,(.5,.8),axis=2,bump=.8),brass=brass(),velvet=fabric('velvet',(.20,.006,.010),90,1.,.7,.05),
 fur=hairmat('fur'),furT=None,fine=hairmat('fine',.3,.4),skin=skin('skin'),ele=skin('ele',sss=.12,wr=.55,rough=.55),
 nose=None,tooth=simple('tooth',(.86,.82,.72),Roughness=.16,Subsurface_Weight=.4,Subsurface_Radius=(1.,.8,.6),Subsurface_Scale=.05,Coat_Weight=.4),tongue=simple('tongue',(.62,.14,.13),Roughness=.25,Subsurface_Weight=.4,Subsurface_Radius=(1.,.3,.2),Subsurface_Scale=.05),
 lash=simple('lash',(.012,.008,.007),Roughness=.45),red=fabric('bowred',(.42,.008,.008),260,.5),cream=fabric('cream',None,150,.25,.85,.2),blue=fabric('capblue',(.012,.040,.30),170,.35,.75,.3),gold=fabric('goldthread',(.75,.42,.05),300,.3,.55,.5),
 rim=simple('rim',(.035,.10,.42),Roughness=.22,Coat_Weight=.6),green=simple('carpet',(.02,.10,.045),Roughness=.95,Sheen_Weight=.5))
t=NT('furT'); t.pbr(Base_Color=t.attr('col'),Roughness=.42,Specular_IOR_Level=.35,Sheen_Weight=.25,Sheen_Roughness=.4); M['furT']=t.m
t=NT('nose'); co=t.coord(); t.pbr(Base_Color=(.78,.24,.24),Roughness=.30,Subsurface_Weight=.4,Subsurface_Radius=(1.,.35,.25),Subsurface_Scale=.05,Normal=t.bump(t.noise(co,26,3),.25,.02),Coat_Weight=.35,Coat_Roughness=.2); M['nose']=t.m
t=NT('earskin'); inn=t.attr('inner','Fac'); t.pbr(Base_Color=t.mix(inn,(.62,.52,.48),(.80,.30,.28)),Roughness=.6,Subsurface_Weight=.5,Subsurface_Radius=(1.,.3,.18),Subsurface_Scale=.07); M['earskin']=t.m
t=NT('eleear'); co=t.coord(); inn=t.attr('inner','Fac'); h=t.math('ADD',t.noise(co,9,5),t.math('MULTIPLY',t.n('ShaderNodeTexVoronoi',{'Vector':co,'Scale':34.},feature='DISTANCE_TO_EDGE').outputs[0],1.2)); t.pbr(Base_Color=t.mix(inn,(.35,.345,.42),(.72,.25,.25)),Roughness=.6,Subsurface_Weight=.35,Subsurface_Radius=(1.,.32,.2),Subsurface_Scale=.09,Normal=t.bump(h,.35,.012)); M['eleear']=t.m
t=NT('dots'); co=t.coord(); vo=t.n('ShaderNodeTexVoronoi',{'Vector':co,'Scale':8.,'Randomness':.35}); t.pbr(Base_Color=t.mix(t.ramp(vo.outputs[0],[(.22,1.),(.27,0.)]),(.80,.055,.24),(.92,.85,.85)),Roughness=.5,Sheen_Weight=.4); M['dots']=t.m
t=NT('tie'); x=t.n('ShaderNodeSeparateXYZ',{0:t.coord()}); s=t.math('SINE',t.math('MULTIPLY',t.math('ADD',x.outputs[2],t.math('MULTIPLY',x.outputs[0],.8)),26)); t.pbr(Base_Color=t.mix(t.ramp(s,[(.55,0.),(.66,1.)]),(.012,.035,.22),(.72,.42,.07)),Roughness=.55,Sheen_Weight=.3); M['tie']=t.m
def catch(t):
    n=t.n('ShaderNodeNewGeometry').outputs['Normal']; o=0.
    for d,a,k in(((-.34,-.86,.39),(.955,.972),1.5),((.27,-.93,-.24),(.990,.995),.55)):
        d=Vector(d).normalized(); q=t.n('ShaderNodeVectorMath',{0:n,1:tuple(d)},operation='DOT_PRODUCT').outputs['Value']; r=t.n('ShaderNodeMapRange',{0:q,1:a[0],2:a[1],3:0.,4:k*1.5},interpolation_type='SMOOTHSTEP').outputs[0]; o=t.math('ADD',o,r)
    return o
def eyemat(name,iris,rim_):
    t=NT(name); x=t.n('ShaderNodeSeparateXYZ',{0:t.coord()}); X,Y,Z=x.outputs; r=t.math('SQRT',t.math('ADD',t.math('MULTIPLY',X,X),t.math('MULTIPLY',Z,Z))); r=t.math('ADD',r,t.math('MULTIPLY',t.math('GREATER_THAN',Y,0.),5.))
    ang=t.math('ARCTAN2',Z,X); fv=t.n('ShaderNodeCombineXYZ',{0:t.math('MULTIPLY',t.math('COSINE',ang),7.),1:t.math('MULTIPLY',t.math('SINE',ang),7.),2:t.math('MULTIPLY',r,1.6)}).outputs[0]; fib=t.noise(fv,2.4,5,.7)
    # light collects on the lower side of an iris
    ca=t.math('MULTIPLY_ADD',Z,-1.2,.42); ir=t.mix(t.ramp(fib,[(.3,0.),(.72,1.)]),[a*.35 for a in iris],iris); ir=t.mix(1.,ir,t.ramp(ca,[(0,.30),(.55,1.3),(1,3.4)]),'MULTIPLY'); ir=t.mix(t.ramp(r,[(.60,0.),(.725,1.)]),ir,rim_)
    c=t.mix(t.ramp(r,[(.45,1.),(.50,0.)]),ir,(.002,.0015,.0015)); sclera=t.mix(t.ramp(r,[(.78,0.),(1.,1.)]),(.92,.90,.88),(.80,.66,.63)); c=t.mix(t.ramp(r,[(.725,0.),(.765,1.)]),c,sclera)
    t.pbr(Base_Color=c,Roughness=.35,Subsurface_Weight=t.ramp(r,[(.73,0.),(.77,.35)]),Subsurface_Radius=(1.,.5,.4),Subsurface_Scale=.05,Coat_Weight=1.,Coat_Roughness=.015,Coat_IOR=1.45,Emission_Color=(1.,.97,.93),Emission_Strength=catch(t)); return t.m
EYES=dict(hoppy=eyemat('eye_hoppy',(.24,.085,.028),(.012,.004,.003)),tiger=eyemat('eye_tiger',(.32,.12,.028),(.012,.005,.003)),elephant=eyemat('eye_ele',(.06,.20,.50),(.006,.014,.05)))

# ================= CHARACTERS
def lidmesh(name,mat,parent,up=1):
    bm=bmesh.new(); nu,nv=64,20; R=1.055; rows=[]
    for j in range(nv+1):
        a=(math.pi/2)*j/nv; rows.append([bm.verts.new((R*math.cos(a)*math.cos(u*2*math.pi/nu),R*math.cos(a)*math.sin(u*2*math.pi/nu),up*R*math.sin(a))) for u in range(nu)])
    for j in range(nv):
        for u in range(nu): q=[rows[j][u],rows[j][(u+1)%nu],rows[j+1][(u+1)%nu],rows[j+1][u]]; bm.faces.new(q if up>0 else q[::-1])
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); o=bm_obj(name,bm,mat,parent); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03; s.offset=-1; return o
LIDS=[]; FLATK=float(os.environ.get('FLATK','.42'))
def character(n,scale,lidcol,furred=True,thin=1.):
    R=dict(root=empty(n,scale=(scale,)*3)); NECK=Vector((0,.12,-.95)); R['neck']=empty(n+'_neck',R['root'],NECK); H=R['head']=empty(n+'_head',R['neck'],-NECK); R['expr']=[]
    z=load(n+'_head'); h=npmesh(n+'_skin',z,M['skin'] if furred else M['ele'],H); R['expr'].append(expr(h))
    f=strands(n+('_fur' if furred else '_fuzz'),(M['furT'] if n=='tiger' else M['fur']) if furred else M['fine'],H,{'hoppy':.8,'tiger':.5}.get(n,.7)); R['expr'].append(expr(f))
    lm=simple(n+'_lid',lidcol,Roughness=.6,Subsurface_Weight=.2,Subsurface_Scale=.04) if furred else simple(n+'_lid',lidcol,Roughness=.5)
    R['eyes']=[]
    for sg,s in((-1,'L'),(1,'R')):
        e=empty(f'{n}_eye{s}',H,(sg*.335,-.455,-.03),(.288,.275,.338),(0,0,0)); b=sphere(f'{n}_ball{s}',EYES[n],e,seg=96); lu=lidmesh(f'{n}_lidU{s}',lm,e,1); ll=lidmesh(f'{n}_lidD{s}',lm,e,-1)
        a=np.linspace(math.pi*1.03,math.pi*1.97,60); tube(f'{n}_lash{s}',[(1.085*math.cos(q),1.085*math.sin(q),-.01) for q in a],.040,M['lash'],lu)
        if furred: strands(n+'_lidfur',M['furT'],lu); lf=strands(n+'_lidfur',M['furT'],ll); lf.scale=(1,1,-1)
        if n=='elephant':
            for q in np.linspace(1.62,1.93,5) if sg>0 else np.linspace(1.07,1.38,5): c,s_=math.cos(q*math.pi),math.sin(q*math.pi); tube('lashes',[(1.08*c*(1+.05*k),1.08*s_*(1+.05*k),.02*k+.018*k*k) for k in range(6)],.02,M['lash'],lu)
        R['eyes'].append(dict(ball=b,up=lu,lo=ll,hold=e)); LIDS.extend([lu,ll]+[c for q in(lu,ll) for c in q.children])
    R['brow']=[]
    for sg,s in((-1,'L'),(1,'R')):
        b=strands(f'{n}_brow{s}',M['fur'],H); R['brow'].append(b); b['home']={'hoppy':(sg*.33,-.60,.43),'tiger':(sg*.33,-.60,.42),'elephant':(sg*.33,-.60,.44)}[n]
    R['tongue']=sphere(n+'_tongue',M['tongue'],H,(0,-.58,-.5),(.105,.18,.045)); return R
CH={}
H=CH['hoppy']=character('hoppy',.36,(.80,.70,.68)); h=H['head']
def nose(par,w,loc,hh=.075,dep=.075):
    o=sphere('nose',M['nose'],par,loc,(w,dep,hh))
    for v in o.data.vertices: v.co.x*=1+.42*v.co.z; v.co.z-=.18*(1-abs(v.co.x))*(v.co.z<0)
nose(h,.086,(0,-.865,-.17),.060,.065); strands('hoppy_whisk',M['fine'],h)
for s in(-1,1):
    o=boxes('tooth',[((s*.037,-.790,-.375),(.070,.045,.175))],M['tooth'],h,.026,5); o.rotation_euler=(0,0,0)
H['ears']=[]
for n,loc,rot in(('hoppy_earL',(-.30,.10,.42),(0,-.10,.10)),('hoppy_earR',(.28,.10,.44),(0,.10,-.05))):
    e=empty(n+'_piv',h,loc,(1,1,1),rot); a=npmesh(n,load(n),M['earskin'],e); b=strands(n+'_fur',M['fur'],e); H['ears'].append(dict(piv=e,rest=rot,mod=[expr(a),expr(b)]))
H['body']={}
furskin=simple('furskin',(.93,.88,.84),Roughness=.7)
for v in'AB': H['body'][v]=[npmesh('hoppy_body'+v,load('hoppy_body'+v),furskin,H['root']),strands('hoppy_bodyfur'+v,M['fur'],H['root'],.5)]
bow=npmesh('bowtie',load('bow'),M['red'],H['root']); bow.location=(0,-.56,-1.13); bow.scale=(1.18,1.1,1.15); bow.rotation_euler=(-.25,0,0); H['bow']=bow

T=CH['tiger']=character('tiger',.335,(.95,.50,.14)); h=T['head']; nose(h,.105,(0,-.875,-.18),.065,.07); strands('tiger_whisk',M['fine'],h)
for s,z,sc_,up in((-1,-.445,1.,1),(1,-.445,1.,1)):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=24,radius1=.024*sc_,radius2=.006,depth=.075*sc_,cap_ends=True); o=bm_obj('fang',bm,M['tooth'],h,.004); o.location=(s*(.10 if up>0 else .11),-.79,z+.005); o.rotation_euler=(math.pi if up>0 else 0,0,0)
    if up<0: T.setdefault('lower',[]).append((o,z))
T['ears']=[]
for s in(-1,1):
    rot=(0,s*.55,-s*.15); e=empty('tiger_ear_piv',h,(s*.70,.10,.34),(s*1.15,1.15,1.15),rot); a=npmesh('tiger_ear',load('tiger_ear'),M['earskin'],e); b=strands('tiger_ear_fur',M['furT'],e); T['ears'].append(dict(piv=e,rest=rot,mod=[expr(a),expr(b)]))
strands('tiger_tuft',M['furT'],h)
# cap: six panels, seams, brim turned to the left
capE=empty('cap',h,(0,.17,.47),(1.03,1.03,1.03),(-.24,-.10,0)); bm=bmesh.new(); nu,nv=96,28; rows=[]
def dome(a,e,k=1.): seam=1-.012*math.exp(-((((a/(2*math.pi)*6)%1)-.5)/.5)**2*0-(min((a/(2*math.pi)*6)%1,1-(a/(2*math.pi)*6)%1)/.05)**2); r=math.cos(e)**.86; return Vector((.885*r*math.cos(a)*seam,.86*r*math.sin(a)*seam,.60*math.sin(e)**.95*seam))*k
for j in range(nv): rows.append([bm.verts.new(dome(2*math.pi*i/nu,max(1e-4,(math.pi/2)*j/nv))) for i in range(nu)])
top=bm.verts.new((0,0,.60))
for j in range(nv-1):
    for i in range(nu): bm.faces.new((rows[j][i],rows[j][(i+1)%nu],rows[j+1][(i+1)%nu],rows[j+1][i]))
for i in range(nu): bm.faces.new((rows[-1][i],rows[-1][(i+1)%nu],top))
o=bm_obj('capdome',bm,M['blue'],capE); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.03
sphere('capbutton',M['gold'],capE,(0,0,.61),(.07,.07,.035)); tube('capband',[dome(a,.03,1.012) for a in np.linspace(0,2*math.pi,97)[:-1]],.016,M['blue'],capE,True)
bm=bmesh.new(); g=[]; BC=math.radians(207)
for j in range(14):
    u=j/13; row=[]
    for v in np.linspace(-1,1,49):
        a=BC+math.radians(56)*v; k=.50*u*math.sqrt(max(0,1-abs(v)**2.2)); p0=Vector((.87*math.cos(a),.85*math.sin(a),0)); d=Vector((math.cos(BC)*.75+math.cos(a)*.25,math.sin(BC)*.75+math.sin(a)*.25,0)); p=p0+d*k; p.z=.015-.16*k-.30*k*v*v; row.append(bm.verts.new(p))
    g.append(row)
for j in range(13):
    for i in range(48): bm.faces.new((g[j][i],g[j+1][i],g[j+1][i+1],g[j][i+1]))
o=bm_obj('brim',bm,M['blue'],capE); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.045; q.offset=0; q=o.modifiers.new('b','SUBSURF'); q.levels=q.render_levels=1
for w in(-.05,.05): tube('capstripe',[dome(math.radians(207)+w*(1+.6*(1-e)),e,1.008) for e in np.linspace(.10,1.45,40)],.014,M['gold'],capE)
def emblem(pts,r,cyc=True): # drawn in the plane, dropped onto the dome
    out=[]
    for x,z in pts: a0=math.radians(275)+x*1.25; out.append(dome(a0,.62+z*1.25,1.012))
    return tube('emblem',out,r,M['gold'],capE,cyc)
sh=[(-.15,.14),(-.08,.15),(0,.185),(.08,.15),(.15,.14),(.15,0),(.10,-.11),(0,-.18),(-.10,-.11),(-.15,0)]; sh=[tuple(np.array(sh[i])*(1-f)+np.array(sh[(i+1)%10])*f) for i in range(10) for f in np.linspace(0,1,6)[:-1]]; emblem(sh,.013)
def disc(cx,cz,rx,rz):
    a0=math.radians(275)+cx*1.25; p=dome(a0,.62+cz*1.25,1.008); n=Vector((p.x/.885**2,p.y/.86**2,p.z/.6**2)).normalized(); o=sphere('paw',M['gold'],capE,p,(rx,rz,.012),24); o.rotation_mode='QUATERNION'; o.rotation_quaternion=n.to_track_quat('Z','Y')
disc(0,-.04,.05,.042); [disc(x,z,.021,.027) for x,z in((-.068,.02),(-.026,.065),(.026,.065),(.068,.02))]
z=load('tiger_shirt'); v=z['v']; ax=np.abs(v[:,0]); col=np.tile([.80,.72,.58],(len(v),1)); sus=(np.abs(ax-.36)<.075)&(ax<.6); d1=(ax-.60)*.38/.475+(-(v[:,2])-1.38)*.28/.475; band=np.abs(d1-.43)<.05; col[sus|band]=(.014,.045,.30); npmesh('tiger_shirt',z,M['cream'],T['root'],col)
npmesh('tie',load('tie'),M['tie'],T['root']); z=load('collar'); npmesh('collar',z,M['cream'],T['root'],np.tile([.82,.75,.62],(len(z['v']),1)))
npmesh('tiger_arm',load('tiger_arm'),simple('tigerskin',(.45,.16,.03),Roughness=.7),T['root']); strands('tiger_armfur',M['furT'],T['root'])

E=CH['elephant']=character('elephant',.335,(.33,.32,.39),False); h=E['head']; E['tongue'].scale=(.085,.12,.035); E['tongue'].location=(-.10,-.55,-.66)
E['ears']=[]
for s in(-1,1): rot=(0,s*.05,s*-.12); e=empty('ele_ear_piv',h,(s*.66,.12,.10),(s*1.,1,1),rot); a=npmesh('ele_ear',load('elephant_ear'),M['eleear'],e); E['ears'].append(dict(piv=e,rest=rot,mod=[expr(a)]))
strands('elephant_tuft',M['fur'],h); o=npmesh('ebow',load('bow'),M['dots'],h); o.location=(0,-.22,.80); o.scale=(1.05,1.1,1.05); o.rotation_euler=(-.1,.06,0)
for s in(-1,1): tube('glass',[(s*.365+.350*math.cos(a),-.850-.05*math.cos(a)*s*-1*.8,-.03+.365*math.sin(a)) for a in np.linspace(0,2*math.pi,73)[:-1]],.022,M['rim'],h,True); tube('temple',[(s*.712,-.80,.02),(s*.78,-.66,.05),(s*.84,-.3,.06),(s*.86,.0,.05)],.018,M['rim'],h)
tube('bridge',[(x,-.885-.05*(1-(x/.05)**2),.06+.03*(1-(x/.05)**2)) for x in np.linspace(-.05,.05,9)],.02,M['rim'],h)
z=load('elephant_shirt'); v=z['v']; ax=np.abs(v[:,0]); col=np.tile([.82,.74,.60],(len(v),1)); d1=(ax-.55)*.25/.36+(-(v[:,2])-1.36)*.26/.36; col[np.abs(d1-.34)<.05]=(.70,.10,.24); col[(np.abs(ax-.34)<.09)&(ax<.55)]=(.16,.03,.28); col[(v[:,2]<-1.78)&(ax<.66)]=(.02,.06,.24); npmesh('elephant_shirt',z,M['cream'],E['root'],col)
z=load('elephant_arms'); z['col']=np.tile([.36,.355,.43],(len(z['v']),1)); npmesh('elephant_arms',z,M['ele'],E['root'])

# shoulders come up to meet the chins
for n_,dz in(('hoppy',.10),('tiger',.20),('elephant',.20)):
    for o in list(CH[n_]['root'].children):
        if o is not CH[n_]['neck']: o.location.z+=dz; o.location.y+=.04
# ================= CHEST
CHEST=empty('chest'); W,DP,HT=.5,.30,.42; g=.004; L=[]
for i in range(4): z0=.03+i*(HT-.03)/4; hz=(HT-.03)/4; L+=[((0,-DP+.02,z0+hz/2),(2*W-.02,.04,hz-g)),((0,DP-.02,z0+hz/2),(2*W-.02,.04,hz-g))]
wd=boxes('chest_planks',L,M['wood'],CHEST,.006)
L=[]
for i in range(4):
    z0=.03+i*(HT-.03)/4; hz=(HT-.03)/4
    for s in(-1,1): L.append(((s*(W-.02),0,z0+hz/2),(.04,2*DP-.085,hz-g)))
boxes('chest_sides',L,wood('sidewood',(.030,.0085,.0045),(.175,.058,.026),1.6,(.22,.48),axis=1,coat=.25),CHEST,.006); boxes('chest_floor',[((0,0,.03),(2*W-.03,2*DP-.03,.04))],M['wood'],CHEST)
L=[((s*(W-.03),-DP-.004,HT/2+.01),(.082,.022,HT-.02)) for s in(-1,1)]+[((s*(W+.004),-DP+.035,HT/2+.01),(.022,.086,HT-.02)) for s in(-1,1)]+[((s*(W+.004),DP-.035,HT/2+.01),(.022,.086,HT-.02)) for s in(-1,1)]
L+=[((0,-DP-.004,.028),(2*W+.02,.024,.05))]+[((s*(W+.004),0,.028),(.024,2*DP,.05)) for s in(-1,1)]+[((0,-DP-.002,HT-.012),(2*W+.015,.018,.022))]+[((s*(W+.002),0,HT-.012),(.018,2*DP,.022)) for s in(-1,1)]+[((0,DP+.002,HT-.012),(2*W+.015,.018,.022))]
boxes('chest_brass',L,M['brass'],CHEST,.006,3)
def rivets(P,par,r=.0125):
    for p,n in P: o=sphere('rivet',M['brass'],par,p,(r,r,r*.6),20); o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector(n).to_track_quat('Z','Y')
rivets([((s*(W-.03),-DP-.016,z),(0,-1,0)) for s in(-1,1) for z in(.12,.21,.30,.37)]+[((x,-DP-.017,.028),(0,-1,0)) for x in(-.33,-.18,.18,.33)],CHEST)
for s in(-1,1): # corner caps
    bm=bmesh.new(); pts=[(0,0),(.125,0)]+[(.125*math.cos(a),.125*math.sin(a)) for a in np.linspace(.1,math.pi/2-.1,10)]+[(0,.125)]; f=bm.faces.new([bm.verts.new((s*(W+.012-x),-DP-.018,.003+z)) for x,z in pts]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,-.010,0),verts=[q for q in r['geom'] if isinstance(q,bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm_obj('corner',bm,M['brass'],CHEST,.004); rivets([((s*(W-.035),-DP-.030,.045),(0,-1,0))],CHEST,.016)
    tube('handle',[(s*(W+.045+.012*math.sin(a)),.0+.075*math.cos(a),.24+.075*math.sin(a)-.02) for a in np.linspace(0,2*math.pi,49)[:-1]],.0135,M['brass'],CHEST,True); boxes('hbracket',[((s*(W+.022),0,.295),(.035,.07,.045))],M['brass'],CHEST,.008)
def coin(par,loc,r,th=.02):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,segments=64,radius1=r,radius2=r,depth=th,cap_ends=True); o=bm_obj('coin',bm,M['brass'],par,.004); o.location=loc; o.rotation_euler=(math.pi/2,0,0); tube('coinring',[(loc[0]+r*.7*math.cos(a),loc[1]-th*.5,loc[2]+r*.7*math.sin(a)) for a in np.linspace(0,2*math.pi,49)[:-1]],.004,M['brass'],par,True)
coin(CHEST,(0,-DP-.022,.045),.042)
LID=empty('lid',CHEST,(0,DP,HT)); a0=np.linspace(math.pi,0,8); LR=.20
def arc(a,k=0.): return (DP+k)*math.cos(a)-DP,(LR+k)*math.sin(a)**.9 if math.sin(a)>0 else 0
L=[]
for i in range(7):
    y1,z1=arc(a0[i],-.018); y2,z2=arc(a0[i+1],-.018); l=math.hypot(y2-y1,z2-z1); L.append(((0,(y1+y2)/2,(z1+z2)/2+.022),(2*W-.03,l-.003,.034),Euler((math.atan2(z2-z1,y2-y1),0,0))))
boxes('lid_planks',L,M['lidwood'],LID,.006)
for s in(-1,1):
    bm=bmesh.new(); aa=np.linspace(math.pi,0,33); prof=[]
    for a in aa:
        y,z=arc(a,.010); yi,zi=arc(a,-.030); prof.append([bm.verts.new((s*(W-.072),y,z+.022)),bm.verts.new((s*(W+.014),y,z+.022)),bm.verts.new((s*(W+.014),yi,zi+.022)),bm.verts.new((s*(W-.072),yi,zi+.022))])
    for i in range(32):
        for k in range(4): bm.faces.new((prof[i][k],prof[i][(k+1)%4],prof[i+1][(k+1)%4],prof[i+1][k]))
    bm.faces.new(prof[0]); bm.faces.new(prof[-1][::-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm_obj('lidstrap',bm,M['brass'],LID,.005)
    bm=bmesh.new(); vs=[bm.verts.new((s*(W-.03),*[c+d for c,d in zip(arc(a,-.03),(0,.02))])) for a in aa]; f=bm.faces.new(vs); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(s*.025,0,0),verts=[q for q in r['geom'] if isinstance(q,bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm_obj('lidend',bm,M['lidwood'],LID)
    P=[]
    for a in(2.9,2.45,2.0,1.57): y,z=arc(a,.012); P.append(((s*(W-.029),y,z+.022),(0,math.cos(a)*.7,math.sin(a))))
    rivets(P,LID)
boxes('lid_rim',[((0,-2*DP-.004,.012),(2*W+.015,.022,.022)),((-W-.004,-DP,.012),(.018,2*DP,.022)),((W+.004,-DP,.012),(.018,2*DP,.022))],M['brass'],LID,.005)
HASP=boxes('hasp',[((0,-2*DP-.020,-.010),(.075,.014,.105))],M['brass'],LID,.007); coin(LID,(0,-2*DP-.032,-.035),.026,.014)
# the treasure: a bed of light
t=NT('glow'); co=t.coord(); em=t.n('ShaderNodeEmission',{'Color':t.ramp(t.noise(co,7,4),[(.3,(1.,.46,.06)),(.7,(1.,.70,.20))]),'Strength':t.attr('["glow"]','Fac','OBJECT')}); t.t.links.new(em.outputs[0],t.out.inputs[0])
GLOW=boxes('glow',[((0,0,.20),(2*W-.10,2*DP-.10,.01))],t.m,CHEST,0); GLOW['glow']=0.

# ================= SET
L=[]; y=-3.2
while y<2.0:
    w=.235; x=-5+rng.random()*1.5
    while x<5: l=1.1+1.3*rng.random(); L.append(((x+l/2,y+w/2,-.03+.0025*rng.normal()),(l-.007,w-.008,.06))); x+=l
    y+=w
boxes('stage',L,M['floor'],None,.006,2); boxes('stage_lip',[((0,2.05,-.12),(10,.10,.26))],M['floor'],None,.02)
bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=2,y_segments=2,size=9); o=bm_obj('carpet',bm,M['green']); o.location=(0,8,-.42)
bm=bmesh.new(); rows=[]
nx,nz=260,130
for j in range(nz):
    z=-.5+5.2*j/(nz-1); r=[]
    for i in range(nx):
        a=-1.25+2.5*i/(nx-1); n=.10*math.sin(a*23+.6*math.sin(z*1.7+a*4)+.35*z)+.05*math.sin(a*57+1.3*math.sin(z*2.3)+z*.8)+.035*math.sin(a*131+z*3.1); rr=6.2+n; r.append(bm.verts.new((rr*math.sin(a),rr*math.cos(a)-.7,z)))
    rows.append(r)
for j in range(nz-1):
    for i in range(nx-1): bm.faces.new((rows[j][i+1],rows[j][i],rows[j+1][i],rows[j+1][i+1]))
bm_obj('wall',bm,M['wall'])
for s in(-1,1): # velvet, gathered
    bm=bmesh.new(); rows=[]
    for j in range(90):
        z=-.4+4.4*j/89; k=.62+.38*((z-.9)/3.1)**2; r=[]
        for i in range(260): u=i/259; ph=u*2*math.pi*8; r.append(bm.verts.new((s*(3.9-2.25*u*k),3.6+.13*math.sin(ph+.5*math.sin(z*1.3+u*6))+.045*math.sin(ph*2.3+z)+.25*u,z)))
        rows.append(r)
    for j in range(89):
        for i in range(259): bm.faces.new((rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]))
    bm_obj('curtain',bm,M['velvet'])
bark=wood('bark',(.012,.006,.004),(.09,.045,.025),.6,(.7,.9),axis=2,bump=1.)
for x,y,r in((-2.3,3.3,.42),(-1.1,3.9,.40),(.7,4.0,.42),(2.2,3.4,.40)):
    bm=bmesh.new(); n=96; lo=[];hi=[]
    for i in range(n): a=2*math.pi*i/n; q=r*(1+.03*math.sin(a*13)+.02*math.sin(a*29)); lo.append(bm.verts.new((x+q*math.cos(a),y+q*math.sin(a),-.42))); hi.append(bm.verts.new((x+q*math.cos(a),y+q*math.sin(a),.08)))
    for i in range(n): bm.faces.new((lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]))
    bm.faces.new(hi); bm_obj('stump',bm,bark,None,.02)

# ================= LIGHT + AIR
def lamp(n,kind,loc,target,power,col,parent=None,**k):
    l=D.lights.new(n,kind); l.energy=power; l.color=col
    for a,v in k.items(): setattr(l,a,v)
    o=link(D.objects.new(n,l),parent); o.location=loc
    if target is not None: o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
SPOT=lamp('spot','SPOT',(.15,.9,5.2),(0,.25,0),1.,(.84,.90,1.),spot_size=math.radians(25),spot_blend=.35,shadow_soft_size=.06)
BEAM=lamp('beam','SPOT',(.15,.9,5.2),(0,.25,0),1.,(.62,.78,1.),spot_size=math.radians(25),spot_blend=.25,shadow_soft_size=.05); BEAM.data.diffuse_factor=0.; BEAM.data.specular_factor=0.; BEAM.data.transmission_factor=0.; BEAM.visible_camera=False
RIM=lamp('rim','AREA',(-2.6,3.2,2.9),(0,.8,.9),1.,(.36,.55,1.),shape='RECTANGLE',size=1.6,size_y=1.0)
RIM2=lamp('rim2','AREA',(2.9,2.9,2.4),(0,.8,.9),1.,(.45,.52,1.),shape='RECTANGLE',size=1.2,size_y=1.0)
FILL=lamp('fill','AREA',(-1.8,-3.6,2.6),(0,.9,.7),1.,(.50,.62,1.),shape='DISK',size=2.6)
CATCH=lamp('catch','AREA',(.9,-3.0,2.3),(0,.9,.9),1.,(1.,.95,.9),shape='DISK',size=.35); CATCH.data.diffuse_factor=0.05; CATCH.data.volume_factor=0.; CATCH.data.transmission_factor=0.
BNC=lamp('bounce','AREA',(0,.50,.47),(0,1.25,.86),1.,(1.,.60,.24),shape='RECTANGLE',size=1.5,size_y=.10); BNC.data.volume_factor=0.; BNC.visible_camera=False
BODYL=lamp('bodyfill','AREA',(0,-.9,.95),(0,1.,.62),1.,(1.,.66,.32),shape='RECTANGLE',size=1.6,size_y=.3); BODYL.data.volume_factor=0.; BODYL.data.specular_factor=.2; BODYL.visible_camera=False
WASHL=lamp('washL','AREA',(-1.7,1.9,4.0),(-2.7,3.8,.9),1.,(.42,.42,1.),shape='DISK',size=.5); WASHR=lamp('washR','AREA',(1.7,1.9,4.0),(2.7,3.8,.9),1.,(.42,.42,1.),shape='DISK',size=.5); WALL=lamp('wallw','AREA',(0,3.4,4.4),(0,5.6,1.6),1.,(.40,.55,1.),shape='RECTANGLE',size=3.,size_y=.3)
LIDL=lamp('lidfill','AREA',(0,-2.4,.75),(0,.9,.95),1.,(.80,.88,1.),shape='DISK',size=1.6); LIDL.data.volume_factor=0.; LIDL.data.specular_factor=.2; LIDL.visible_camera=False
_c=D.collections.new('lid_only'); [_c.objects.link(o) for o in dict.fromkeys(LIDS+[o for o in CH['hoppy']['head'].children_recursive if o.type!='EMPTY'])]; LIDL.light_linking.receiver_collection=_c
CHL=lamp('chestlight','AREA',(0,0,.33),(0,.35,3),1.,(1.,.58,.15),CHEST,shape='RECTANGLE',size=.84,size_y=.44)
for o in(FILL,RIM,RIM2,WASHL,WASHR,WALL): o.data.volume_factor=.05
CHL.data.volume_factor=.075; SPOT.data.volume_factor=0.
for o in(SPOT,RIM,RIM2,FILL,CATCH,CHL,WASHL,WASHR,WALL): o.visible_camera=False
bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((0,1.2,2.3))@Matrix.Diagonal((8,7.5,5.5,1))); t=NT('air'); v=t.n('ShaderNodeVolumeScatter',{'Color':(1,1,1),'Density':PF.AIR,'Anisotropy':.35}); t.t.links.new(v.outputs[0],t.out.inputs[1]); AIR=bm_obj('air',bm,t.m)
w=D.worlds.new('w'); sc.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.16,.34,1); w.node_tree.nodes['Background'].inputs[1].default_value=.035
# fireflies
t=NT('fly'); oi=t.n('ShaderNodeObjectInfo'); em=t.n('ShaderNodeEmission',{'Color':(1.,.72,.22),'Strength':oi.outputs['Alpha']}); t.t.links.new(em.outputs[0],t.out.inputs[0]); FLYM=t.m; FLYM.cycles.emission_sampling='NONE'
FLY=[]
for i in range(PF.NFLY):
    o=sphere(f'fly{i}',FLYM,None,scale=(.0040,)*3,seg=16) if i else sphere('fly0',FLYM,None,scale=(.0095,)*3,seg=24); l=None
    if i<4: l=lamp(f'flylight{i}','POINT',(0,0,0),None,1.,(1.,.66,.22),shadow_soft_size=.012); l.visible_camera=False; l.data.volume_factor=.3
    FLY.append((o,l))
    if i==0:
        BODY=simple('flybody',(.035,.014,.006),Roughness=.3,Coat_Weight=.5); wm=simple('wing',(.9,.75,.5),Roughness=.2,Alpha=.35)
        sphere('fb',BODY,o,(0,.55,1.15),(.62,.72,.95),24,(-.5,0,0)); sphere('fh',BODY,o,(0,.95,2.15),(.46,.46,.42),24)
        for q in(-1,1): sphere('fw',wm,o,(q*1.25,.9,1.5),(1.25,.05,.55),24,(0,q*-.55,q*.35)); tube('fa',[(q*(.15+.12*k),.85-.18*k,2.45+.22*k) for k in range(5)],.05,BODY,o)
cam=link(D.objects.new('cam',D.cameras.new('cam'))); sc.camera=cam; cam.data.sensor_width=36; cam.data.dof.use_dof=True; cam.data.dof.aperture_blades=9; cam.data.dof.aperture_rotation=.2; cam.data.clip_start=.02

# ================= PERFORMANCE -> KEYFRAMES
def key(o,p,v,f,data=None):
    if hasattr(v,'__len__'): getattr(o,p)[:]=v
    else: setattr(o,p,v)
    o.keyframe_insert(p,frame=f)
def setmod(m,k,v,f): q=getattr(m.properties.inputs,SID[k]); q.value=v; q.keyframe_insert('value',frame=f)
def bake(frames):
    for f in frames:
        S=PF.state(f); cam.rotation_mode='QUATERNION'; key(cam,'location',S['cam'],f); q=(Vector(S['aim'])-Vector(S['cam'])).to_track_quat('-Z','Y'); q=q@Euler((0,0,S.get('roll',0))).to_quaternion()
        key(cam,'rotation_quaternion',q,f); key(cam.data,'lens',S['lens'],f); key(cam.data.dof,'focus_distance',(Vector(S['focus'])-Vector(S['cam'])).length,f); key(cam.data.dof,'aperture_fstop',S['fstop'],f)
        for n,o in(('spot',SPOT),('beam',BEAM),('rim',RIM),('rim2',RIM2),('fill',FILL),('catch',CATCH),('chest',CHL),('bounce',BNC),('body',BODYL),('wash',WASHL),('wash',WASHR),('wall',WALL)): key(o.data,'energy',S['L_'+n],f)
        key(LIDL.data,'energy',S['L_fill']*(3.-2.*min(1.,S['glow']/4.)),f)
        GLOW['glow']=S['glow']; GLOW.keyframe_insert('["glow"]',frame=f); key(LID,'rotation_euler',(S['lid'],0,0),f)
        for n,R in CH.items():
            c=S[n]; key(R['root'],'location',c['loc'],f); key(R['root'],'rotation_euler',(0,0,c['turn']),f); key(R['neck'],'rotation_euler',c['head'],f)
            for m in R['expr']: [setmod(m,k,float(c[k]),f) for k in('jaw','smile','oh')]
            for i,e in enumerate(R['eyes']):
                gx,gz=c['gaze']; gx+=(1 if i==0 else -1)*c['cross']; key(e['ball'],'rotation_euler',(-gz,0,gx),f); key(e['up'],'rotation_euler',(c['lid'][i],0,0),f); key(e['hold'],'scale',(.288,.275*(1-FLATK*min(1.,max(0.,(c['lid'][i]+.1)/.76))),.338),f); key(e['lo'],'rotation_euler',(c['lidlo'],0,0),f)
            for i,b in enumerate(R['brow']): s=-1 if i==0 else 1; hx,hy,hz=b['home']; key(b,'location',(hx,hy+.85*c['brow'][0],hz+c['brow'][0]),f); key(b,'rotation_euler',(0,s*c['brow'][1],0),f)
            j=c['jaw']; tx,ty=(-.10,-.47) if n=='elephant' else (0,-.50); key(R['tongue'],'location',(tx,ty,-.475-.20*j-(.125 if n=='elephant' else 0)),f)
            for o,z in R.get('lower',[]): key(o,'location',(o.location.x,o.location.y,z-.335*j),f)
            for i,e in enumerate(R['ears']): r=e['rest']; d=c['ear'][i]; key(e['piv'],'rotation_euler',(r[0]+d[0],r[1]+d[1],r[2]),f); [setmod(m,'bend',(d[1]*.6,-d[0]*.6,0.),f) for m in e['mod']]
        [key(o,'hide_render',S['lid']<-3.,f) for o in LID.children if o.name.startswith(('hasp','coin'))]
        for v,L in CH['hoppy']['body'].items():
            for o in L: key(o,'hide_render',v!=S['hoppy']['pose'],f)
        for i,(o,l) in enumerate(FLY):
            p,b=S['fly'][i]; key(o,'location',p,f); key(o,'color',(1,1,1,b*PF.FLYEMIT),f); 
            if l: key(l,'location',(p[0],p[1]-.02,p[2]+.012),f); key(l.data,'energy',b*PF.FLYPOW,f)
    def curves(a):
        for ly in a.layers:
            for st in ly.strips:
                for cb in st.channelbags: yield from cb.fcurves
    cuts=set() if PF.FORCE is not None else {c-1 for c in PF.CUTS}
    for a in D.actions:
        for fc in curves(a):
            for k in fc.keyframe_points: k.interpolation='CONSTANT' if round(k.co.x) in cuts else 'LINEAR'
def settings(samples=64,pct=100):
    sc.render.engine='CYCLES'; p=C.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.metalrt=os.environ.get('METALRT','AUTO'); p.get_devices()
    for d in p.devices: d.use=d.type=='METAL'
    cy=sc.cycles; cy.device='GPU'; cy.samples=samples; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_input_passes='RGB_ALBEDO_NORMAL'; cy.denoising_prefilter='ACCURATE'
    try: cy.denoising_use_gpu=True
    except Exception as e: print(e)
    cy.max_bounces=5; cy.diffuse_bounces=2; cy.glossy_bounces=2; cy.transmission_bounces=4; cy.volume_bounces=0; cy.transparent_max_bounces=4; cy.sample_clamp_indirect=4.; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.blur_glossy=.5
    r=sc.render; r.resolution_x,r.resolution_y=1920,1080; r.resolution_percentage=pct; r.fps=24; r.use_motion_blur=True; r.motion_blur_shutter=.45; r.motion_blur_position='START'; r.use_persistent_data=True
    r.image_settings.media_type='IMAGE' if hasattr(r.image_settings,'media_type') else None; r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_mode='RGB'; r.image_settings.color_depth='16'; r.image_settings.exr_codec='DWAA'
    sc.frame_start,sc.frame_end=0,PF.N-1
if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:]
    if a[0]=='build': settings(); bake(range(PF.N)); bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/build/hoppy.blend',compress=True); print('SAVED')
    if a[0]=='still':
        import time; fr=[int(x) for x in a[1].split(',')]; settings(int(a[3]),int(a[4]))
        use={PF.state(f)['hoppy']['pose'] for f in fr}
        for v in 'AB':
            if v not in use: [D.objects.remove(o) for o in CH['hoppy']['body'].pop(v)]
        if len(fr)==1 and fr[0]+1 in PF.CUTS: PF.FORCE=sum(fr[0]>=c for c in PF.CUTS)
        bake(sorted({g for f in fr for g in(f,f+1)}))
        for f in fr: t0=time.time(); sc.frame_set(f); sc.render.filepath=f'{a[2]}/{f:04d}.exr'; bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t0,1),flush=True)
