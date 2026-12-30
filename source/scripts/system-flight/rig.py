import json,math,numpy as np
R=json.load(open('rig.json'))
ease=lambda u:u*u*u*(u*(u*6-15)+10)
seg=lambda a,b,u:ease(min(1,max(0,(u-a)/(b-a))))
def slerp(a,b,u):
    a=np.array(a);b=np.array(b);d=a@b
    if d<0:b=-b;d=-d
    if d>.99999: q=a+(b-a)*u
    else:
        w=math.acos(d);q=(a*math.sin((1-u)*w)+b*math.sin(u*w))/math.sin(w)
    return q/np.linalg.norm(q)
def qm(q):
    w,x,y,z=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
def camera(g,yaw=0,pitch=0):
    k=min(6,int(g));u=ease(g-k);A,B=R['poses'][k],R['poses'][k+1]
    t0,t1=np.array(A['t']),np.array(B['t']);t=t0+(t1-t0)*u;q=slerp(A['q'],B['q'],u)
    d=math.exp(math.log(A['d'])*(1-u)+math.log(B['d'])*u)
    d*=1+min(.7,1.1*np.linalg.norm(t1-t0)/(A['d']+B['d']))*math.sin(math.pi*u)
    m=qm(q)
    c,s=math.cos(yaw),math.sin(yaw);m=np.array([[c,-s,0],[s,c,0],[0,0,1]])@m
    c,s=math.cos(pitch),math.sin(pitch);m=m@np.array([[1,0,0],[0,c,-s],[0,s,c]]);M=np.eye(4);M[:3,:3]=m;M[:3,3]=t+m[:,2]*d
    return M,A['lens']+(B['lens']-A['lens'])*u
def T(x,y=0):M=np.eye(4);M[0,3]=x;M[1,3]=y;return M
def turn(x,y,a):
    M=np.eye(4);M[0,0]=M[1,1]=math.cos(a);M[0,1]=-math.sin(a);M[1,0]=math.sin(a);return T(x,y)@M@T(-x,-y)
def parts(g):
    dr=seg(.15,.95,g)*(1-seg(1.02,1.5,g));a=seg(1.12,1.72,g)*(1-seg(6.05,6.85,g));b=1-seg(6.05,6.85,g);sl=T(460*(1-seg(5.05,5.78,g)))
    W,S=R['wide'],R['square']
    return [np.eye(4),T(0,-182*dr),turn(-125,3,-W*a),turn(125,4,S*a),sl,sl@turn(141,3,-S*b),sl@turn(391,4,W*b)]
def proj(lens,aspect=1.25,n=20,f=30000):
    fx=2*lens/36;P=np.zeros((4,4));P[0,0]=fx;P[1,1]=fx*aspect;P[2,2]=(f+n)/(n-f);P[2,3]=2*f*n/(n-f);P[3,2]=-1;return P
def progress(e):
    lo,hi=0.,1.
    for _ in range(60):
        m=(lo+hi)/2
        if ease(m)<e:lo=m
        else:hi=m
    return (lo+hi)/2
def key(n,per=12): return 7. if n>=7*per else int(n//per)+progress(n%per/per)
if __name__=='__main__':
    t=json.load(open('truth.json'))
    for g in t:
        M,l=camera(float(g));print(g,abs(M-np.array(t[g]['cam']).reshape(4,4)).max(),l-t[g]['lens'],max(abs(p-np.array(q).reshape(4,4)).max() for p,q in zip(parts(float(g))[1:],t[g]['parts'])))
