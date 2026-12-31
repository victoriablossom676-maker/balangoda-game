import json, math, random, urllib.request, io
from PIL import Image
import os
LAT=float(os.environ.get('LAT','6.6437726877917544')); LON=float(os.environ.get('LON','80.70792311570277')); RADIUS=float(os.environ.get('RADIUS','500'))
def to_local(lat,lon):
    east=(lon-LON)*111320*math.cos(math.radians(LAT))
    north=(lat-LAT)*110540
    return [round((east+north)/math.sqrt(2),2), round((east-north)/math.sqrt(2),2)]  # x=NE, z=SE
def to_latlon(x,z):
    east=(x+z)/math.sqrt(2); north=(x-z)/math.sqrt(2)
    return LAT+north/110540, LON+east/(111320*math.cos(math.radians(LAT)))
import urllib.request, urllib.parse
q=f'''[out:json][timeout:60];(way(around:{int(RADIUS)},{LAT},{LON})[building];way(around:{int(RADIUS)},{LAT},{LON})[highway];node(around:{int(RADIUS)},{LAT},{LON})[name];way(around:{int(RADIUS)},{LAT},{LON})[name];way(around:{int(RADIUS)},{LAT},{LON})[landuse];way(around:{int(RADIUS)},{LAT},{LON})[leisure];way(around:{int(RADIUS)},{LAT},{LON})[natural];);out geom;'''
req=urllib.request.Request('https://overpass-api.de/api/interpreter',data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'BalangodaGame/1.0'})
osm=json.load(urllib.request.urlopen(req,timeout=90))
roads=[]; buildings=[]; named=[]
WIDTH={'trunk':9.5,'primary':7.6,'residential':5.5,'living_street':4.5,'service':4.0,'footway':1.8,'path':1.5,'track':3.0,'unclassified':5.0,'tertiary':6.0,'secondary':7.0}
for el in osm['elements']:
    t=el.get('tags',{})
    if el['type']=='way' and 'geometry' in el:
        pts=[to_local(g['lat'],g['lon']) for g in el['geometry']]
        if 'highway' in t:
            roads.append({'name':t.get('name',''),'cls':t['highway'],'w':WIDTH.get(t['highway'],5.0),'pts':pts})
        elif 'building' in t:
            if len(pts)>2 and pts[0]==pts[-1]: pts=pts[:-1]
            area=abs(sum(pts[i][0]*pts[(i+1)%len(pts)][1]-pts[(i+1)%len(pts)][0]*pts[i][1] for i in range(len(pts))))/2
            if area<12: continue
            levels=t.get('building:levels')
            h=float(levels)*3.3 if levels else (9.5 if area>900 else 7.0 if area>350 else 5.2 if area>140 else 3.8)
            buildings.append({'name':t.get('name',''),'pts':pts,'h':round(h,1),'area':round(area)})
        if t.get('name') and 'highway' not in t:
            cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts)
            named.append({'name':t['name'],'x':round(cx,1),'z':round(cz,1)})
    elif el['type']=='node' and t.get('name'):
        x,z=to_local(el['lat'],el['lon']); named.append({'name':t['name'],'x':x,'z':z})
# elevation terrarium z15
Z=15; n=2**Z
def tile_xy(lat,lon):
    x=(lon+180)/360*n
    y=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n
    return x,y
tiles={}
def elev(lat,lon):
    fx,fy=tile_xy(lat,lon); tx,ty=int(fx),int(fy)
    if (tx,ty) not in tiles:
        url=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png'
        req=urllib.request.Request(url,headers={'User-Agent':'BalangodaGame/1.0'})
        tiles[(tx,ty)]=Image.open(io.BytesIO(urllib.request.urlopen(req,timeout=30).read())).convert('RGB')
    img=tiles[(tx,ty)]; px=min(255,int((fx-tx)*256)); py=min(255,int((fy-ty)*256))
    r,g,b=img.getpixel((px,py)); return r*256+g+b/256-32768
datum=elev(LAT,LON)
N=129; EXT=RADIUS+60; step=2*EXT/(N-1)
grid=[]
for j in range(N):
    row=[]
    for i in range(N):
        x=-EXT+i*step; z=-EXT+j*step
        lat,lon=to_latlon(x,z); row.append(elev(lat,lon)-datum)
    grid.append(row)
# smooth
for _ in range(2):
    grid=[[ (grid[j][i]*2+grid[max(j-1,0)][i]+grid[min(j+1,N-1)][i]+grid[j][max(i-1,0)]+grid[j][min(i+1,N-1)])/6
            for i in range(N)] for j in range(N)]
def grid_h(x,z):
    fx=(x+EXT)/step; fz=(z+EXT)/step
    i=max(0,min(N-2,int(fx))); j=max(0,min(N-2,int(fz))); u=fx-i; v=fz-j
    return (grid[j][i]*(1-u)*(1-v)+grid[j][i+1]*u*(1-v)+grid[j+1][i]*(1-u)*v+grid[j+1][i+1]*u*v)
# road segments for flattening + tree avoidance
segs=[]
for r in roads:
    for a,b in zip(r['pts'],r['pts'][1:]): segs.append((a,b,r['w']))
def dist_seg(px,pz,a,b):
    vx,vz=b[0]-a[0],b[1]-a[1]; L2=vx*vx+vz*vz or 1
    t=max(0,min(1,((px-a[0])*vx+(pz-a[1])*vz)/L2))
    qx,qz=a[0]+vx*t,a[1]+vz*t
    return math.hypot(px-qx,pz-qz),qx,qz
# flatten terrain near roads to road elevation
flat=[row[:] for row in grid]
for j in range(N):
    for i in range(N):
        x=-EXT+i*step; z=-EXT+j*step
        best=None
        for a,b,w in segs:
            if abs(a[0]-x)>40 and abs(b[0]-x)>40: continue
            if abs(a[1]-z)>40 and abs(b[1]-z)>40: continue
            d,qx,qz=dist_seg(x,z,a,b)
            if best is None or d<best[0]: best=(d,qx,qz,w)
        if best and best[0]<best[3]/2+7:
            rh=grid_h(best[1],best[2])
            f=1 if best[0]<=best[3]/2+1.5 else max(0,1-(best[0]-best[3]/2-1.5)/5.5)
            flat[j][i]=grid[j][i]*(1-f)+rh*f
grid=[[round(v,2) for v in row] for row in flat]
# trees scatter avoiding roads/buildings
random.seed(42); trees=[]
def in_poly(px,pz,pts):
    inside=False
    for i in range(len(pts)):
        x1,z1=pts[i]; x2,z2=pts[(i+1)%len(pts)]
        if (z1>pz)!=(z2>pz) and px<(x2-x1)*(pz-z1)/(z2-z1)+x1: inside=not inside
    return inside
tries=0
while len(trees)<240 and tries<6000:
    tries+=1
    ang=random.uniform(0,6.283); rad=RADIUS*math.sqrt(random.random())
    x,z=rad*math.cos(ang),rad*math.sin(ang)
    if any(dist_seg(x,z,a,b)[0]<w/2+4 for a,b,w in segs if abs(a[0]-x)<50 or abs(b[0]-x)<50): continue
    if any(in_poly(x,z,b['pts']) for b in buildings if abs(b['pts'][0][0]-x)<80): continue
    if any(math.hypot(x-t[0],z-t[1])<7 for t in trees): continue
    trees.append([round(x,1),round(z,1),round(random.uniform(7.5,12.5),1)])
# manual POI boards (Google Maps labels, approx from point: x=NE+, z=SE+)
pois=[] if abs(LAT-6.6437726877917544)>0.001 else [
 {'name':'Ananda Maithreya Central College','x':-14,'z':-2,'ry':1.57},
 {'name':'LANKA TILES','x':8.5,'z':-42,'ry':-1.57},
 {'name':'JUICE','x':8.5,'z':40,'ry':-1.57},
 {'name':'NEW JC HARDWARE','x':8.5,'z':68,'ry':-1.57},
 {'name':'STUDIO THARANGA','x':8.5,'z':95,'ry':-1.57},
 {'name':'HEALTHWAY PHARMACY','x':8.5,'z':108,'ry':-1.57},
 {'name':'FFL LADIES GYM','x':-14,'z':-80,'ry':1.57},
 {'name':'Galaxy International School','x':-30,'z':-185,'ry':1.57},
 {'name':'Balangoda Bus Depot','x':26,'z':-285,'ry':-1.57},
 {'name':'Kahatapitiya Road','x':10,'z':190,'ry':-1.57},
 {'name':'Kaltota Road  B38','x':6.5,'z':-120,'ry':-1.57},
 {'name':'Family Mart Balangoda','x':30,'z':245,'ry':-1.57},
]
out={'datum':round(datum,1),'ext':EXT,'n':N,'grid':grid,'roads':roads,'buildings':buildings,'named':named,'trees':trees,'pois':pois}
json.dump(out,open('src/game/data500.json','w'),separators=(',',':'))
hs=[v for row in grid for v in row]
print('datum',round(datum,1),'height range',round(min(hs),1),round(max(hs),1),'roads',len(roads),'buildings',len(buildings),'trees',len(trees),'named',named)
import os; print('json KB',os.path.getsize('src/game/data500.json')//1024)
