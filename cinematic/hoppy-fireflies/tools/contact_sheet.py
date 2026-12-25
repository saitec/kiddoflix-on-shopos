import sys; from PIL import Image
d,fr,c=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]); a=[Image.open(f'build/{d}/png/{int(n):04d}.png') for n in fr]; w,h=a[0].size
s=Image.new('RGB',(w*c,h*-(-len(a)//c))); [s.paste(x,(w*(i%c),h*(i//c))) for i,x in enumerate(a)]; s.save(f'build/{d}/sheet.png')
