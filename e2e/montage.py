import sys,glob
from PIL import Image
out,w,h=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);I=[Image.open(f'../shots/{x}.png').convert('RGB') for x in sys.argv[4:]];I=[i.resize((w,int(i.height*w/i.width))).crop((0,0,w,min(h,int(i.height*w/i.width)))) for i in I]
o=Image.new('RGB',(w*len(I),max(i.height for i in I)));[o.paste(i,(w*k,0)) for k,i in enumerate(I)];o.save(f'../shots/{out}.png')
