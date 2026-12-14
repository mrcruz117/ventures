# Intake tool, loaded with Linden's interview instead of Marea's (same tool, different data).
import json, csv, os
H = os.path.dirname(os.path.abspath(__file__))
M = os.path.join(H, '../')
SRC = os.path.join(H, '../../../intake/app/src.html')
DIST = os.path.join(H, '../../../dist/linden')
replay = json.load(open(M + 'intake-replay.json')); spec = json.load(open(M + 'intake-spec.json')); tickets = json.load(open(M + 'tickets.json'))
files = []
for f in sorted(os.listdir(M + 'files')):
    rows = list(csv.reader(open(M + 'files/' + f, encoding='utf-8')))
    files.append({'name': f, 'rows': len(rows) - 1, 'cols': len(rows[0])})
who = []
for t in replay:
    if t['role'] != 'ai' and t['who'] not in who: who.append(t['who'])
js = json.dumps({'replay': replay, 'spec': spec, 'tickets': tickets, 'files': files, 'room': who}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
out = open(SRC, encoding='utf-8').read().replace('__MAREA__', js).replace('the Marea sample', 'the sample').replace('finished Marea intake', 'finished intake')
os.makedirs(DIST, exist_ok=True)
open(os.path.join(DIST, 'intake.html'), 'w', encoding='utf-8').write(out)
print('ok', len(out))
