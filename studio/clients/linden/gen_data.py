# Sample exports for Linden Family Dental, as messy as the real thing: old practice software CSVs,
# Carmen's preauth spreadsheet and the lab log binder typed up. Deterministic.
import csv, os, random
from datetime import date, timedelta
R = random.Random(14)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files')
os.makedirs(OUT, exist_ok=True)
TODAY = date(2026, 12, 14)

first = ["Ana", "Marisol", "Derek", "Keisha", "Tom", "Priscilla", "Omar", "Jenna", "Ravi", "Lucia", "Grant", "Hailey", "Victor", "Nadia", "Curtis", "Elaine", "Mateo", "Brooke",
         "Samuel", "Yvonne", "Kenji", "Rosa", "Andre", "Tiffany", "Wesley", "Gloria", "Hector", "Paige", "Darnell", "Irene", "Felipe", "Courtney", "Malik", "Joan", "Trevor",
         "Linh", "Ruth", "Bianca", "Leon", "Stacy", "Desmond", "Carla", "Neil", "Sofia", "Gordon", "Imani", "Pablo", "Wendy", "Rashad", "Tara", "Jorge", "Megan", "Alvin", "Denise", "Quinn", "Esther"]
last = ["Torres", "Whitfield", "Okafor", "Brennan", "Castillo", "Huang", "Delgado", "Pruitt", "Iyer", "Marchetti", "Sloane", "Abernathy", "Quintero", "Farouk", "Lindqvist", "Mbeki",
        "Navarro", "Holloway", "Petrakis", "Galloway", "Tanaka", "Esposito", "Fairbanks", "Oyelaran", "Kowalski", "Reyes", "Montague", "Duarte", "Vasquez", "Ellery", "Santangelo",
        "Hargrove", "Nakamura", "Bustamante", "Calloway", "Pham", "Strickland", "Moreau", "Gutierrez", "Ashby", "Rivas", "Kingsley", "Obi", "Varga", "Lockhart", "Mensah", "Ferreira",
        "Whitaker", "Coleman", "Sorensen", "Ibarra", "Tolliver", "Yoon", "Batista", "Crowe", "Adair"]
R.shuffle(last)
patients = [f"{f} {l}" for f, l in zip(first, last)]
plans = ["Sunbelt Dental PPO", "SUNBELT DENTAL", "Sunbelt PPO", "Keystone", "Keystone Dental Basic", "atlas premier", "Atlas Dental Premier", "Harborline HMO", "Self Pay", "self-pay", ""]
alerts = ["", "", "", "", "", "", "", "PCN allergy", "Eliquis (blood thinner)", "Latex allergy", "Diabetic type 2", "Pregnant, 2nd trimester", "Hip replacement 2023", "Codeine allergy"]

def fmt_dob(d, i):
    return [d.strftime('%m/%d/%Y'), d.strftime('%-m/%-d/%y'), d.isoformat(), d.strftime('%b %-d %Y')][i % 4]
def fmt_phone(i):
    n = f"407555{1000 + i * 37 % 9000:04d}"
    return [f"({n[:3]}) {n[3:6]}-{n[6:]}", f"{n[:3]}-{n[3:6]}-{n[6:]}", n, f"{n[:3]}.{n[3:6]}.{n[6:]}"][i % 4]

P = {}
rows = []
for i, name in enumerate(patients):
    f, l = name.split(' ')
    plan = plans[i % len(plans)]
    perio = i % 7 == 3
    premed = name in ("Elaine Lindqvist",) or i % 17 == 5
    last_h = TODAY - timedelta(days=R.randint(60, 300))
    if i % 4 == 0: last_h = TODAY - timedelta(days=R.randint(165, 420))
    P[name] = dict(i=i, plan=plan, perio=perio, premed=premed)
    disp = [f"{l.upper()}, {f}", f"{l}, {f}", f"{f} {l}", f"{l.upper()}, {f.upper()}"][i % 4]
    used = '' if plan.lower().startswith('self') or plan == '' else R.choice(['0', '$0.00', '220', '$480.00', '1,100.00', '$1,385', '760', '95'])
    bal = R.choice(['0', '0.00', '0', '$45.00', '120', '0', '-', '$312.50', '0'])
    rows.append({"Patient Name": disp, "Birthdate": fmt_dob(date(1950 + i % 55, 1 + i % 12, 1 + i * 3 % 28), i), "Home/Cell": fmt_phone(i),
                 "E-Mail": f"{f.lower()}.{l.lower()}@example.com" if i % 5 else "", "Primary Ins": plan, "Subscriber ID": f"{'SBX' if 'un' in plan.lower() else 'KY' if 'key' in plan.lower() else 'AT' if 'atl' in plan.lower() else 'HB'}{100000 + i * 7919 % 899999}" if plan and not plan.lower().startswith('self') else '',
                 "Ins Used YTD": used, "Pat Bal": bal, "Last Prophy": last_h.strftime('%m/%d/%Y') if i % 3 else last_h.isoformat(),
                 "Perio?": ('Y' if i % 2 else 'yes') if perio else ('N' if i % 3 else ''), "Premed": 'Y' if premed else '', "Med Alert": alerts[i % len(alerts)]})
# duplicates the old software never merged
rows.insert(12, dict(rows[4], **{"Patient Name": rows[4]["Patient Name"].title(), "Home/Cell": ""}))
rows.append(dict(rows[20], **{"E-Mail": ""}))
rows.append({"Patient Name": "", "Birthdate": "", "Home/Cell": "", "E-Mail": "", "Primary Ins": "", "Subscriber ID": "", "Ins Used YTD": "", "Pat Bal": "", "Last Prophy": "", "Perio?": "", "Premed": "", "Med Alert": "", })
rows[-1]["Patient Name"] = "TEST, PATIENT DO NOT USE"
with open(os.path.join(OUT, 'patients.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)

# ---------------- appointment book ----------------
hyg_people = [n for n in patients if P[n]['i'] % 4 or P[n]['i'] in (0, 8)]
booked_pool = list(hyg_people)
R.shuffle(hyg_people)
appts = []
def add(p, d, t, ln, op, prov, reason, status):
    appts.append({"Patient": p, "Appt Date": d.strftime('%m/%d/%Y'), "Time": t, "Len": ln, "Op": op, "Prov": prov, "Reason": reason, "Status": status})
def tm(m):
    h, mi = divmod(m, 60); return f"{(h - 1) % 12 + 1}:{mi:02d} {'AM' if h < 12 else 'PM'}"
used = set()
def pick(pool):
    for p in pool:
        if p not in used: used.add(p); return p
week = [TODAY + timedelta(days=k) for k in range(5)] + [TODAY + timedelta(days=k) for k in range(7, 12)]
NOW = 10 * 60 + 40
for d in week:
    today = d == TODAY
    def st(start):
        if not today: return 'Conf' if (d - TODAY).days <= 2 and R.random() < 0.6 else 'Unconf'
        if start + 60 <= NOW: return 'Complete'
        if start <= NOW: return 'Seated'
        if start <= NOW + 20: return 'Here'
        return 'Conf' if R.random() < .7 else 'Unconf'
    # hygiene: Op 3 Tasha, Op 4 Luis, 8-12, 13-17 hourly
    for op, prov in (("Op3", "Greene"), ("Op4", "Ortega")):
        for start in [480, 540, 600, 660, 780, 840, 900, 960]:
            if not today and R.random() < 0.22: continue
            p = pick(hyg_people)
            if p is None: continue
            kind = "Perio maint" if P[p]['perio'] else R.choice(["Prophy", "Adult Prophy", "cleaning/exam", "Recall"])
            add(p, d, tm(start), 60, op, prov, kind, st(start))
    busy = {"Raman": set(), "Bell": set()}
    for start, kind, ln, prov in ((540, "NP", 90, "Raman"), (840, "Emerg", 30, "Bell")):
        if not today and R.random() < 0.4: continue
        add(R.choice(booked_pool), d, tm(start), ln, "Op5", prov, kind, st(start))
        busy[prov].update(range(start, start + ln))
    # restorative
    for op, prov in (("Op1", "Raman"), ("Op2", "Bell")):
        m = 480
        while m < 1020:
            if m == 720: m = 780; continue
            if R.random() < (0.15 if today else 0.3): m += 30; continue
            kind, ln = R.choice([("Fill", 60), ("MOD composite", 60), ("Cr prep", 90), ("Seat", 30), ("Fill", 60)])
            if m + ln > 1020 or (m < 720 < m + ln) or busy[prov] & set(range(m, m + ln)): m += 30; continue
            p = R.choice(booked_pool)
            add(p, d, tm(m), ln, op, prov, kind, st(m)); m += ln
# the October-style double booking the old software allowed: emergency squeezed into Op 2 over a seat
add("Derek " + last[2], TODAY + timedelta(days=2), "10:15 AM", 30, "Op2", "Bell", "toothache", "Unconf")
# history: no-shows and earlier cleanings
for p in (patients[6], patients[31]):
    add(p, date(2026, 3, 18), "8:00 AM", 60, "Op3", "Greene", "Prophy", "Broken")
    add(p, date(2026, 9, 22), "3:00 PM", 60, "Op4", "Ortega", "Prophy", "Broken")
add(patients[10], date(2026, 2, 3), "9:00 AM", 60, "Op3", "Greene", "Prophy", "Complete")
add(patients[10], date(2026, 8, 4), "9:00 AM", 60, "Op3", "Greene", "Prophy", "Complete")
add(patients[10], TODAY + timedelta(days=3), "7:00 AM", 60, "Op5", "Ortega", "Prophy", "Unconf")
with open(os.path.join(OUT, 'appointments.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(appts[0].keys())); w.writeheader(); w.writerows(appts)

# ---------------- treatment plans ----------------
CODES = {"crown": [("D2950", 285), ("D2740", 1250)], "rct_crown": [("D3330", 1100), ("D2950", 285), ("D2740", 1250)], "implant": [("D6010", 2100), ("D6065", 1450)],
         "fillings": [("D2392", 235), ("D2393", 285), ("D2391", 185)], "srp": [("D4341", 260)] * 4, "bridge": [("D2740", 1250), ("D6240", 1150), ("D2740", 1250)], "guard": [("D9944", 450)]}
mix = ["crown", "implant", "rct_crown", "crown", "fillings", "bridge", "srp", "crown", "implant", "fillings", "rct_crown", "crown", "guard", "implant", "bridge", "srp",
       "crown", "rct_crown", "implant", "crown", "bridge", "crown", "rct_crown", "implant", "fillings", "crown", "implant", "crown", "fillings", "guard", "crown", "rct_crown"]
stages = ["Accepted"] * 24 + ["Proposed"] * 2 + ["Presented"] * 4 + ["Sched"] * 2
tp, tl = [], []
pool = [p for p in patients if p not in ("Elaine Lindqvist",)]
R.shuffle(pool)
for k, (m, stg) in enumerate(zip(mix, stages)):
    no = f"TP-{2207 + k * 3}"
    p = pool[k]
    pres = '' if stg == "Proposed" else (TODAY - timedelta(days=R.randint(9, 260))).strftime('%m/%d/%y')
    tp.append({"Plan #": no, "Patient": p, "Dr": "Raman" if k % 3 else "Bell", "Stage": stg, "Presented": pres})
    tooth = str(R.choice([3, 14, 15, 18, 19, 30, 31, 2, 12, 13]))
    for code, fee in CODES[m]:
        tl.append({"Plan #": no, "Code": code, "Th": tooth if m != "srp" else ['UR', 'UL', 'LL', 'LR'][len([x for x in tl if x['Plan #'] == no])], "Fee": f"${fee:,.2f}" if k % 2 else str(fee)})
with open(os.path.join(OUT, 'treatment_plans.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(tp[0].keys())); w.writeheader(); w.writerows(tp)
with open(os.path.join(OUT, 'treatment_lines.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(tl[0].keys())); w.writeheader(); w.writerows(tl)

# ---------------- Carmen's preauth tracker ----------------
ins = lambda p: P[p]['plan'] and not P[p]['plan'].lower().startswith('self')
pa = []
for t in tp:
    if t["Stage"] != "Accepted" or not ins(t["Patient"]): continue
    lines = [x for x in tl if x['Plan #'] == t['Plan #']]
    if not any(x['Code'] in ('D2740', 'D6010', 'D6065', 'D6240', 'D3330', 'D2950') for x in lines): continue
    n = len(pa)
    if n % 3 == 0: pa.append({"Plan": t["Plan #"], "Pt": t["Patient"], "Sent": (TODAY - timedelta(days=[21, 17, 6, 9][n % 4])).strftime('%m/%d'), "Status": ["pending", "waiting", "pending", "Pending"][n % 4], "Approved $": "", "Answer": "", "Ref #": "", "Notes": ["called 12/2 - in review", "", "portal says received", ""][n % 4]})
    elif n % 3 == 1: pa.append({"Plan": t["Plan #"], "Pt": t["Patient"], "Sent": (TODAY - timedelta(days=40)).strftime('%m/%d'), "Status": "approved", "Approved $": "$" + str(R.choice([400, 625, 712.5, 380])), "Answer": (TODAY - timedelta(days=12)).strftime('%m/%d/%Y'), "Ref #": f"PD{R.randint(10000, 99999)}", "Notes": ""})
    else: pa.append({"Plan": t["Plan #"], "Pt": t["Patient"], "Sent": "", "Status": "not sent", "Approved $": "", "Answer": "", "Ref #": "", "Notes": "need narrative from Dr"})
with open(os.path.join(OUT, 'preauth_tracker.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(pa[0].keys())); w.writeheader(); w.writerows(pa)

# ---------------- lab log binder ----------------
seats = [a for a in appts if a["Reason"] == "Seat" and a["Status"] != "Broken"]
labs = []
for k, a in enumerate(seats[:9]):
    d = date(int(a["Appt Date"][6:]), int(a["Appt Date"][:2]), int(a["Appt Date"][3:5]))
    lab = "Bayshore" if k % 3 else "Precision Ceramics"
    turn = 10 if lab == "Bayshore" else 14
    if k == 1: sent, back = d - timedelta(days=turn + 1), ""          # due the day before the seat: cutting it close
    elif k == 2: sent, back = d - timedelta(days=turn + 4), ""        # late
    else: sent, back = d - timedelta(days=turn + R.randint(3, 8)), "yes" if d - timedelta(days=turn + 3) <= TODAY else ""
    if sent + timedelta(days=turn) <= TODAY and k not in (2,): back = "yes"
    if sent > TODAY: sent, back = None, "not sent"
    labs.append({"Pt": a["Patient"], "Item": R.choice(["Crown", "PFM crown", "zirconia", "e.max"]), "Tooth": str(R.choice([3, 14, 19, 30])), "Shade": R.choice(["A2", "A3", "B1", "A3.5"]),
                 "Lab": lab, "Sent": sent.strftime('%m/%d') if sent else "", "Back?": back})
labs.append({"Pt": patients[22], "Item": "NG", "Tooth": "", "Shade": "", "Lab": "Bayshore", "Sent": (TODAY - timedelta(days=4)).strftime('%m/%d'), "Back?": ""})
with open(os.path.join(OUT, 'lab_log.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(labs[0].keys())); w.writeheader(); w.writerows(labs)
print(len(rows), 'patients rows,', len(appts), 'appts,', len(tp), 'plans,', len(tl), 'lines,', len(pa), 'preauths,', len(labs), 'lab cases')
