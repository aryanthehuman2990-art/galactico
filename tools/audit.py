# Compare every card with the source dataset, and draw labelled photo sheets for checking by eye: audit.py [sheets]
import csv,json,sys,math
from PIL import Image,ImageDraw,ImageFont
g=json.load(open('public/data/game.json',encoding='utf8'));P=g['players']
src={int(r['player_id']):r for r in csv.DictReader(open('data-raw/players.csv',encoding='utf-8-sig'))}
bad=n=0;NAT={};CL={}
for p in P:
    if p.get('icon'):
        if not(80<=p['o']<=99 and len(p['s'])==6):print('icon range',p['n']);bad+=1
        continue
    r=src.get(p['id']);n+=1
    if not r:print('no source',p['n']);bad+=1;continue
    gk=r['position']=='GK';cols=['goalkeeping_diving','goalkeeping_handling','goalkeeping_kicking','goalkeeping_reflexes','movement_sprint_speed','goalkeeping_positioning'] if gk else ['pace','shooting','passing','dribbling','defending','physicality']
    want=[r.get(c) for c in cols];e=[]
    if int(r['overall_rating'])!=p['o']:e.append(('ovr',p['o'],r['overall_rating']))
    if r['position']!=p['p']:e.append(('pos',p['p'],r['position']))
    if None in want:
        e.append(('missing',cols))
    else:
        w=[int(float(x)) for x in want]
        if any(abs(a-b)>(12 if gk and i==4 else 0) for i,(a,b) in enumerate(zip(p['s'],w))):e.append(('stats',p['s'],w))
    NAT.setdefault(r['nationality'],set()).add(p['nat']);CL.setdefault(r['club'],set()).add(p['c'])
    if e:
        bad+=1
        if bad<40:print(p['n'],e)
print('renamed',{k:v for d in(NAT,CL) for k,v in d.items() if v!={k}});print('checked',n,'current players,',sum(1 for p in P if p.get('icon')),'icons, mismatches',bad)
if len(sys.argv)>1:
    I=sorted([p for p in P if p.get('img')],key=lambda p:(bool(p.get('icon')),-p['o'],p['n']));C,R,W,H=17,9,96,136;f=ImageFont.truetype('arialbd.ttf',11)
    for s in range(0,len(I),C*R):
        o=Image.new('RGB',(C*W,R*H),'#111');d=ImageDraw.Draw(o)
        for k,p in enumerate(I[s:s+C*R]):
            x,y=k%C*W,k//C*H;o.paste(Image.open(f"public/photos/{p['id']}.webp").convert('RGB').resize((W-2,113)),(x,y));d.text((x+1,y+114),p['n'][:15],font=f,fill='#fff');d.text((x+1,y+124),f"{p['o']} {p['c'][:11]}",font=f,fill='#fd3')
        o.save(f'shots/audit-{s//(C*R)}.png')
    print('sheets',math.ceil(len(I)/(C*R)))
