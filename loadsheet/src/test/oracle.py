import json, sys

def ev_va(o, amps):
    ev = o['ev']; v = o['volts']
    if not amps: return 0
    a, ems = amps, False
    if ev['mode'] == 'setting' and ev['limitA'] < amps: a = ev['limitA']
    if ev['mode'] == 'ems' and ev['limitA'] < amps: a, ems = ev['limitA'], True
    va = a * v
    if o['nec'] != '2017' and not ems: va = max(va, 7200)   # 220.57
    return va

def total(o):
    rule = o['rules']['ev']; f = 1.25 if rule == '125' else 1.0
    ev = ev_va(o, o['ev']['amps'])
    if o['method'] == '87':
        p = o['p87']
        t = 1.25 * p['kw'] * 1000                          # 220.87(2)
        if p['source'] == '30day': t += p.get('hvacAdd', 0)  # 220.87 Exc.: larger of heating/cooling
        t += ev * f + max(o['newHeat'], o['newCool']) + sum(x['va'] for x in o['newOther'])
        return t
    adding_hvac = o['newHeat'] > 0 or o['newCool'] > 0     # 220.83(A) vs (B)
    other = 3 * o['sqft'] + 1500 * (o['sac'] + o['laundry'])
    other += sum(a['va'] for a in o['appliances']) + sum(x['va'] for x in o['newOther'])
    at100 = 0
    if adding_hvac:
        at100 += max(o['existHeat'] + o['newHeat'], o['existCool'] + o['newCool'])
    elif o['rules']['hvac100']:
        at100 += max(o['existHeat'], o['existCool'])
    else:
        other += max(o['existHeat'], o['existCool'])
    if rule == 'pool': other += ev
    else: at100 += ev * f
    return min(other, 8000) + 0.4 * max(other - 8000, 0) + at100

cases = json.load(open(sys.argv[1]))
bad = [c for c in cases if abs(total(c['o']) - c['total']) > 1e-6]
print(f"{len(cases)} cases, {len(bad)} disagreements")
for c in bad[:5]: print(c['o'], c['total'], total(c['o']))
sys.exit(1 if bad else 0)
