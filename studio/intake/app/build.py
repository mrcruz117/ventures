import json, csv, os, io
H=os.path.dirname(os.path.abspath(__file__))
M=os.path.join(H,'../../clients/marea/')
replay=json.load(open(M+'intake-replay.json'))
spec=json.load(open(M+'intake-spec.json'))
tickets=json.load(open(M+'tickets.json'))
files=[]
for f in sorted(os.listdir(M+'files')):
    p=M+'files/'+f
    if f.endswith('.csv'):
        rows=list(csv.reader(open(p,encoding='utf-8')))
        files.append({'name':f,'rows':len(rows)-1,'cols':len(rows[0])})
    else:
        files.append({'name':'Website text','kb':round(os.path.getsize(p)/1024)})
who=[]
for t in replay:
    if t['role']!='ai' and t['who'] not in who: who.append(t['who'])
data={'replay':replay,'spec':spec,'tickets':tickets,'files':files,'room':who}
js=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
src=open(os.path.join(H,'src.html'),encoding='utf-8').read()
out=src.replace('__MAREA__',js)
open(os.path.join(H,'index.html'),'w',encoding='utf-8').write(out)
print('ok',len(out))
