import numpy as np,ctypes,struct,gzip,time
from rig import *
V=np.fromfile('geo_v.f4','f4').reshape(-1,3);TR=np.fromfile('geo_t.i4','i4').reshape(-1,3);P=np.fromfile('geo_p.i4','i4')
L=ctypes.CDLL('./vis.so');W,H=2000,1230
seen=np.zeros(len(TR),'u1');Z=np.empty(W*H,'f4');I=np.empty(W*H,'i4');p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def mv(g,yaw=0,pitch=0):
    # The full-screen field with a margin, and the camera leaning as far as the pointer can push it.
    M,l=camera(g,yaw,pitch);F=np.diag([1/2.15,1/1.75,1,1.]);F[0,3]=.45/2.15;VP=F@proj(l)@np.linalg.inv(M);return np.array([(VP@m) for m in parts(g)],'f4').copy()
if __name__=='__main__':
    t=time.time();N=84*4
    for i in range(N+1):
        g=key(i/4)
        for a,b in ((0,0),(.032,.02),(-.032,-.02),(.032,-.02),(-.032,.02)):
            m=mv(g,a,b);L.view(p(V),p(TR),p(P),len(TR),p(m),W,H,int(g<5.04),p(seen),p(Z),p(I))
    print('views',N+1,round(time.time()-t),'s visible',seen.sum(),'of',len(seen))
    # weld by position within a part, quantise
    out=[];K=seen.astype(bool)
    big=np.abs(V[TR]).max((1,2))>2000            # the studio floor and backdrop keep full precision
    blobs=[];head=[]
    for part in range(8):
        s=K&(big if part==7 else (P==part)&~big)
        tri=V[TR[s]].reshape(-1,3)
        if part==7: vv,inv=np.unique(tri,axis=0,return_inverse=True);lo=np.zeros(3);sc=1.0;q=vv.astype('f4')
        else:
            lo=tri.min(0);sc=float((tri.max(0)-lo).max()/65535);q,inv=np.unique(np.round((tri-lo)/sc).astype('u2'),axis=0,return_inverse=True)
        f=inv.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
        print(part,'verts',len(q),'tris',len(f),'step mm',round(sc,4))
        blobs.append((q,f));head.append((list(map(float,lo)),sc,len(q),len(f)))
    np.save('mesh.npy',np.array([(q,f,h) for (q,f),h in zip(blobs,head)],dtype=object),allow_pickle=True)
