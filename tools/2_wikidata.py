# Resolve each player to a Wikidata item by birthdate + name, collect freely licensed Commons photo filenames
import socket;_g=socket.getaddrinfo;socket.getaddrinfo=lambda h,p,f=0,*a,**k:_g(h,p,socket.AF_INET,*a,**k)
import json,os,re,unicodedata,urllib.request,urllib.parse,time,sys
from concurrent.futures import ThreadPoolExecutor
D=os.path.join(os.path.dirname(__file__),'..','data-raw')+'/'
UA={'User-Agent':'FootballAuctionHobbyGame/1.0'}
def norm(s):
    for a,b in {'ø':'o','Ø':'O','ł':'l','Ł':'L','đ':'d','Đ':'D','ı':'i','ß':'ss','æ':'ae','ð':'d','þ':'th'}.items(): s=s.replace(a,b)
    return re.sub('[^a-z ]','',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().replace('-',' ')).strip()
def get(u,data=None,tries=5):
    for i in range(tries):
        try:return json.load(urllib.request.urlopen(urllib.request.Request(u,data=data,headers=UA|{'Accept':'application/json'}),timeout=70))
        except Exception as e:
            err=e;time.sleep(float(getattr(e,'headers',{}).get('Retry-After',0) or 0)+2**i)
    print('FAIL',err,u[:100]);return {}
S=json.load(open(D+'selected.json',encoding='utf8'));pl=S['players']
dobs=sorted({p['dob'] for p in pl})
def q(ch):
    v=' '.join(f'"{d}T00:00:00Z"^^xsd:dateTime' for d in ch)
    s='SELECT ?p ?l ?a ?img ?dob ?cat ?sl ?w WHERE{VALUES ?dob{'+v+'} ?p wdt:P569 ?dob;wdt:P106 wd:Q937857;wikibase:sitelinks ?sl. OPTIONAL{?p wdt:P18 ?img} OPTIONAL{?p wdt:P373 ?cat} OPTIONAL{?p rdfs:label ?l FILTER(lang(?l)="en")} OPTIONAL{?p skos:altLabel ?a FILTER(lang(?a)="en")} OPTIONAL{?w schema:about ?p;schema:isPartOf <https://en.wikipedia.org/>}}'
    return get('https://query.wikidata.org/sparql',urllib.parse.urlencode({'query':s,'format':'json'}).encode()).get('results',{}).get('bindings',[])
rows=[]
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(q,[dobs[i:i+40] for i in range(0,len(dobs),40)]): rows+=r
I={}
for r in rows:
    k=r['p']['value'].split('/')[-1];e=I.setdefault(k,dict(q=k,dob=r['dob']['value'][:10],sl=int(r['sl']['value']),names=set(),imgs=set(),cat=None,w=None))
    for f in 'la':
        if f in r:e['names'].add(norm(r[f]['value']))
    if 'img' in r:e['imgs'].add(urllib.parse.unquote(r['img']['value'].split('FilePath/')[-1]))
    if 'cat' in r:e['cat']=r['cat']['value']
    if 'w' in r:e['w']=urllib.parse.unquote(r['w']['value'].split('/wiki/')[-1]).replace('_',' ')
B={}
for e in I.values():B.setdefault(e['dob'],[]).append(e)
out={};un=[]
for p in pl:
    best=None;nm={norm(p['n']),norm(p['full'])};tk=set(' '.join(nm).split())
    for e in B.get(p['dob'],[]):
        sc=0
        for x in e['names']:
            t=set(x.split())
            if x in nm:sc=max(sc,3)
            elif t and len(t&tk)>=2:sc=max(sc,2+len(t&tk)/len(t)/2)
            elif t and (t<=tk):sc=max(sc,1.8)
            elif any(len(z)>3 for z in t&tk):sc=max(sc,1)
        if sc and (best is None or (sc,e['sl'])>best[0]):best=((sc,e['sl']),e)
    if best and best[0][0]>=1:
        e=best[1];out[p['id']]=dict(q=e['q'],img=sorted(e['imgs']),cat=e['cat'],w=e['w'],sc=round(best[0][0],2),names=sorted(e['names'])[:3])
        if best[0][0]<1.8:print('weak',p['n'],p['full'],sorted(e['names'])[:4])
    else:un.append(p)
print('matched',len(out),'of',len(pl),'with img',sum(bool(v['img']) for v in out.values()));print('unmatched',[(p['n'],p['c'],p['o'],p['dob']) for p in un])
# unmatched current players + icons go via enwiki titles
def wiki(titles):
    r=get('https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',redirects=1,prop='pageprops|description',titles='|'.join(titles))))
    qy=r.get('query',{});m={x['from']:x['to'] for x in qy.get('normalized',[])+qy.get('redirects',[])}
    pg={v['title']:v for v in qy.get('pages',{}).values()};o={}
    for t in titles:
        z=t
        for _ in range(4):z=m.get(z,z)
        if z in pg and 'pageprops' in pg[z]:o[t]=(pg[z]['pageprops'].get('wikibase_item'),pg[z].get('description',''),z)
    return o
T={}
tl=[p['wiki'] for p in S['icons']]+[p['n'] for p in un]+[p['full'] for p in un]+[p['n']+' (footballer)' for p in un]
for i in range(0,len(tl),40):T|=wiki(tl[i:i+40])
want={}
for p in S['icons']:
    if p['wiki'] in T:want[p['id']]=T[p['wiki']]
    else:print('icon missing',p['wiki'])
for p in un:
    for t in(p['n']+' (footballer)',p['full'],p['n']):
        if t in T and 'football' in T[t][1].lower():want[p['id']]=T[t];break
qs=sorted({v[0] for v in want.values() if v[0]});E={}
for i in range(0,len(qs),45):E|=get('https://www.wikidata.org/w/api.php?'+urllib.parse.urlencode(dict(action='wbgetentities',format='json',ids='|'.join(qs[i:i+45]),props='claims|labels',languages='en'))).get('entities',{})
by={p['id']:p for p in un}
for pid,(qq,desc,t) in want.items():
    c=E.get(qq,{}).get('claims',{});g=lambda k:[x['mainsnak']['datavalue']['value'] for x in c.get(k,[]) if 'datavalue' in x['mainsnak']]
    dob=[x['time'][1:11] for x in g('P569')]
    if pid in by and dob and by[pid]['dob'][:4] not in [d[:4] for d in dob]:continue
    out[pid]=dict(q=qq,img=g('P18'),cat=(g('P373')or[None])[0],w=t,sc=9,names=[t],desc=desc)
    if pid>=900000 and 'football' not in desc.lower():print('icon desc?',t,desc)
json.dump(out,open(D+'wd.json','w',encoding='utf8'),ensure_ascii=False)
A=pl+S['icons'];print('TOTAL',len(out),'/',len(A),'img',sum(bool(v['img']) for v in out.values()))
print('NOIMG',[(p['n'],p['o']) for p in A if not out.get(p['id'],{}).get('img')][:150])
