"""mesh.npy → flight-mesh.bin: gzip of [header json length u32][json][positions (delta u16 / f32)][indices (delta u16)]"""
import numpy as np,json,struct,gzip,sys
rows=np.load('mesh.npy',allow_pickle=True)
head=[];body=b''
def order(q,f):
    # renumber vertices by first use so index and position deltas stay small
    flat=f.ravel();u,first=np.unique(flat,return_index=True);o=u[np.argsort(first)];new=np.empty(len(q),'i8');new[o]=np.arange(len(o))
    return q[o],new[f]
for part,(q,f,h) in enumerate(rows):
    f=f[np.lexsort((f[:,2],f[:,1],f[:,0]))];q,f=order(q,f)
    if part==7: pos=q.astype('<f4').tobytes()
    else:
        d=np.diff(q.astype('i4'),axis=0,prepend=0).astype('u2')      # wraps modulo 65536
        pos=b''.join(d[:,i].astype('<u2').tobytes() for i in range(3))
    idx=np.diff(f.ravel().astype('i4'),prepend=0).astype('<u2').tobytes()
    head.append({'lo':[round(x,4) for x in h[0]],'step':h[1],'verts':len(q),'tris':len(f),'float':part==7})
    body+=pos+idx
j=json.dumps(head,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
raw=struct.pack('<I',len(j))+j+body
open(sys.argv[1],'wb').write(gzip.compress(raw,9,mtime=0));print(len(raw),len(gzip.compress(raw,9)))
R=json.load(open('rig.json'));print(json.dumps([[*[round(x,5) for x in p['t']],*[round(x,8) for x in p['q']],round(p['d'],5),p['lens']] for p in R['poses']]))
