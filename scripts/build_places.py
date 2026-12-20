import csv, json, math, os, numpy as np, netCDF4, shapefile
from collections import defaultdict
R=os.path.join(os.path.dirname(__file__),'..','data-raw'); O=os.path.join(R,'..','public','data')
# countries
wb={}
for k in ('PA.NUS.PRVT.PP','PA.NUS.PPP','PA.NUS.FCRF','NY.GDP.PCAP.CD'):
    d=defaultdict(dict)
    for r in json.load(open(f'{R}/wb_{k}.json'))[1]:
        if r['value'] is not None: d[r['country']['id']][int(r['date'])]=r['value']
    wb[k]=d
fx=json.load(open(f'{R}/fx.json'))['rates']
C={}
for l in open(f'{R}/countryInfo.txt'):
    if l[0]=='#': continue
    f=l.rstrip('\n').split('\t'); cc=f[0]
    if cc in('AN','CS'): continue
    pli=None
    for ind in ('PA.NUS.PRVT.PP','PA.NUS.PPP'):
        ys=[y for y in wb[ind][cc] if y in wb['PA.NUS.FCRF'][cc]]
        if ys and pli is None:
            y=max(ys); pli=wb[ind][cc][y]/wb['PA.NUS.FCRF'][cc][y]; yr=y
    g=wb['NY.GDP.PCAP.CD'][cc]; gdp=g[max(g)] if g else None
    C[cc]=dict(n=f[4],ct=f[8],cur=f[10],lang=f[15].split(',')[0],pli=pli,gdp=gdp,y=yr if pli else None)
X=[(math.log(c['gdp']),math.log(c['pli'])) for c in C.values() if c['gdp'] and c['pli'] and .05<c['pli']<2]
m,b=np.polyfit(*zip(*X),1)
con=defaultdict(list); [con[c['ct']].append(c['pli']) for c in C.values() if c['pli']]
odd=[]
for cc,c in C.items():
    fit=math.exp(m*math.log(c['gdp'])+b) if c['gdp'] else None
    if c['pli'] and fit and not .35<c['pli']/fit<2.8: odd.append((cc,round(c['pli'],2),round(fit,2))); c['pli']=fit;c['e']=1   # official exchange rate not usable
    if not c['pli']: c['pli']=fit or float(np.median(con.get(c['ct'],[.6]))); c['e']=1
    c['pli']=round(max(.15,min(1.5,c['pli'])),3)
print('price level fit slope',round(m,2),'replaced',odd,'estimated',sum('e' in c for c in C.values()))
adm={l.split('\t')[0]:l.split('\t')[1] for l in open(f'{R}/admin1.txt')}
an=netCDF4.Dataset(f'{R}/air.nc');pn=netCDF4.Dataset(f'{R}/precip.nc')
T=np.ma.filled(an['air'][:],np.nan);Pn=np.ma.filled(pn['precip'][:],np.nan); la=an['lat'][:].tolist();lo=an['lon'][:].tolist(); print('clim',T.shape,pn['precip'].units,la[0],lo[0])
T=np.where(abs(T)>100,np.nan,T);Pn=np.where((Pn<0)|(Pn>5000),np.nan,Pn)
def clim(lat,lon):
    j=int(round((la[0]-lat)/.5));i=int(round(((lon%360)-lo[0])/.5))
    for r in range(0,6):
        best=None
        for dj in range(-r,r+1):
            for di in range(-r,r+1):
                jj,ii=j+dj,(i+di)%720
                if max(abs(dj),abs(di))==r and 0<=jj<360 and not math.isnan(T[0,jj,ii]):
                    d=dj*dj+di*di
                    if best is None or d<best[0]: best=(d,jj,ii)
        if best: return T[:,best[1],best[2]],Pn[:,best[1],best[2]]
    return None
# coast grid for ferry plausibility
coast=defaultdict(int)
for s in shapefile.Reader(f'{R}/land10/ne_10m_coastline.shp').shapes():
    for x,y in s.points: coast[(int(x//.25),int(y//.25))]=1
air=[]
for r in csv.DictReader(open(f'{R}/airports.csv',encoding='utf-8')):
    if r['scheduled_service']=='yes' and r['iata_code'] and r['type'] in('large_airport','medium_airport','small_airport'):
        air.append([r['iata_code'],r['name'],round(float(r['latitude_deg']),3),round(float(r['longitude_deg']),3),{'l':2,'m':1,'s':0}[r['type'][0]],r['iso_country']])
rows=[]
for l in open(f'{R}/cities500.txt',encoding='utf-8'):
    f=l.rstrip('\n').split('\t'); pop=int(f[14]); alt=f[3].count(',')+1 if f[3] else 0
    if f[7] in('PPLX','PPLQ','PPLH','PPLW'): continue
    if pop>=7000 or alt>=14 or f[7]=='PPLC' : rows.append((f,pop,alt))
rows.sort(key=lambda r:-(r[1]+r[2]*3000))
a1={};a1l=[];tz={};tzl=[];cl=sorted(C);ci={c:i for i,c in enumerate(cl)}
def idx(d,l,v):
    if v not in d: d[v]=len(l);l.append(v)
    return d[v]
# Borders follow India's official map (Natural Earth's India point of view): Jammu and Kashmir
# including the areas Pakistan administers, Ladakh including Gilgit-Baltistan and Aksai Chin.
IND=[]
_sf=shapefile.Reader(f'{R}/admin0-ind/ne_10m_admin_0_countries_ind'); _i=[x[0] for x in _sf.fields[1:]].index('ADM0_A3')
for _r,_s in zip(_sf.records(),_sf.shapes()):
    if _r[_i]=='IND':
        _p=list(_s.parts)+[len(_s.points)]; IND+=[_s.points[a:b] for a,b in zip(_p,_p[1:])]
def _in(x,y,ring):
    c=False
    for k in range(len(ring)):
        x1,y1=ring[k]; x2,y2=ring[k-1]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
def in_india(lon,lat): return 72<lon<81 and 32<lat<37.2 and any(_in(lon,lat,r) for r in IND)
moved=[]
out=[];W=[]
for f,pop,alt in rows:
    if f[8] in('PK','CN') and in_india(float(f[5]),float(f[4])):
        a=adm.get(f'{f[8]}.{f[10]}','')
        adm[f'IN.{f[8]}{f[10]}']='Jammu and Kashmir' if a=='Azad Kashmir' else 'Ladakh'
        f=f[:]; f[10]=f[8]+f[10]; f[8]='IN'; moved.append(f[1])
    if f[8] not in ci: continue
    lat,lon=float(f[4]),float(f[5]); c=clim(lat,lon)
    W.append(([127]*12+[0]*12) if c is None else [int(max(-60,min(60,round(v)))) for v in c[0]]+[int(min(127,0 if math.isnan(v) else round(v/5*(10 if pn['precip'].units.startswith('cm') else 1)))) for v in c[1]])
    ck=(int(lon//.25),int(lat//.25)); near=any(coast.get((ck[0]+i,ck[1]+j)) for i in(-1,0,1) for j in(-1,0,1))
    out.append([f[1],ci[f[8]],idx(a1,a1l,adm.get(f'{f[8]}.{f[10]}','')),round(lat,3),round(lon,3),round(pop/1000) or 0,min(alt,99),idx(tz,tzl,f[17]),int(near)])
cols=[[r[i] for r in out] for i in range(9)]
json.dump(dict(cc=cl,admin=a1l,tz=tzl,name=cols[0],c=cols[1],a=cols[2],lat=cols[3],lon=cols[4],pop=cols[5],fame=cols[6],z=cols[7],sea=cols[8]),open(f'{O}/places.json','w'),ensure_ascii=False,separators=(',',':'))
np.array(W,np.int8).T.copy().tofile(f'{O}/climate.bin')
json.dump(air,open(f'{O}/airports.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({k:{x:v for x,v in c.items() if x not in('gdp',) and v is not None} for k,c in C.items()},open(f'{O}/countries.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(date=__import__('datetime').date.fromtimestamp(os.path.getmtime(f'{R}/fx.json')).isoformat(),rates=fx),open(f'{O}/fx.json','w'),separators=(',',':'))
V=defaultdict(dict)
for r in csv.DictReader(open(f'{R}/passport.csv')): V[r['Passport']][r['Destination']]=r['Requirement']
kinds=sorted({v for d in V.values() for v in d.values()}); print(kinds)
json.dump(V,open(f'{O}/visa.json','w'),separators=(',',':'))
print('shown as India',len(moved),moved[:12]); print('places',len(out),'airports',len(air),'tz',len(tzl)); 
for n in('Zermatt','Hampi','Oía','Bengaluru','Leh','Reykjavík'): print(n,[ (o,W[i]) for i,o in enumerate(out) if o[0]==n][:1])
print({c:C[c]['pli'] for c in('IN','US','CH','JP','VN','GB','TR','AR','EG')})
