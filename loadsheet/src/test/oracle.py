import json, sys

def ev_va(o, amps):
    ev = o['ev']; v = o['volts']
    if not amps: return 0
    a, ems = amps, False
    if ev['mode'] == 'setting' and ev['limitA'] < amps: a = ev['limitA']
    if ev['mode'] == 'ems' and ev['limitA'] < amps: a, ems = ev['limitA'], True
    va = a * v
    if o['nec'] in ('2020', '2023') and not ems: va = max(va, 7200)   # 220.57; 2026 120.57 uses nameplate
    return va

def t2026(o, ev):
    # Table 120.83: first 8 kVA of existing+new at 100%, existing remainder 40%, new EVSE / resistance heat 80%, other new 50%
    E = 2 * o['sqft'] + 1500 * (o['sac'] + o['laundry']) + sum(a['va'] for a in o['appliances']) + max(o['existHeat'], o['existCool'])
    heat = (0.5 * o.get('newHP', 0), 0.8 * o.get('newRes', 0))
    new = [(ev, 0.8)]
    if sum(heat) >= 0.5 * o['newCool']: new += [(o.get('newHP', 0), 0.5), (o.get('newRes', 0), 0.8)]
    else: new += [(o['newCool'], 0.5)]
    new += [(x['va'], 0.5) for x in o['newOther']]
    room = max(8000 - E, 0)
    t = min(E, 8000) + 0.4 * max(E - 8000, 0)
    for va, f in sorted(new, key=lambda p: p[1]):
        a = min(room, va); room -= a
        t += a + (va - a) * f
    return t

def total(o):
    o = dict(o); o.setdefault('newHeat', o.get('newHP', 0) + o.get('newRes', 0))
    if o['nec'] == '2026': return t2026(o, ev_va(o, o['ev']['amps']))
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
