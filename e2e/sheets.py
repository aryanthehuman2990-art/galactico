import glob,sys
from PIL import Image
w=sys.argv[1];f=sorted(glob.glob(f'../shots/{w}-*.png'),key=lambda s:int(''.join(c for c in s.split('-')[-1] if c.isdigit())));I=[Image.open(x).convert('RGB') for x in f]
tw=390 if not w.endswith('desk') else 760;I=[i.resize((tw,int(i.height*tw/i.width))) for i in I];n=5 if not w.endswith('desk') else 2;per=5 if not w.endswith('desk') else 4
for s in range(0,len(I),per):
    g=I[s:s+per];h=max(i.height for i in g);o=Image.new('RGB',(tw*n,h*((len(g)+n-1)//n)))
    for k,i in enumerate(g):o.paste(i,((k%n)*tw,(k//n)*h))
    o.save(f'../shots/sheet-{w}-{s//per}.png')
