# Fill photo gaps from Commons "depicts" tags, download thumbnails, crop around the face, record author + licence
import socket;_g=socket.getaddrinfo;socket.getaddrinfo=lambda h,p,f=0,*a,**k:_g(h,p,socket.AF_INET,*a,**k)
import json,os,re,sys,time,html,urllib.request,urllib.parse,unicodedata,threading
from concurrent.futures import ThreadPoolExecutor
import cv2,numpy as np,faulthandler;cv2.setNumThreads(1);0
H=os.path.dirname(os.path.abspath(__file__));D=os.path.join(H,'..','data-raw')+'/';O=os.path.join(H,'..','public','photos')+'/';os.makedirs(O,exist_ok=True);os.makedirs(D+'thumb',exist_ok=True)
UA={'User-Agent':'FootballAuctionHobbyGame/1.0'};lock=threading.Lock();nxt=[0.0]
def get(u,raw=False,tries=5):
    for i in range(tries):
        with lock:
            w=nxt[0]-time.time();nxt[0]=max(time.time(),nxt[0])+.3
        if w>0:time.sleep(w)
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read();return b if raw else json.loads(b)
        except Exception as e:
            if getattr(e,'code',0) in(404,400):return None
            ra=float((getattr(e,'headers',None) or {}).get('Retry-After',0) or 0)
            print('get',getattr(e,'code',repr(e)),ra,u[:90],flush=True)
            if getattr(e,'code',0)==429:
                with lock:nxt[0]=time.time()+max(ra,5)
            time.sleep(1+2**i)
    return None
def norm(s):
    for a,b in {'ø':'o','ł':'l','đ':'d','ı':'i','ß':'ss'}.items():s=s.replace(a,b)
    return re.sub('[^a-z ]','',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode().replace('-',' '))
S=json.load(open(D+'selected.json',encoding='utf8'));W={int(k):v for k,v in json.load(open(D+'wd.json',encoding='utf8')).items()};A=S['players']+S['icons'];BY={p['id']:p for p in A}
API='https://commons.wikimedia.org/w/api.php?'
PF=D+'candidates.json';C=json.load(open(PF,encoding='utf8')) if os.path.exists(PF) else {}
def api(q):
    for i in range(12):
        try:return json.loads(urllib.request.urlopen(urllib.request.Request(API+urllib.parse.urlencode(q|{'format':'json'}),headers=UA),timeout=40).read())
        except Exception as e:
            w=float((getattr(e,'headers',None) or {}).get('Retry-After',0) or 0);print('wait',getattr(e,'code',e),w,flush=True);time.sleep(max(w,3)+1)
    return {}
def okext(f):return re.search(r'\.(jpe?g|png|webp|tiff?)$',f,re.I)
def search_extra(p):
    v=W[p['id']];c=[]
    r=api(dict(action='query',generator='search',gsrsearch=f"haswbstatement:P180={v['q']} filetype:bitmap",gsrnamespace=6,gsrlimit=8,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=960,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|DateTimeOriginal'))
    for x in sorted(r.get('query',{}).get('pages',{}).values(),key=lambda x:x.get('index',0)):
        if okext(x['title']) and 'imageinfo' in x:c.append(('depicts',x['title'][5:],x['imageinfo'][0]))
    if not c and v.get('cat'):
        r=api(dict(action='query',generator='categorymembers',gcmtitle='Category:'+v['cat'],gcmtype='file',gcmlimit=40,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=960,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|DateTimeOriginal'))
        t=[z for z in {max(norm(p['full']).split() or [''],key=len),*norm(p['n']).split()[-1:]} if len(z)>3]
        for x in r.get('query',{}).get('pages',{}).values():
            if okext(x['title']) and 'imageinfo' in x and any(z in norm(x['title']) for z in t):c.append(('cat',x['title'][5:],x['imageinfo'][0]))
    return c[:6]
loc=threading.local()
def faces(im):
    if not hasattr(loc,'d'):loc.d=cv2.FaceDetectorYN.create(D+'yunet.onnx','',(320,320),.6)
    h,w=im.shape[:2];loc.d.setInputSize((w,h));f=loc.d.detect(im)[1];return [] if f is None else sorted(f.tolist(),key=lambda q:-q[2]*q[3])
def thumb(ii):
    # always use the thumbnail service (standard sizes), never the originals server
    t=(ii.get('thumburl') or '').split('?')[0]
    if '/thumb/' in t:return t.replace('/960px-','/500px-') if ii['width']>500 else t
    o=ii['url'].split('?')[0];w=max([z for z in(250,330,500) if z<ii['width']] or [0])
    if not w:return None
    a=o.split('/commons/')[1];return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{a}/{w}px-{a.split('/')[-1]}"
def evaluate(cands,p):
    best=None
    for src,fn,ii in cands:
        u=thumb(ii);b=get(u,True) if u else None
        if not b:continue
        im=cv2.imdecode(np.frombuffer(b,np.uint8),cv2.IMREAD_COLOR)
        if im is None:continue
        f=faces(im);m=ii.get('extmetadata',{});g=lambda k:re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>','',str(m.get(k,{}).get('value',''))))).strip()
        big=f[0] if f else None;ratio=(f[1][2]*f[1][3])/(big[2]*big[3]) if len(f)>1 else 0
        q=(0 if not big else min(big[2],160)/160)-(.8*ratio if ratio>.3 else 0)+(.6 if src=='P18' else 0)
        r=dict(src=src,file=fn,by=g('Artist')[:90],lic=g('LicenseShortName'),url=g('LicenseUrl'),date=g('DateTimeOriginal')[:10],faces=len(f),ratio=round(ratio,2),fw=int(big[2]) if big else 0,q=round(q,2))
        if best is None or q>best[0]:best=(q,r,im,big)
        if big and big[2]>50 and ratio<.35:break
    return best
def job(p):
    best=evaluate(C.get(str(p['id']),[]),p)
    if not best:return p['id'],None
    q,r,im,big=best;h,w=im.shape[:2]
    if big:
        fx,fy,fw,fh=big[:4];cx=fx+fw/2;cw=max(fw*2.35,min(w,150));cw=min(cw,w,h/1.2);ch=cw*1.2;x0=cx-cw/2;y0=fy+fh*.45-ch*.42
    else:cw=min(w,h/1.2);ch=cw*1.2;x0=(w-cw)/2;y0=0
    x0=int(max(0,min(x0,w-cw)));y0=int(max(0,min(y0,h-ch)));c=im[y0:y0+int(ch),x0:x0+int(cw)]
    c=cv2.resize(c,(320,384),interpolation=cv2.INTER_AREA if cw>320 else cv2.INTER_CUBIC);cv2.imwrite(f"{O}{p['id']}.webp",c,[cv2.IMWRITE_WEBP_QUALITY,80]);r['px']=int(cw);return p['id'],r
pf=D+'photos.json';done=json.load(open(pf,encoding='utf8')) if os.path.exists(pf) else {}
save=lambda:(json.dump(done,open(pf,'w',encoding='utf8'),ensure_ascii=False),json.dump(C,open(PF,'w',encoding='utf8'),ensure_ascii=False))
mode=sys.argv[1]
if mode=='main':
    fl={}
    for p in A:
        v=W.get(p['id'])
        if v and v['img'] and str(p['id']) not in C:
            for f in v['img'][:2]:
                if okext(f):fl.setdefault(f.replace('_',' '),[]).append(p['id'])
    ks=list(fl)
    for i in range(0,len(ks),50):
        r=api(dict(action='query',titles='|'.join('File:'+f for f in ks[i:i+50]),redirects=1,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=960,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|DateTimeOriginal'))
        q=r.get('query',{});m={x['to']:x['from'] for x in q.get('redirects',[])+q.get('normalized',[])}
        for x in q.get('pages',{}).values():
            t=x['title'];t0=t
            while t0 not in ('File:'+k for k in ks[i:i+50]) and t0 in m:t0=m[t0]
            if 'imageinfo' in x:
                for pid in fl.get(t0[5:],[]):C.setdefault(str(pid),[]).append(('P18',t[5:],x['imageinfo'][0]))
        print('info',i,len(C),flush=True);time.sleep(1.5)
    save();todo=[p for p in A if str(p['id']) in C and not done.get(str(p['id']))]
else:
    bad=[p for p in A if W.get(p['id']) and (not done.get(str(p['id'])) or done[str(p['id'])]['fw']<45 or done[str(p['id'])]['ratio']>.35) and str(p['id']) not in json.load(open(D+'x.json')) ] if os.path.exists(D+'x.json') else [p for p in A if W.get(p['id']) and (not done.get(str(p['id'])) or done[str(p['id'])]['fw']<45 or done[str(p['id'])]['ratio']>.35)]
    print('extra for',len(bad),flush=True);todo=[]
    for n,p in enumerate(bad):
        c=search_extra(p);time.sleep(.6)
        if c:C[str(p['id'])]=C.get(str(p['id']),[])+c;todo.append(p)
        if n%20==0:print(n,len(todo),flush=True);save()
print('todo',len(todo),flush=True);t0=time.time()
with ThreadPoolExecutor(4) as ex:
    for n,(i,r) in enumerate(ex.map(job,todo)):
        done[str(i)]=r or done.get(str(i))
        if n%60==0:save();print(n,int(time.time()-t0),'s',flush=True)
save();print('DONE with photo',sum(bool(v) for v in done.values()),'of',len(A))
print('no photo',[(p['n'],p['o']) for p in A if not done.get(str(p['id']))])
