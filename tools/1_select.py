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
    gk=r['position']=='GK'
    st=[int(r[k] or 0) for k in (['goalkeeping_diving','goalkeeping_handling','goalkeeping_kicking','goalkeeping_reflexes','movement_sprint_speed','goalkeeping_positioning'] if gk else ['pace','shooting','passing','dribbling','defending','physicality'])]
    full=(r['first_name']+' '+r['last_name']).strip()
    P.append(dict(id=int(r['player_id']),n=r['common_name'] or full,full=full,o=int(r['overall_rating']),p=r['position'],a=r['alternate_positions'].split(),c=CLUB.get(r['club'],r['club']),lg=r['league'],nat=NAT.get(r['nationality'],r['nationality']),dob=r['birthdate'][:10],s=st,h=int(r['attacking_heading_accuracy'] or 50),fk=int(r['mentality_penalties'] or 50),g={'PL':0}))
P.sort(key=lambda p:-p['o'])
for p in P:p.pop('g')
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
o=lambda p:(p['o'],p.get('f',0))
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
print('union',len(use),'no form in PL pool',sum('f' not in p for p in pools['pl']))
W=['Paris Saint-Germain','Bayern Munich','Real Madrid','Liverpool','Inter Milan','Manchester City','Arsenal','Barcelona','Atlético Madrid','Borussia Dortmund','Roma','Sporting CP','Aston Villa','Porto','Manchester United','Club Brugge','Real Betis','PSV Eindhoven','Feyenoord','Lille','Bodø/Glimt','Napoli','RB Leipzig','Villarreal','Fenerbahçe','Shakhtar Donetsk','Galatasaray','Slavia Prague','Slovan Bratislava','VfB Stuttgart','AEK Athens','LASK','Como','Lens','Viking','Sabah']
C=collections.Counter(p['c'] for p in P)
for w in W:
    if C[w]<11:print('club?',w,C[w],[c for c in C if norm(w).split()[0] in norm(c)])
N=collections.Counter(p['nat'] for p in P);print(N.most_common(70))
