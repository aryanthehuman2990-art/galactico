import socket;_g=socket.getaddrinfo;socket.getaddrinfo=lambda h,p,f=0,*a,**k:_g(h,p,socket.AF_INET,*a,**k)
import json,os,urllib.request,io
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__));R=os.path.join(H,'..')
UA={'User-Agent':'FootballAuctionHobbyGame/1.0'}
c=json.load(urllib.request.urlopen(urllib.request.Request('https://flagcdn.com/en/codes.json',headers=UA)));m={v:k for k,v in c.items()}
m.update({'Georgia':'ge','Ivory Coast':'ci','Ireland':'ie','Bosnia & Herzegovina':'ba','DR Congo':'cd','Cape Verde Islands':'cv','Cape Verde':'cv','Czechia':'cz','Turkey':'tr','Curaçao':'cw','Congo':'cg','Türkiye':'tr'})
json.dump(m,open(R+'/data-raw/flagcodes.json','w'))
s=json.load(open(R+'/data-raw/selected.json',encoding='utf8'));n={p['nat'] for p in s['players']+s['icons']}|{'Slovakia','Azerbaijan','Austria','Greece','Norway','Mexico','Ecuador','Scotland','Wales','Mali','Canada','Paraguay','Hungary','Czechia','Poland','Nigeria','Ghana','Algeria','Cameroon','Japan','South Korea','United States','Serbia','Ukraine','Sweden'}
print('unknown',[x for x in n if x not in m]);os.makedirs(R+'/public/flags',exist_ok=True)
def f(k):
    im=Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f'https://flagcdn.com/w80/{k}.png',headers=UA)).read())).convert('RGB');im.save(f'{R}/public/flags/{k}.webp',quality=85)
with ThreadPoolExecutor(5) as e:list(e.map(f,{m[x] for x in n if x in m}))
print(len(os.listdir(R+'/public/flags')))
