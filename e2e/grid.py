import sys
from PIL import Image
out,w,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);I=[Image.open(f'../shots/{x}.png').convert('RGB') for x in sys.argv[4:]];I=[i.resize((w,int(i.height*w/i.width))) for i in I];I=[i.crop((0,0,w,min(i.height,int(w*.95)))) for i in I];rows=[I[k:k+cols] for k in range(0,len(I),cols)];H=[max(i.height for i in r) for r in rows]
o=Image.new('RGB',(w*cols,sum(H)));y=0
for r,h in zip(rows,H):
    [o.paste(i,(w*k,y)) for k,i in enumerate(r)];y+=h
o.save(f'../shots/{out}.png')
