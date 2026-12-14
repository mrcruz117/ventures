import re,sys,json
def parse(path,start,end):
    L=open(path).read().split('\n')[start-1:end-1]
    out={}
    sp=[12,16,19.2,24]; cnt={}
    for l in L:
        m=re.match(r'\s*(Douglas fir-larch|Hem-fir|Southern pine|Spruce-pine-fir)\s+(SS|#1|#2|#3)\s+(.*)$',l)
        if not m: continue
        s,g,rest=m.groups()
        vals=re.findall(r'Note b|\d+\s?-\s?\d+',rest)
        vals=[v.replace(' ','') for v in vals]
        k=(s,g); i=cnt.get(k,0); cnt[k]=i+1
        if g!='#2': continue
        out.setdefault(s,{})[str(sp[i])]=vals
    return out
f=sys.argv[1]; a=int(sys.argv[2]); b=int(sys.argv[3])
print(json.dumps(parse(f,a,b)))
