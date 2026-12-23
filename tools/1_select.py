# Picks auction pools from the raw data, computes form, and writes data-raw/selected.json (+ squads for rounds 2 and 3)
import csv,json,re,unicodedata,collections,os
D=os.path.join(os.path.dirname(__file__),'..','data-raw')+'/'
def norm(s):
    s=s.replace('ø','o').replace('Ø','O').replace('ł','l').replace('Ł','L').replace('đ','d').replace('ı','i').replace('ß','ss').replace('æ','ae')
    return re.sub('[^a-z ]','',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().replace('-',' ')).strip()
CLUB={'Lombardia FC':'Inter Milan','Milano FC':'AC Milan','Bergamo Calcio':'Atalanta','Latium':'Lazio','Man Utd':'Manchester United','Spurs':'Tottenham',"Nott'm Forest":'Nottingham Forest','Newcastle Utd':'Newcastle United','AFC Bournemouth':'Bournemouth','FC Barcelona':'Barcelona','Atlético de Madrid':'Atlético Madrid','Villarreal CF':'Villarreal','CA Osasuna':'Osasuna','Getafe CF':'Getafe','RC Deportivo':'Deportivo La Coruña','Levante UD':'Levante','Sevilla FC':'Sevilla','RCD Espanyol':'Espanyol','R. Racing Club':'Racing Santander','Valencia CF':'Valencia','D. Alavés':'Alavés','Málaga CF':'Málaga','Elche CF':'Elche','Celta':'Celta Vigo','FC Bayern München':'Bayern Munich','Paris SG':'Paris Saint-Germain','SSC Napoli':'Napoli','AS Roma':'Roma','Leverkusen':'Bayer Leverkusen','FC Porto':'Porto','SL Benfica':'Benfica','Olympiacos FC':'Olympiacos','OL':'Lyon','OM':'Marseille','AS Monaco':'Monaco','Stade Rennais FC':'Rennes','LOSC Lille':'Lille','Frankfurt':'Eintracht Frankfurt','RC Lens':'Lens','TSG Hoffenheim':'Hoffenheim','PSV':'PSV Eindhoven','Inter Miami CF':'Inter Miami','Ipswich':'Ipswich Town'}
raw=[r for r in csv.DictReader(open(D+'players.csv',encoding='utf8')) if r['gender'].startswith('Men')]
NAT={'Republic of Ireland':'Ireland','Holland':'Netherlands','Czech Republic':'Czechia','Korea Republic':'South Korea',"Côte d'Ivoire":'Ivory Coast','Türkiye':'Turkey','Cabo Verde':'Cape Verde','Congo DR':'DR Congo','China PR':'China','Bosnia and Herzegovina':'Bosnia & Herzegovina'}
P=[];seen=set()
for r in raw:
    if r['player_id'] in seen: continue
    seen.add(r['player_id'])
    full=(r['first_name']+' '+r['last_name']).strip()
    # only who he is comes from this file: name, club, country, birthday. Every number comes from 0_ratings.py
    P.append(dict(id=int(r['player_id']),n=r['common_name'] or full,full=full,c=CLUB.get(r['club'],r['club']),lg=r['league'],nat=NAT.get(r['nationality'],r['nationality']),dob=r['birthdate'][:10],gk0=r['position']=='GK',pos0=r['position'],cm0=int(r['height_cm'] or 181)))
R=json.load(open(D+'rated.json',encoding='utf8'));bd=collections.defaultdict(list);bn=collections.defaultdict(list)
for q in R:bd[q['dob']].append(q);bn[norm(q['n'])].append(q)
def same(a,b):
    x,y=norm(a).split(),norm(b).split();k=set(x)&set(y)
    return bool(k) and (len(k)>1 or len(x)==1 or len(y)==1 or x[-1] in k or y[-1] in k)
def rated(p):
    tk=set((norm(p['full'])+' '+norm(p['n'])).split());c=[(len(tk&set(norm(q['n']).split())),q['mins'],q) for q in bd[p['dob']] if (same(p['full'],q['n']) or same(p['n'],q['n'])) and (q['p']=='GK')==p['gk0']]
    if c:return max(c,key=lambda x:x[:2])[2]
    y=int(p['dob'][:4]);c=[q for k in {norm(p['n']),norm(p['full'])} for q in bn[k] if q['dob'][:4].isdigit() and abs(int(q['dob'][:4])-y)<=1 and (q['p']=='GK')==p['gk0']]
    return c[0] if len(c)==1 else None
used={};lost=[]
for p in P:
    q=rated(p)
    if not q or q['t'] in used:lost.append(p);continue
    used[q['t']]=p;p.update({k:q[k] for k in('o','p','a','s','h','fk')})
# newly promoted sides: men with no top-flight record yet all start from one modest rating for their position
OFF=dict(CB=[-6,-34,-12,-12,2,2],LB=[3,-20,-5,-3,-3,-6],RB=[3,-20,-5,-3,-3,-6],CDM=[-7,-14,-1,-3,-1,1],CM=[-4,-8,1,0,-9,-3],CAM=[0,-3,1,2,-26,-12],LM=[5,-7,-2,1,-20,-10],RM=[5,-7,-2,1,-20,-10],LW=[7,-4,-5,2,-34,-13],RW=[7,-4,-5,2,-34,-13],ST=[3,1,-11,-3,-38,0])
TOP5={'Premier League','LALIGA EA SPORTS','Serie A Enilive','Bundesliga',"Ligue 1 McDonald's"};est=0
for p in lost:
    if p['lg'] in TOP5 and p['dob']<'2006':
        q=p['pos0'];q={'LWB':'LB','RWB':'RB','CF':'ST'}.get(q,q);b=70;est+=1
        p.update(o=b,p=q,a=[],s=[70,69,63,71,42,70] if q=='GK' else [b+v for v in OFF[q]],h=14 if q=='GK' else max(35,min(85,round(b-12+(8 if q in('CB','ST') else -6)+.8*(p['cm0']-181)))),fk=20 if q=='GK' else round(.72*(b+OFF[q][1])+.2*(b+OFF[q][2])+5))
print('starting rating given to',est);print('rated',len(used),'not in the match records',len(lost),collections.Counter(p['lg'] for p in lost).most_common(12))
P=[p for p in P if 'o' in p]
P.sort(key=lambda p:-p['o'])
for p in P:[p.pop(k) for k in('gk0','pos0','cm0')]
# ---- form (0-10) from this season's published stats
def pct(vals):
    s=sorted(vals);n=len(s)
    import bisect
    return lambda v:bisect.bisect_left(s,v)/max(1,n-1)
def fl(x):
    try:return float(x)
    except:return 0.0
byk=collections.defaultdict(list)
def keys(p):
    f=norm(p['full']).split();k={norm(p['n']),norm(p['full'])}
    if len(f)>1:k|={f[0]+' '+f[-1],f[0]+' '+f[1]}
    return k
for p in P:
    for k in keys(p):byk[k].append(p)
def find(name,league=None,dob=None):
    n=norm(name);c=[p for p in byk.get(n,[]) if (not league or p['lg']==league)]
    if dob and not c:
        toks=set(n.split());c=[p for p in P if p['dob']==dob and toks&set((norm(p['full'])+' '+norm(p['n'])).split())]
    if not c and league:
        t=n.split()
        if t:c=[p for p in P if p['lg']==league and set(t)<=set((norm(p['full'])+' '+norm(p['n'])).split())]
    return c[0] if c else None
form={};note={}
pl=[r for r in csv.DictReader(open(D+'pl.csv',encoding='utf8')) if fl(r['season_minutes'])>=500]
miss=0
f1=pct([fl(r['season_points'])/fl(r['season_minutes']) for r in pl]);f2=pct([fl(r['form']) for r in pl]);f3=pct([fl(r['season_points']) for r in pl])
for r in pl:
    p=find(r['full_name'],'Premier League',r['date_of_birth'][:10]) or find(r['web_name'],'Premier League')
    if not p: miss+=1;continue
    form[p['id']]=round(4+6*(.3*f1(fl(r['season_points'])/fl(r['season_minutes']))+.35*f2(fl(r['form']))+.35*f3(fl(r['season_points']))),1)
    note[p['id']]=[int(fl(r['gws_played'])or 0),int(fl(r['season_goals'])),int(fl(r['season_assists'])),int(fl(r['season_clean_sheets']))]
print('PL form',len(pl),'unmatched',miss)
ll=[r for r in csv.DictReader(open(D+'laliga.csv',encoding='utf8')) if fl(r['mins'])>=500]
g1=pct([fl(r['rating']) for r in ll]);g2=pct([fl(r['g'])+fl(r['a']) for r in ll]);miss=0
for r in ll:
    p=find(r['name'],'LALIGA EA SPORTS')
    if not p: miss+=1;continue
    form[p['id']]=round(4+6*(.75*g1(fl(r['rating']))+.25*g2(fl(r['g'])+fl(r['a']))),1)
    note[p['id']]=[int(fl(r['mp'])),int(fl(r['g'])),int(fl(r['a'])),-1]
print('LL form',len(ll),'unmatched',miss)
for l,name in {'ita.1':'Serie A Enilive','ger.1':'Bundesliga','fra.1':"Ligue 1 McDonald's",'por.1':'Liga Portugal','ned.1':'Eredivisie','tur.1':'Trendyol Süper Lig'}.items():
    rows={}
    for s in json.load(open(D+f'espn_{l}.json',encoding='utf8')).get('stats',[]):
        for x in s['leaders']:
            st={q['name']:q['value'] for q in x['athlete']['statistics']}
            rows[x['athlete']['displayName']]=(st.get('appearances',0),st.get('totalGoals',0),st.get('goalAssists',0))
    miss=0;w={'por.1':.75,'ned.1':.75,'tur.1':.75}.get(l,1)
    for n,(m,g,a) in rows.items():
        p=find(n,name)
        if not p: miss+=1;continue
        form[p['id']]=round(min(9.9,5.2+w*(g*.36+a*.27)),1);note[p['id']]=[int(m),int(g),int(a),-1]
    print(l,len(rows),'unmatched',miss)
for p in P:
    if p['id'] in form:p['f']=form[p['id']];p['fs']=note[p['id']]
# ---- pools
G=lambda p:'G' if p['p']=='GK' else 'D' if p['p'] in('CB','LB','RB','LWB','RWB') else 'F' if p['p'] in('ST','CF','LW','RW') else 'M'
def pick(src,q,key):
    out=[]
    for g,n in q.items(): out+=sorted([p for p in src if G(p)==g],key=key,reverse=True)[:n]
    return out
o=lambda p:(p['o'],p.get('f',0),p['id'])
TOP={'Premier League','LALIGA EA SPORTS','Serie A Enilive','Bundesliga',"Ligue 1 McDonald's",'Liga Portugal','Eredivisie','Trendyol Süper Lig'}
pools=dict(
 pl=pick([p for p in P if p['lg']=='Premier League'],dict(G=26,D=105,M=95,F=64),o),
 ll=pick([p for p in P if p['lg']=='LALIGA EA SPORTS'],dict(G=26,D=105,M=95,F=64),o),
 all=pick(P,dict(G=40,D=140,M=135,F=105),o),
)
GKf=[p for p in P if p['p']=='GK' and 'f' in p]
pools['form']=pick([p for p in P if 'f' in p and p['o']>=72 and (p['f']>=6.6 or p['p']=='GK' or G(p)=='D')],dict(G=20,D=72,M=78,F=62),lambda p:(p['f'],p['o']))
use={}
for k,v in pools.items():
    print(k,len(v),{g:(min(x['o'] for x in v if G(x)==g),sum(G(x)==g for x in v)) for g in 'GDMF'})
    for p in v:use.setdefault(p['id'],p).setdefault('k',[]).append(k)
print('top form',[(p['n'],p['f'],p['o']) for p in sorted(pools['form'],key=lambda p:-p['f'])[:40]])
icons=[]
for i,l in enumerate(x for x in open(os.path.dirname(__file__)+'/icons.txt',encoding='utf8') if x.strip() and x[0]!='#'):
    n,w,p,a,nat,c,ov,s=l.strip().split('|');icons.append(dict(id=900000+i,n=re.sub(r' \(\d+\)','',n),full=w,wiki=w,o=int(ov),p=p,a=a.split(),c=c,lg='Icon',nat=nat,s=list(map(int,s.split())),k=['icons']))
print('icons',len(icons),collections.Counter(map(G,icons)))
json.dump(dict(players=list(use.values()),icons=icons),open(D+'selected.json','w',encoding='utf8'),ensure_ascii=False)
json.dump(P,open(D+'allmen.json','w',encoding='utf8'),ensure_ascii=False)
old={x['id'] for x in json.load(open(os.path.join(os.path.dirname(__file__),'..','public','data','game.json'),encoding='utf8'))['players']}
new=[p for p in use.values() if p['id'] not in old];print('new faces',len(new),[(p['n'],p['o'],p['c']) for p in sorted(new,key=lambda p:-p['o'])[:40]])
print('union',len(use),'no form in PL pool',sum('f' not in p for p in pools['pl']))
W=['Paris Saint-Germain','Bayern Munich','Real Madrid','Liverpool','Inter Milan','Manchester City','Arsenal','Barcelona','Atlético Madrid','Borussia Dortmund','Roma','Sporting CP','Aston Villa','Porto','Manchester United','Club Brugge','Real Betis','PSV Eindhoven','Feyenoord','Lille','Bodø/Glimt','Napoli','RB Leipzig','Villarreal','Fenerbahçe','Shakhtar Donetsk','Galatasaray','Slavia Prague','Slovan Bratislava','VfB Stuttgart','AEK Athens','LASK','Como','Lens','Viking','Sabah']
C=collections.Counter(p['c'] for p in P)
for w in W:
    if C[w]<11:print('club?',w,C[w],[c for c in C if norm(w).split()[0] in norm(c)])
N=collections.Counter(p['nat'] for p in P);print(N.most_common(70))
