"""Globe textures: Natural Earth II land colour, our own sea coloured by depth, and a height map."""
import numpy as np, math, os
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
R=os.path.join(os.path.dirname(__file__),'..','data-raw'); O=os.path.join(R,'..','public','tex')
N=4096
merc=np.zeros((N,N),np.float32)
for x in range(16):
    for y in range(16):
        a=np.asarray(Image.open(f'{R}/terr/{x}_{y}.png').convert('RGB')).astype(np.float32)
        merc[y*256:y*256+256,x*256:x*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
def eq(w,h):
    lat=np.radians(90-(np.arange(h)+.5)*180/h); lat=np.clip(lat,-1.4844,1.4844)
    my=(1-np.log(np.tan(lat)+1/np.cos(lat))/math.pi)/2*N-.5
    y0=np.clip(np.floor(my).astype(int),0,N-2); fy=(my-y0)[:,None]
    rows=merc[y0]*(1-fy)+merc[y0+1]*fy
    im=Image.fromarray(rows.astype(np.float32),mode='F').resize((w,h),Image.BILINEAR)
    return np.asarray(im)
e=eq(2048,1024); Image.fromarray((np.sqrt(np.clip(e,0,8000)/8000)*255).astype(np.uint8)).save(f'{O}/height.png',optimize=True)
def oklch(L,C,H):
    h=math.radians(H);a=C*math.cos(h);b=C*math.sin(h)
    l=(L+.3963377774*a+.2158037573*b)**3;m=(L-.1055613458*a-.0638541728*b)**3;s=(L-.0894841775*a-1.291485548*b)**3
    c=np.array([4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]).clip(0,1)
    return np.where(c<=.0031308,12.92*c,1.055*c**(1/2.4)-.055)*255
src=Image.open(f'{R}/ne2/NE2_50M_SR_W/NE2_50M_SR_W.tif').convert('RGB')
for w in (8192,4096):
    h=w//2; im=np.asarray(src.resize((w,h),Image.LANCZOS)).astype(np.float32)
    d=eq(w,h)
    latd=np.abs(90-(np.arange(h)+.5)*180/h)[:,None]; k=np.clip((latd-80)/4,0,1)*(90-(np.arange(h)+.5)*180/h>0)[:,None]; d=d*(1-k)+(-2600)*k
    r,g,b=im[...,0],im[...,1],im[...,2]
    if w==8192: print('sample ocean',im[h//2,w//2-800],im[h//2+300,600])
    sea=np.clip((b-r-30)/14,0,1)*np.clip((b-g-4)/6,0,1)   # flat water blue in NE2
    t=np.clip(-d/5500,0,1)**.5
    stops=[(0,oklch(.80,.085,212)),(.22,oklch(.70,.105,226)),(.55,oklch(.555,.115,242)),(1,oklch(.42,.105,252))]
    oc=np.stack([np.interp(t,[s[0] for s in stops],[s[1][i] for s in stops]) for i in range(3)],-1)
    grey=im.mean(-1,keepdims=True); land=np.clip(grey+(im-grey)*1.28,0,255); land=np.clip((land-128)*1.06+124,0,255)
    out=land*(1-sea[...,None])+oc*sea[...,None]
    Image.fromarray(out.astype(np.uint8)).save(f'{O}/earth-{w}.webp',quality=80,method=4)
    Image.fromarray(out.astype(np.uint8)).resize((1600,800)).save(f'{R}/preview.png') if w==4096 else 0
