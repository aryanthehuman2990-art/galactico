"""Our own player ratings, worked out from match records only.
In:  data-raw/tm/*.csv.gz (CC0, github.com/dcaribou/transfermarkt-datasets), data-raw/players.csv (names, birthdays and clubs ONLY).
Out: data-raw/rated.json  {our id: {o, p, a, s, h, fk, ...}}
1. every club and country gets a strength from its results (Elo, all matches since 2021)
2. a player's level = how strong the sides are that trust him, how much they play him, and what happens while he is on:
   goals and assists against that opposition for attackers, goals conceded against expectation for defenders and keepers
3. levels are ranked inside each position group and read off one fixed scale"""
import pandas as pd,numpy as np,json,re,unicodedata,collections,sys,os
T='data-raw/tm/';NOW=pd.Timestamp('2026-07-10')
g=pd.read_csv(T+'games.csv.gz',low_memory=False,usecols=['game_id','competition_id','season','date','home_club_id','away_club_id','home_club_goals','away_club_goals','competition_type'])
g['date']=pd.to_datetime(g.date);g=g[(g.date>='2020-07-01')&g.home_club_goals.notna()&g.home_club_id.notna()].drop_duplicates('game_id').sort_values('date')
clubs=pd.read_csv(T+'clubs.csv.gz');dom=dict(zip(clubs.club_id,clubs.domestic_competition_id))
# leagues that rarely meet each other need a sensible starting point; results do the rest
START=collections.defaultdict(lambda:1400,GB1=1700,ES1=1660,IT1=1650,L1=1640,FR1=1610,PO1=1540,NL1=1540,BE1=1500,TR1=1500,BRA1=1560,ARG1=1500,SA1=1440,MLS1=1420,MEX1=1450,RU1=1470,A1=1460,C1=1450,DK1=1450,SC1=1430,GR1=1470,TS1=1460,UKR1=1460,JAP1=1420,KR1=1430,SER1=1430,NO1=1430)
E={};nat=set(g[g.competition_type=='national_team_competition'].home_club_id)|set(g[g.competition_type=='national_team_competition'].away_club_id)
rows=[]
for r in g.itertuples():
    h,a=int(r.home_club_id),int(r.away_club_id);n=r.competition_type=='national_team_competition'
    eh=E.setdefault(h,1600 if n else START[dom.get(h)]);ea=E.setdefault(a,1600 if n else START[dom.get(a)])
    d=eh-ea+(0 if n else 55);x=1/(1+10**(-d/400));gd=r.home_club_goals-r.away_club_goals;w=1 if gd>0 else .5 if gd==0 else 0
    k=(34 if n else 30 if r.competition_id in('CL','EL','UCOL','CLQ','ELQ','KLUB') else 16)*(1+.35*max(0,min(abs(gd),5)-1))
    rows.append((r.game_id,h,a,eh,ea,d));E[h]=eh+k*(w-x);E[a]=ea-k*(w-x)
X=pd.DataFrame(rows,columns=['game_id','h','a','eh','ea','d']).set_index('game_id')
nm=dict(zip(clubs.club_id,clubs.name));print('strongest clubs',[(nm.get(k,k),round(v)) for k,v in sorted(E.items(),key=lambda q:-q[1]) if k not in nat][:22])
A=pd.read_csv(T+'appearances.csv.gz',usecols=['game_id','player_id','player_club_id','date','competition_id','yellow_cards','red_cards','goals','assists','minutes_played'])
A['date']=pd.to_datetime(A.date);A=A[A.date>='2022-07-01'].merge(X,left_on='game_id',right_index=True).merge(g[['game_id','home_club_goals','away_club_goals','competition_type']],on='game_id')
home=A.player_club_id==A.h;A['own']=np.where(home,A.eh,A.ea);A['opp']=np.where(home,A.ea,A.eh);A['ga']=np.where(home,A.away_club_goals,A.home_club_goals);A['gf']=np.where(home,A.home_club_goals,A.away_club_goals);A['edge']=np.where(home,A.d,-A.d)
A['m']=A.minutes_played.clip(0,90)/90;age=(NOW-A.date).dt.days;A['w']=.5**(age/420)
# goals a side of this strength should score / concede against this opposition
A['xf']=1.38*np.exp(A.edge/520);A['xa']=1.38*np.exp(-A.edge/520)
A['mw']=A.m*A.w;A['big']=(A.opp>1690)|A.competition_id.isin(['CL','FIWC','EURO','COPA'])
q=lambda c:(A[c]*A.w).groupby(A.player_id).sum()
P=pd.DataFrame({'mw':A.mw.groupby(A.player_id).sum(),'mins':(A.m*90).groupby(A.player_id).sum(),'apps':A.groupby('player_id').size()})
P['lvl']=(A.own*A.mw).groupby(A.player_id).sum()/P.mw;P['oppl']=(A.opp*A.mw).groupby(A.player_id).sum()/P.mw
hard=np.exp((A.opp-1600)/650)
P['g']=(A.goals*A.w*hard).groupby(A.player_id).sum();P['as_']=(A.assists*A.w*hard).groupby(A.player_id).sum()
P['def']=((A.xa-A.ga)*A.mw).groupby(A.player_id).sum();P['net']=((A.gf-A.ga-A.xf+A.xa)*A.mw).groupby(A.player_id).sum()
P['cs']=(((A.ga==0)&(A.m>.95))*A.w).groupby(A.player_id).sum()
B=A[A.big];P['bigm']=B.mw.groupby(B.player_id).sum();P['bigg']=((B.goals+.7*B.assists)*B.w).groupby(B.player_id).sum();P=P.fillna(0)
# trust: share of his side's league minutes over the last two seasons (injuries hurt this, so it only counts a little)
L=A[(A.date>='2024-08-01')&(A.competition_type=='domestic_league')];tg=L.groupby('player_club_id').game_id.nunique();pm=L.groupby(['player_id','player_club_id']).m.sum().reset_index();pm['tg']=pm.player_club_id.map(tg)
P['trust']=(pm.groupby('player_id').m.sum()/pm.groupby('player_id').tg.max()).clip(0,1);P['trust']=P.trust.fillna(.25)
pl=pd.read_csv(T+'players.csv.gz').set_index('player_id');P=P.join(pl[['name','date_of_birth','sub_position','position','height_in_cm','international_caps','international_goals','country_of_citizenship','current_club_id','market_value_in_eur']])
P=P[P.sub_position.notna()]
# positions actually played
PM={'Goalkeeper':'GK','Centre-Back':'CB','Left-Back':'LB','Right-Back':'RB','Defensive Midfield':'CDM','Central Midfield':'CM','Attacking Midfield':'CAM','Left Midfield':'LM','Right Midfield':'RM','Left Winger':'LW','Right Winger':'RW','Second Striker':'CF','Centre-Forward':'ST'}
if not os.path.exists('data-raw/tm/pos.csv'):
    l=pd.read_csv(T+'game_lineups.csv.gz',usecols=['date','player_id','type','position'],low_memory=False);l=l[(l.type=='starting_lineup')&(l.date>='2024-07-01')&l.position.isin(PM)];l['w']=1+(l.date>='2025-07-01');l.groupby(['player_id','position']).w.sum().reset_index().to_csv('data-raw/tm/pos.csv',index=False)
po=pd.read_csv('data-raw/tm/pos.csv');pos={}
for i,x in po.groupby('player_id'):pos[i]={PM[a]:b for a,b in zip(x.position,x.w)}
def place(i,sub):
    m=PM[sub];c=pos.get(i,{});n=sum(c.values())
    if m=='GK' or n<8:return m,[]
    c=dict(c);top=max(c,key=c.get)
    if c[top]>=1.5*c.get(m,0) and top!='GK':m=top
    alt=[k for k,v in sorted(c.items(),key=lambda q:-q[1]) if k!=m and k!='GK' and v>=.1*n][:3];return m,alt
pp=[place(i,s) for i,s in zip(P.index,P.sub_position)];P['p']=[x[0] for x in pp];P['a']=[x[1] for x in pp]
GR=lambda p:'G' if p=='GK' else 'D' if p in('CB','LB','RB','LWB','RWB') else 'F' if p in('ST','CF','LW','RW') else 'M'
P['gr']=P.p.map(GR);P['full']=P.p.isin(['LB','RB'])
K=6.0;base=P[P.mw>6].groupby('p')[['g','as_','mw']].sum();bg=(base.g/base.mw).to_dict();ba=(base.as_/base.mw).to_dict()
P['g90']=(P.g+K*P.p.map(bg))/(P.mw+K);P['a90']=(P.as_+K*P.p.map(ba))/(P.mw+K);P['d90']=P['def']/(P.mw+14);P['n90']=P.net/(P.mw+14);P['cs90']=P.cs/(P.mw+K)
dg=P.g90-P.p.map(bg);da=P.a90-P.p.map(ba)
caps=np.log1p(P.international_caps.fillna(0))/np.log(120)
now=A[A.date>='2025-07-01'].groupby('player_id').m.sum();P['now']=(now/30).clip(0,1);P['now']=P.now.fillna(0)
Wg=P.gr.map(dict(G=0,D=95,M=165,F=215));Wa=P.gr.map(dict(G=0,D=150,M=215,F=200));Wd=P.gr.map(dict(G=190,D=130,M=45,F=0));Wn=P.gr.map(dict(G=30,D=60,M=75,F=60))
# what clubs would pay, with age taken out (a 33-year-old is cheap for his level, a 19-year-old dear)
yrs=((NOW-pd.to_datetime(P.date_of_birth,errors='coerce')).dt.days/365.25).fillna(26);P['yrs']=yrs
agef=np.interp(yrs,[17,19,21,24,27,29,31,33,35,37,40],[2.0,1.75,1.4,1.08,1.0,.8,.52,.3,.17,.1,.05])*np.where(P.gr=='G',.55,1)
P['val']=np.log((P.market_value_in_eur.fillna(2e5)/agef).clip(1e5,2.2e8)/1e6)
P['score']=.62*P.lvl+.8*(Wg*dg+Wa*da+Wd*P.d90+Wn*P.n90)+95*P.trust+45*caps+55*P.now+60*np.minimum(1,P.bigm/9)+62*P.val-170*np.exp(-P.mw/7)
# one fixed scale: rank inside the group -> rating
SC=dict(G=[(1,92),(3,90),(8,88),(20,85),(45,82),(90,79),(180,75),(400,70),(1200,60)],D=[(1,91),(5,89.5),(15,88),(40,86),(90,83.5),(190,81),(380,78),(800,74),(1800,69),(5000,60)],M=[(1,93),(4,91),(12,89),(35,86.5),(80,84),(170,81.500),(350,78.500),(800,74),(1800,69),(5000,60)],F=[(1,94),(4,92),(10,90),(25,88),(60,85),(130,82),(260,79),(600,75),(1400,69),(4000,60)])
P['rk']=P.groupby('gr').score.rank(ascending=False,method='first')
P['o']=[int(round(np.interp(np.log(r),[np.log(a) for a,_ in SC[k]],[b for _,b in SC[k]]))) for r,k in zip(P.rk,P.gr)]
if __name__=='__main__':
    for k in 'GDMF':print(k,', '.join(f'{r["name"]} {r.o}{r.p}' for _,r in P[P.gr==k].sort_values('score',ascending=False).head(48).iterrows()))
    P.to_pickle('data-raw/tm/P.pkl')
# ---- six attributes: a shape for the position, moved by what the player's own record shows
Z=lambda c,lim=2.2:((P[c]-P.groupby('p')[c].transform('mean'))/P.groupby('p')[c].transform('std')).fillna(0).clip(-lim,lim)
core=P.o>=66
def zz(c,lim=2.2):
    b=P[core].groupby('p')[c];return ((P[c]-P.p.map(b.mean()))/P.p.map(b.std())).fillna(0).clip(-lim,lim)
OFF=dict(CB=[-8,-38,-14,-14,2,1],LB=[1,-22,-5,-3,-3,-6],RB=[1,-22,-5,-3,-3,-6],CDM=[-10,-16,-1,-3,-1,0],CM=[-7,-9,1,0,-9,-4],CAM=[-3,-4,1,2,-28,-14],LM=[2,-8,-2,1,-20,-11],RM=[2,-8,-2,1,-20,-11],LW=[4,-4,-5,2,-38,-15],RW=[4,-4,-5,2,-38,-15],CF=[0,0,-3,1,-38,-10],ST=[0,1,-12,-3,-42,-3])
h=P.height_in_cm.fillna(182);y=P.yrs;zg,za,zd,zn=zz('g90'),zz('a90'),zz('d90'),zz('n90')
off=np.array([OFF.get(p,[0]*6) for p in P.p]);o=P.o.values
old=np.clip(y-29,0,9)
S=np.stack([o+off[:,0]-1.5*old-.28*(h-181)+np.clip(24-y,0,4)*.5+(o<80)*(80-o)*.35,
 o+off[:,1]+3.6*zg-.4*za,o+off[:,2]+3.2*za+.5*old+.6*zn,o+off[:,3]+1.6*za+1.2*zg-.18*(h-181)-.5*old,
 o+off[:,4]+2.2*zd+.25*old,o+off[:,5]+.42*(h-181)+np.clip(y-22,-4,5)*.7-.6*np.clip(y-33,0,6)],1)
gk=(P.p=='GK').values;zc=zz('cs90').values
S[gk]=np.stack([o+1.4*zd,o-1+.9*zc+.2*old,o-7+.8*zn,o+1.500+.9*zd-.2*old,46+.12*(o-70)-1.2*old,o+.5*old+.6*zc],1)[gk]
S=np.where(S>88,88+(S-88)*.6,S);S=np.clip(np.round(S),20,97).astype(int)
H=np.where(gk,14,np.clip(np.round(o-14+P.p.map(dict(CB=10,ST=9,CF=3,CDM=1)).fillna(-9)+.85*(h-181)),30,95)).astype(int)
F=np.where(gk,20,np.clip(np.round(.72*S[:,1]+.2*S[:,2]+5+2*zg),30,94)).astype(int)
rec=[dict(t=int(i),n=r['name'],dob=str(r.date_of_birth)[:10],o=int(r.o),p=r.p,a=r.a,s=[int(v) for v in S[k]],h=int(H[k]),fk=int(F[k]),mins=int(r.mins),nat=r.country_of_citizenship,cm=int(h.iloc[k])) for k,(i,r) in enumerate(P.iterrows())]
json.dump(rec,open('data-raw/rated.json','w',encoding='utf8'),ensure_ascii=False)
if __name__=='__main__':
    for q in rec:
        if q['n'] in('Erling Haaland','Kylian Mbappé','Virgil van Dijk','Lamine Yamal','Rodri','Kevin De Bruyne','Thibaut Courtois','Achraf Hakimi','Declan Rice','Bukayo Saka'):print(q)
