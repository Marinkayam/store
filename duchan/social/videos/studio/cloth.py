"""הדמיית הבד שמכסה את הדוכן. שומר את הצורה הסופית: cloth.py <tex>/cloth.npz. כדקה."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import time
def run(q, thick, g, frames, NX=134, NY=116, cq=4, sub=6):
    sc=reset(); W0,D0=9.6,8.6; H=3.55; m_=m_plain("px","#ffffff")
    fs=[(j*NX+i,j*NX+i+1,(j+1)*NX+i+1,(j+1)*NX+i) for j in range(NY-1) for i in range(NX-1)]
    vs=[(-W0/2+W0*i/(NX-1),.62-D0/2+D0*j/(NY-1),4.75) for j in range(NY) for i in range(NX)]; c_=mesh("cloth",vs,fs,m_)
    prox=[mesh("wedge",[(-2.02,1.98,0),(2.02,1.98,0),(2.02,-.12,0),(-2.02,-.12,0),(-2.02,1.98,H+.1),(2.02,1.98,H+.1),(2.02,-.12,H-.70),(-2.02,-.12,H-.70)],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],m_,False), box("sg",(1.75,.30,1.1),(0,1.2-.675-.20,H+.08),m_,0), box("ground",(20,20,.4),(0,0,-.2),m_,0)]
    import bmesh
    for o in prox:
        bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.triangulate(bm,faces=bm.faces); bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=sub,use_grid_fill=True); bm.to_mesh(o.data); bm.free()
        o.modifiers.new("c","COLLISION"); o.collision.thickness_outer=thick; o.collision.thickness_inner=.2; o.collision.cloth_friction=8
    c=c_.modifiers.new("cl","CLOTH"); s=c.settings; s.quality=q; s.mass=.3; s.tension_stiffness=s.compression_stiffness=15; s.shear_stiffness=5; s.bending_stiffness=.4; s.air_damping=1.2
    c.collision_settings.distance_min=thick; c.collision_settings.collision_quality=cq; c.point_cache.frame_start=1; c.point_cache.frame_end=frames; sc.gravity=(0,0,g); t=time.time(); bpy.context.view_layer.update()
    for fr in range(1,frames+1): sc.frame_set(fr)
    e=c_.evaluated_get(bpy.context.evaluated_depsgraph_get()); co=np.empty(NX*NY*3); e.data.vertices.foreach_get("co",co); co=co.reshape(-1,3)
    ins=(np.abs(co[:,0])<1.8)&(co[:,1]>0)&(co[:,1]<1.8)&(co[:,2]<2.6); print("CLOTH",q,thick,g,frames,"sec",round(time.time()-t,1),"max z",round(co[:,2].max(),2),"inside",int(ins.sum()),"zmean",round(co[:,2].mean(),2),flush=True); return co
co=run(9,.05,-14,130); np.savez(sys.argv[1],co=co)
