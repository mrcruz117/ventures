# Build the intake tool with any client as its finished sample.
# Usage: python3 intake/app/build_sample.py clients/keelhaven "Keelhaven, a Miami River boat yard." "boat yard" out.html
import json, csv, os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
M, blurb, kind, out = sys.argv[1].rstrip('/') + '/', sys.argv[2], sys.argv[3], sys.argv[4]
replay = json.load(open(M + 'intake-replay.json')); spec = json.load(open(M + 'intake-spec.json')); tickets = json.load(open(M + 'tickets.json'))
files = []
for f in sorted(os.listdir(M + 'files')):
    p = M + 'files/' + f
    if f.endswith('.csv'):
        rows = list(csv.reader(open(p, encoding='utf-8'))); files.append({'name': f, 'rows': len(rows) - 1, 'cols': len(rows[0])})
    else: files.append({'name': f, 'kb': round(os.path.getsize(p) / 1024)})
who = []
for t in replay:
    if t['role'] != 'ai' and t['who'] not in who: who.append(t['who'])
name = spec['business']['name']
js = json.dumps({'replay': replay, 'spec': spec, 'tickets': tickets, 'files': files, 'room': who}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
src = open(os.path.join(ROOT, 'src.html'), encoding='utf-8').read()
for a, b in [('Marea, a two-location restaurant group. 2-minute replay.', blurb + ' 2-minute replay.'),
             ('fictional restaurant.', 'fictional ' + kind + '.'), ('restaurant intake.', kind + ' intake.'),
             ('the Marea sample', 'the ' + name + ' sample'), ('The Marea sample', 'The ' + name + ' sample'),
             ('finished Marea intake', 'finished ' + name + ' intake'), ("||'Marea'", "||" + json.dumps(name))]:
    src = src.replace(a, b)
open(out, 'w', encoding='utf-8').write(src.replace('__MAREA__', js))
print('ok', out, len(src))
