# Hand corrections after checking every photo by eye (runs after 3_photos.py)
import sys;sys.argv=['x','none']
src=open(__file__.replace('3b_fix','3_photos'),encoding='utf8').read().split("mode=sys.argv[1]")[0];exec(src)
FORCE={258498:'Bart Verbruggen.png',270409:'Manchester City 2025 06 26 Juventus (cropped).jpg',258885:'Luiz Júnior 2023.png'}
SKIP=[70966,277432,256958,235840,278339,193314,223952,232498,260546,206590,210676,268804,240277,243154,204936,74462,240289,272449]
for i,f in FORCE.items():
    C[str(i)]=[c for c in C[str(i)] if c[1]==f][:1];_,r=job(BY[i]);print(BY[i]['n'],r and r['file']);done[str(i)]=r or done[str(i)]
W[900013]={'q':'Q483629','cat':None};q=json.loads(urllib.request.urlopen(urllib.request.Request('https://www.wikidata.org/w/api.php?'+urllib.parse.urlencode(dict(action='wbsearchentities',search='Júlio César Soares Espíndola',language='en',format='json')),headers=UA),timeout=30).read())
print([(x['id'],x.get('label'),x.get('description')) for x in q['search']])
if q['search']:W[900013]['q']=q['search'][0]['id']
KEL=next(p['id'] for p in A if p['n'].startswith('Caoimh'))
for i in(900013,KEL):
    time.sleep(3);c=[x for x in search_extra(BY[i]) if i!=KEL or 1];print(BY[i]['n'],[x[1] for x in c])
    if c:
        old=done.get(str(i));C[str(i)]=c;_,r=job(BY[i]);print(r);done[str(i)]=r or old
for i in SKIP:
    if done.get(str(i)):done[str(i)]['skip']=1
save()
# two originals are too small for a thumbnail size: use the file itself
_t=thumb
def thumb(ii):return _t(ii) or ii['url'].split('?')[0]
for i in(258498,270409):
    _,r=job(BY[i]);print(BY[i]['n'],r and (r['file'],r['fw']));done[str(i)]=r or done[str(i)];time.sleep(2)
save()
