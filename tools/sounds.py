"""Fetch the free-licence recordings used for the sound effects (source files land in data-raw/snd)."""
import json,urllib.parse,urllib.request,time,sys,os
H={'User-Agent':'Mozilla/5.0 asset-search'}
def api(**k):
    k|=dict(action='query',format='json',prop='imageinfo',iiprop='url|size|extmetadata')
    return json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(k),headers=H),timeout=30)).get('query',{}).get('pages',{}).values()
if sys.argv[1]=='find':
    for q in sys.argv[2:]:
        print('==',q)
        for p in api(generator='search',gsrnamespace=6,gsrlimit=40,gsrsearch=q+' filetype:audio'):
            i=p['imageinfo'][0];d=i.get('duration') or 0
            if 1.5<d<240 and not p['title'].startswith(('File:LL-','File:De-','File:En-')):print(p['title'][:100],round(d,1),i['extmetadata'].get('LicenseShortName',{}).get('value'))
        time.sleep(1.5)
else:
    for t in sys.argv[2:]:
        for p in api(titles='File:'+t):
            i=p['imageinfo'][0];m=i['extmetadata'];o='data-raw/snd/'+t.replace(' ','_').replace("'",'')
            open(o,'wb').write(urllib.request.urlopen(urllib.request.Request(i['url'],headers=H),timeout=60).read());print(o,os.path.getsize(o),m['LicenseShortName']['value'],'|',m.get('Artist',{}).get('value','')[:120])
        time.sleep(1.5)
