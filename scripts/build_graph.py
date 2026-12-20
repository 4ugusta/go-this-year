"""Road and rail graphs from Natural Earth 10m, small enough to route in the browser.
Output: <kind>.bin = Uint32 header [nNodes,nEdges,nPts] | Int32 node lon/lat (1e-4 deg) | Uint16/32 edges..."""
import shapefile, numpy as np, math, os, sys, struct
from collections import defaultdict
R=os.path.join(os.path.dirname(__file__),'..','data-raw'); O=os.path.join(R,'..','public','data')
def hav(a,b):
    p=math.radians; la,lb=p(a[1]),p(b[1]); s=math.sin((lb-la)/2)**2+math.cos(la)*math.cos(lb)*math.sin(p(b[0]-a[0])/2)**2
    return 12742*math.asin(min(1,math.sqrt(s)))
def dp(pts,eps):
    keep=[0,len(pts)-1]; st=[(0,len(pts)-1)]
    while st:
        i,j=st.pop()
        if j-i<2: continue
        ax,ay=pts[i];bx,by=pts[j];dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy; m=-1;k=0
        for q in range(i+1,j):
            px,py=pts[q]; t=0 if L==0 else max(0,min(1,((px-ax)*dx+(py-ay)*dy)/L)); d=(px-ax-t*dx)**2+(py-ay-t*dy)**2
            if d>m: m=d;k=q
        if m>eps*eps: keep.append(k); st+= [(i,k),(k,j)]
    return [pts[i] for i in sorted(keep)]
def build(kind,shp,snap,eps):
    rd=shapefile.Reader(shp,encoding='utf-8',encodingErrors='replace'); F=[f[0].lower() for f in rd.fields[1:]]
    lines=[]
    for sr in rd.iterShapeRecords():
        rec=dict(zip(F,sr.record)); s=sr.shape
        if not s.points: continue
        fer=1 if kind=='roads' and 'ferry' in (str(rec.get('type',''))+str(rec.get('featurecla',''))).lower() else 0
        big=1 if kind=='roads' and 'major' in str(rec.get('type','')).lower() or rec.get('expressway')==1 else 0
        ps=list(s.parts)+[len(s.points)]
        for a,b in zip(ps,ps[1:]):
            p=[(round(x,4),round(y,4)) for x,y in s.points[a:b]]; p=[q for i,q in enumerate(p) if i==0 or q!=p[i-1]]
            if len(p)>1: lines.append((p,fer,big))
    # split a line where another line's endpoint touches or nearly touches it
    ends=defaultdict(list); g=snap
    for p,_,_ in lines:
        for e in (p[0],p[-1]): ends[(int(e[0]//g),int(e[1]//g))].append(e)
    nodeof={}; nodes=[]; cell=defaultdict(list)
    def node(q):
        if q in nodeof: return nodeof[q]
        c=(int(q[0]//g),int(q[1]//g)); best=None;bd=g*g
        for i in range(-1,2):
            for j in range(-1,2):
                for n in cell[(c[0]+i,c[1]+j)]:
                    d=(nodes[n][0]-q[0])**2+(nodes[n][1]-q[1])**2
                    if d<bd: bd=d;best=n
        if best is None: best=len(nodes);nodes.append(q);cell[c].append(best)
        nodeof[q]=best; return best
    for p,_,_ in lines: node(p[0]);node(p[-1])
    E=[]
    for p,fer,big in lines:
        cur=[p[0]];last=node(p[0])
        for a,b in zip(p,p[1:]):
            steps=max(1,int(math.hypot(b[0]-a[0],b[1]-a[1])/(g*.6)));
            near={}
            for s in range(steps+1):
                x=a[0]+(b[0]-a[0])*s/steps;y=a[1]+(b[1]-a[1])*s/steps;c=(int(x//g),int(y//g))
                for i in range(-1,2):
                    for j in range(-1,2):
                        for n in cell.get((c[0]+i,c[1]+j),()):
                            if n in near: continue
                            q=nodes[n];dx,dy=b[0]-a[0],b[1]-a[1];L=dx*dx+dy*dy;t=max(0,min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L))
                            if (a[0]+t*dx-q[0])**2+(a[1]+t*dy-q[1])**2<(g*.8)**2: near[n]=t
            for n,t in sorted(near.items(),key=lambda z:z[1]):
                if n==last: continue
                cur.append(nodes[n]); E.append([last,n,cur,fer,big]); cur=[nodes[n]]; last=n
            if b!=cur[-1]: cur.append(b)
        n=node(p[-1])
        if n!=last: E.append([last,n,cur+[nodes[n]],fer,big])
    for e in E: e.append(sum(hav(a,b) for a,b in zip(e[2],e[2][1:])))
    # parallel edges: keep the shortest; then merge chains
    best={}
    for e in E:
        k=(min(e[0],e[1]),max(e[0],e[1]))
        if e[0]!=e[1] and (k not in best or e[5]<best[k][5]): best[k]=e
    adj=defaultdict(dict)
    for (a,b),e in best.items():
        pts=e[2] if e[0]==a else e[2][::-1]; adj[a][b]=(pts,e[3],e[4],e[5]); adj[b][a]=(pts[::-1],e[3],e[4],e[5])
    for n in list(adj):
        if len(adj[n])==2:
            (u,x),(v,y)=adj[n].items()
            if v in adj[u] or x[1]!=y[1] or x[3]+y[3]>120: continue
            m=(adj[u][n][0]+y[0][1:],x[1],x[2]&y[2],x[3]+y[3])
            adj[u][v]=m; adj[v][u]=(m[0][::-1],)+m[1:]; del adj[u][n];del adj[v][n];del adj[n]
    # drop specks: components under 4 nodes
    comp={};cs=[]
    for s in adj:
        if s in comp: continue
        st=[s];comp[s]=len(cs);k=0
        while st:
            n=st.pop();k+=1
            for m in adj[n]:
                if m not in comp: comp[m]=len(cs);st.append(m)
        cs.append(k)
    ids={n:i for i,n in enumerate(n for n in adj if cs[comp[n]]>=3)}
    nd=np.array([[round(nodes[n][0]*1e4),round(nodes[n][1]*1e4)] for n in ids],np.int32)
    A=[];B=[];K=[];FL=[];OFF=[0];P=[]
    for a in ids:
        for b,(pts,f,bg,km) in adj[a].items():
            if a<b:
                s=dp(pts,eps)[1:-1]; A.append(ids[a]);B.append(ids[b]);K.append(km);FL.append(f|bg<<1);P+=s;OFF.append(len(P))
    # interior points as int16 deltas (1e-3 deg) from the previous point, starting at node A
    D=np.zeros((len(P),2),np.int16)
    for i in range(len(A)):
        px,py=round(nd[A[i]][0]/10),round(nd[A[i]][1]/10)
        for k in range(OFF[i],OFF[i+1]):
            qx,qy=round(P[k][0]*1000),round(P[k][1]*1000); D[k]=(max(-32000,min(32000,qx-px)),max(-32000,min(32000,qy-py)));px,py=qx,qy
    cn=np.diff(OFF).astype(np.uint16)
    with open(f'{O}/{kind}.bin','wb') as fo:
        fo.write(struct.pack('<4I',len(nd),len(A),len(P),0)); fo.write(nd.tobytes()); fo.write(np.array(A,np.uint32).tobytes());fo.write(np.array(B,np.uint32).tobytes())
        fo.write(np.array(K,np.float32).tobytes()); fo.write(D.tobytes()); fo.write(cn.tobytes()); fo.write(np.array(FL,np.uint8).tobytes())
    print(kind,'lines',len(lines),'nodes',len(nd),'edges',len(A),'pts',len(P),'ferry edges',sum(f&1 for f in FL),'components',sorted(cs)[::-1][:12],'bytes',os.path.getsize(f'{O}/{kind}.bin'))
k=sys.argv[1]
build(k,f'{R}/roads/ne_10m_roads.shp' if k=='roads' else f'{R}/rail/ne_10m_railroads.shp',.02 if k=='roads' else .03,.008)
