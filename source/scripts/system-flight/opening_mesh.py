"""op_*.{f4,i4} and opening.json → opening-mesh.bin: the triangles the opening ever sees, and its camera path."""
import numpy as np, ctypes, json, struct, gzip, sys
from rig import *
V=np.fromfile('op_v.f4','f4').reshape(-1,3);TR=np.fromfile('op_t.i4','i4').reshape(-1,3);P=np.fromfile('op_p.i4','i4');PATH=np.array(json.load(open('opening.json')))
L=ctypes.CDLL('./vis.so');W,H=2000,1230;p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
seen=np.zeros(len(TR),'u1');Z=np.empty(W*H,'f4');I=np.empty(W*H,'i4')
def mats(r,yaw,pitch):
    R=qm(r[3:7]);d=(-100-r[1])/-R[1,2];t=r[:3]-R[:,2]*d
    c,s=math.cos(yaw),math.sin(yaw);R=np.array([[c,-s,0],[s,c,0],[0,0,1]])@R
    c,s=math.cos(pitch),math.sin(pitch);R=R@np.array([[1,0,0],[0,c,-s],[0,s,c]])
    M=np.eye(4);M[:3,:3]=R;M[:3,3]=t+R[:,2]*d;F=np.diag([1/2.15,1/1.75,1,1.]);F[0,3]=.45/2.15;VP=F@proj(r[7])@np.linalg.inv(M)
    return np.array([VP,VP@T(0,r[8])]+[VP]*5,'f4').copy()
for r in PATH[::2]:
    for a,b in ((0,0),(.032,.02),(-.032,-.02),(.032,-.02),(-.032,.02)):
        m=mats(r,a,b);L.view(p(V),p(TR),p(P),len(TR),p(m),W,H,0,p(seen),p(Z),p(I))
K=seen.astype(bool);big=np.abs(V[TR]).max((1,2))>2000;print('visible',K.sum(),'of',len(K))
head=[];body=b''
for part in range(8):
    s=K&(big if part==7 else (P==part)&~big)
    if not s.any(): head.append({'lo':[0,0,0],'step':1,'verts':0,'tris':0,'float':False});continue
    tri=V[TR[s]].reshape(-1,3)
    if part==7: q,inv=np.unique(tri,axis=0,return_inverse=True);lo=np.zeros(3);sc=1.
    else: lo=tri.min(0);sc=float((tri.max(0)-lo).max()/65535);q,inv=np.unique(np.round((tri-lo)/sc).astype('u2'),axis=0,return_inverse=True)
    f=inv.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])];f=f[np.lexsort((f[:,2],f[:,1],f[:,0]))]
    u,first=np.unique(f.ravel(),return_index=True);o=u[np.argsort(first)];new=np.empty(len(q),'i8');new[o]=np.arange(len(o));q=q[o];f=new[f];assert len(q)<65536
    if part==7: pos=q.astype('<f4').tobytes()
    else: d=np.diff(q.astype('i4'),axis=0,prepend=0).astype('u2');pos=b''.join(d[:,i].astype('<u2').tobytes() for i in range(3))
    body+=pos+np.diff(f.ravel().astype('i4'),prepend=0).astype('<u2').tobytes()
    head.append({'lo':[round(float(x),4) for x in lo],'step':sc,'verts':len(q),'tris':len(f),'float':part==7});print(part,len(q),len(f))
j=json.dumps({'parts':head,'path':PATH.tolist()},separators=(',',':')).encode();j+=b' '*(-len(j)%4)
g=gzip.compress(struct.pack('<I',len(j))+j+body,9,mtime=0);open(sys.argv[1],'wb').write(g);print('KB',len(g)//1000)
