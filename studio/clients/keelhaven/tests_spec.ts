// Scenario tests, one or more per intake rule. Used by gen_system.ts.
import type { Json, Obj } from '../../tools/json.ts';

function base({ loa = 64, engines = 2, plan = false, captain = 'Capt. Rick Hale', where = 'mobile', crew = 'A', system = 'engine', job = 'Service' } = {}): Json[] {
    return [
        {"as": "luis"},
        {"create": "customer", "values": {"name": "Test Owner"}, "save": "c"},
        {"create": "vessel", "values": {"name": "Test Boat", "loa": loa, "engine_count": engines, "owner": "@c", "captain": captain, "plan_member": plan, "engine_hours": 1000}, "save": "v"},
        {"create": "work_order", "values": {"vessel": "@v", "job": job, "where": where, "crew": crew, "system": system}, "save": "w"},
    ];
}

function part({ sku = 'TEST-1', cost = 100, on_hand = 5, reorder = 1, special = false, save = 'p' } = {}): Obj {
    return {"create": "part", "values": {"sku": sku, "name": "Test part " + sku, "cost": cost, "on_hand": on_hand, "reorder_at": reorder, "special_order": special}, "save": save};
}

function line({ save, ...v }: Obj = {}): Obj {
    const st: Obj = {"create": "wo_line", "values": {"work_order": "@w", ...v}};
    if (save) st["save"] = save;
    return st;
}

const approve = [{"do": "send", "on": "w"}, {"as": "rick"}, {"do": "approve", "on": "w"}, {"as": "luis"}]

export const tests: Json[] = [
  {"name": "R1 R3 R7: 100-hour service at the slip, labor, parts at cost+35%, tax on parts only, $95 trip", "steps": base().concat([
     part({ cost:100 }),
     line({ kind:"service", service:"SVC-6" }), line({ kind:"labor", hours:2 }), line({ kind:"part", part:"@p", qty:1 }),
     ...approve,
     {"expect": "w", "is": {"service_total": 1300, "labor_total": 290, "parts_total": 135, "tax": 9.45, "trip_charge": 95, "total": 1829.45, "approved_amount": 1829.45}},
     {"check": "approved_by == 'Capt. Rick Hale'", "on": "w"}])},
  {"name": "R3: per-foot menu prices from the boat length (32 ft bottom paint $1,216)", "steps": base({ loa:32, where:"yard", crew:"B", system:"hull" }).concat([
     line({ kind:"service", service:"SVC-2", save:"l" }), {"expect": "l", "is": {"amount": 1216}},
     line({ kind:"service", service:"SVC-1", save:"h" }), {"expect": "h", "is": {"amount": 768}},
     {"expect": "w", "is": {"trip_charge": 0, "estimate_total": 1984}}])},
  {"name": "R2: crews never see cost or price; captains never see cost", "steps": base().concat([
     part(), line({ kind:"part", part:"@p" }),
     {"as": "tito"}, {"hidden": "amount", "on": "wo_line"}, {"hidden": "total", "on": "work_order"}, {"hidden": "cost", "on": "part"}, {"hidden": "price", "on": "part"},
     {"as": "rick"}, {"hidden": "cost", "on": "wo_line"}, {"hidden": "margin", "on": "work_order"}, {"hidden": "notes", "on": "work_order"}, {"sees": "part", "count": 0}])},
  {"name": "R4: no work starts without the customer's approval", "steps": base().concat([
     line({ kind:"labor", hours:2 }),
     {"can": "start", "on": "w", "expect": false},
     ...approve, {"as": "tito"}, {"can": "start", "on": "w"}, {"do": "start", "on": "w"}, {"check": "status == 'in_progress'", "on": "w"}])},
  {"name": "R4: plan members are pre-approved up to $750, not above", "steps": base({ loa:52, plan:true, crew:"B", system:"detail" }).concat([
     line({ kind:"service", service:"SVC-4" }), {"expect": "w", "is": {"estimate_total": 303}},
     {"as": "andre"}, {"can": "start", "on": "w"}, {"do": "start", "on": "w"},
     {"expect": "w", "is": {"approved_by": "Plan pre-authorization", "total": 303}},
     {"as": "luis"}, {"create": "work_order", "values": {"vessel": "@v", "job": "Big job", "crew": "A", "system": "engine"}, "save": "w2"},
     {"create": "wo_line", "values": {"work_order": "@w2", "kind": "service", "service": "SVC-6"}},
     {"can": "start", "on": "w2", "expect": false}])},
  {"name": "R5: discovered work waits for the captain's OK, then the crew goes ahead", "steps": base().concat([
     line({ kind:"service", service:"SVC-6" }), ...approve, {"as": "tito"}, {"do": "start", "on": "w"},
     { ...part({ sku:"KIT", cost:300, save:"kit" }), "as": "luis" },
     {"as": "tito"}, line({ kind:"labor", hours:7, description:"Replace stbd shaft seal" }), line({ kind:"part", part:"@kit", description:"Seal kit" }),
     {"expect": "w", "is": {"pending_total": 1448.35, "total": 1395}},
     {"can": "complete", "on": "w", "expect": false},
     {"inbox": "rick", "contains": "found more work"},
     {"as": "rick"}, {"do": "approve_added", "on": "w"},
     {"expect": "w", "is": {"pending_total": 0, "total": 2843.35}},
     {"inbox": "tito", "contains": "added work approved"},
     {"as": "tito"}, {"can": "complete", "on": "w"}])},
  {"name": "R5: declined added work never reaches the bill", "steps": base().concat([
     line({ kind:"labor", hours:1 }), ...approve, {"as": "tito"}, {"do": "start", "on": "w"},
     line({ kind:"labor", hours:7, description:"Seal" }), {"as": "rick"}, {"do": "decline_added", "on": "w"},
     {"expect": "w", "is": {"total": 240, "pending_total": 0}}, {"as": "tito"}, {"can": "complete", "on": "w"}])},
  {"name": "R6: special-order parts over $1,000 need 50% down before ordering", "steps": base().concat([
     part({ sku:"BIG", cost:1000, special:true, save:"big" }), line({ kind:"part", part:"@big" }), ...approve,
     {"do": "start", "on": "w"},
     {"expect": "w", "is": {"parts_deposit_due": 722.25}},
     {"can": "wait_parts", "on": "w", "expect": false},
     {"do": "record_deposit", "on": "w", "input": {"amount": 722.25}},
     {"can": "wait_parts", "on": "w"}])},
  {"name": "R8: no launch while the boat owes money, unless the owner overrides", "steps": base({ loa:32, where:"yard", crew:"B", system:"hull" }).concat([
     line({ kind:"service", service:"SVC-2" }), ...approve, {"do": "start", "on": "w"}, {"do": "complete", "on": "w"}, {"do": "invoice", "on": "w"},
     {"can": "release", "on": "w", "expect": false},
     {"as": "luis"}, {"can": "override_hold", "on": "w", "expect": false},
     {"as": "marisol"}, {"do": "override_hold", "on": "w", "input": {"reason": "Long-time customer, check Monday"}},
     {"can": "release", "on": "w"}])},
  {"name": "R8: paid in full, boat can launch", "steps": base({ loa:32, where:"yard", crew:"B", system:"hull" }).concat([
     line({ kind:"service", service:"SVC-2" }), ...approve, {"do": "start", "on": "w"}, {"do": "complete", "on": "w"}, {"do": "invoice", "on": "w"},
     {"as": "gwen"}, {"do": "record_payment", "on": "w", "input": {"amount": 1216}}, {"do": "release", "on": "w"}, {"check": "status == 'released'", "on": "w"}])},
  {"name": "R9: plan visit opens 14 days before it is due, priced from the menu", "steps": [
     {"as": "luis"}, {"create": "vessel", "values": {"name": "Plan Boat", "loa": 56, "plan_member": true}, "save": "v"},
     {"create": "service_plan", "values": {"vessel": "@v", "service": "SVC-4", "last_done": "2026-11-20"}, "save": "sp"},
     {"check": "due_now", "on": "sp"},
     {"daily": true}, {"find": "work_order", "where": "plan_visit", "save": "w"},
     {"expect": "w", "is": {"estimate_total": 319, "crew": "B", "scheduled_for": "2026-12-20"}},
     {"inbox": "luis", "contains": "Plan visit opened"},
     {"daily": true}, {"sees": "work_order", "count": 1}]},
  {"name": "R9: 100-hour service comes due by engine hours before 12 months", "steps": [
     {"as": "luis"}, {"create": "vessel", "values": {"name": "Charter Boat", "loa": 54, "engine_count": 2, "plan_member": true, "engine_hours": 1104}, "save": "v"},
     {"create": "service_plan", "values": {"vessel": "@v", "service": "SVC-6", "last_done": "2026-08-01", "last_hours": 1000}, "save": "sp"},
     {"expect": "sp", "is": {"hours_left": -4, "due_now": true}},
     {"daily": true}, {"find": "work_order", "where": "plan_visit", "save": "w"}, {"expect": "w", "is": {"estimate_total": 1395}},
     {"as": "tito"}, {"do": "start", "on": "w", "expect_error": "customer's OK"},
     {"as": "luis"}, {"do": "send", "on": "w"}, {"do": "approve", "on": "w"}, {"do": "start", "on": "w"}, {"do": "complete", "on": "w"},
     {"expect": "sp", "is": {"last_done": "2026-12-14", "last_hours": 1104, "due_now": false}}]},
  {"name": "R10: yard storage after 7 free days at $2.10/ft/day", "steps": ([{"today": "2026-12-01"}] as Json[]).concat(base({ loa:32, where:"yard", crew:"B", system:"hull" })).concat([
     line({ kind:"service", service:"SVC-2" }), ...approve, {"do": "start", "on": "w"}, {"do": "complete", "on": "w"},
     {"expect": "w", "is": {"storage_days": 0}},
     {"today": "2026-12-14"}, {"expect": "w", "is": {"storage_days": 6, "storage_charge": 403.2, "total": 1619.2}}])},
  {"name": "R11: approved parts come out of stock and flag a reorder", "steps": base().concat([
     part({ on_hand:5, reorder:4 }), line({ kind:"part", part:"@p", qty:2 }),
     {"expect": "p", "is": {"on_hand": 5}},
     ...approve, {"expect": "p", "is": {"on_hand": 3, "below_reorder": true}}])},
  {"name": "R12: comeback within 30 days, same system, is no-charge labor and the owner is told", "steps": ([{"today": "2026-12-01"}] as Json[]).concat(base()).concat([
     line({ kind:"labor", hours:2 }), ...approve, {"do": "start", "on": "w"}, {"do": "complete", "on": "w"},
     {"today": "2026-12-14"},
     {"create": "work_order", "values": {"vessel": "@v", "job": "Same leak again", "crew": "A", "system": "engine"}, "save": "w2"},
     {"create": "wo_line", "values": {"work_order": "@w2", "kind": "labor", "hours": 3}, "save": "l2"},
     {"expect": "w2", "is": {"is_comeback": true}}, {"expect": "l2", "is": {"amount": 0}},
     {"inbox": "marisol", "contains": "Comeback"},
     {"create": "work_order", "values": {"vessel": "@v", "job": "Bottom", "crew": "B", "system": "hull"}, "save": "w3"},
     {"expect": "w3", "is": {"is_comeback": false}}])},
  {"name": "R14: one trip charge per visit, another for a return trip", "steps": base().concat([
     line({ kind:"labor", hours:1 }), {"expect": "w", "is": {"trip_charge": 95}},
     {"update": "w", "values": {"visits": 2}}, {"expect": "w", "is": {"trip_charge": 190}}])},
  {"name": "Captains only see their own boats", "steps": base().concat([
     {"create": "vessel", "values": {"name": "Other Boat", "loa": 40, "captain": "Capt. Someone Else"}, "save": "v2"},
     {"create": "work_order", "values": {"vessel": "@v2", "job": "Other job"}, "save": "w2"},
     {"as": "rick"}, {"sees": "w"}, {"sees": "w2", "expect": false}, {"sees": "vessel", "count": 1}])},
  {"name": "Crews only see their own crew's open jobs", "steps": base({ crew:"A" }).concat([
     {"create": "work_order", "values": {"vessel": "@v", "job": "Wash", "crew": "B", "system": "detail"}, "save": "w2"},
     {"as": "tito"}, {"sees": "w"}, {"sees": "w2", "expect": false}, {"as": "andre"}, {"sees": "w2"}, {"sees": "w", "expect": false}])},
  {"name": "Estimate document shows sell prices and the approval rule", "steps": base().concat([
     line({ kind:"service", service:"SVC-6" }), {"do": "send", "on": "w"},
     {"as": "rick"}, {"doc": "estimate", "on": "w", "contains": ["$1,395.00", "separate item to OK"]}])},
]
