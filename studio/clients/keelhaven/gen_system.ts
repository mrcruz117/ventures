// Source for system.json. Run: node clients/keelhaven/gen_system.ts
import fs from 'node:fs';
import path from 'node:path';
import { tests } from './tests_spec.ts';
import type { Json, Obj } from '../../tools/json.ts';

const OPEN = "['estimate', 'sent', 'approved', 'in_progress', 'waiting_parts']"
const LIVE = "['estimate', 'sent', 'approved', 'in_progress', 'waiting_parts', 'done', 'invoiced']"

const f = (id: string, k: Obj = {}): Obj => ({ id, ...k });

const SYSTEMS = [
    {"id": "engine", "label": "Engines"},
    {"id": "generator", "label": "Generator"},
    {"id": "running_gear", "label": "Shafts & running gear"},
    {"id": "hull", "label": "Hull & bottom"},
    {"id": "detail", "label": "Wash & detail"},
    {"id": "electrical", "label": "Electrical & pumps"},
    {"id": "other", "label": "Other"},
]
const CREWS = [
    {"id": "A", "label": "Crew A · Mechanical", "aliases": ["crew a", "tito"]},
    {"id": "B", "label": "Crew B · Hull & detail", "aliases": ["crew b", "andre"]},
]
const WHERE = [
    {"id": "yard", "label": "In the yard", "aliases": ["yard", "shop"]},
    {"id": "mobile", "label": "At the slip", "aliases": ["slip", "mobile", "marina", "mbm", "kbyc", "dinner key", "key biscayne"]},
]

const spec: Obj & { entities: Obj[]; seed: Record<string, Obj[]>; imports: Obj[]; setup: Json[]; documents: Json[]; dashboards: Json[]; tests: Json[] } = {
  "app": {
    "name": "Keelhaven", "client": "Keelhaven Marine", "tagline": "Work orders, approvals, crews and the yard",
    "brand": "#12355b", "brand_dark": "#0c2643", "accent": "#e8a33d",
    "tabs": ["work_order", "vessel", "service_plan", "part", "customer", "service_item"],
    "admin_roles": ["owner", "service", "parts"],
    "nightly_label": "Opens plan visits coming due, nudges unanswered estimates",
    "description": "A working sample business system built by Studio for a made-up Miami River boat yard: work orders with captain approvals on the phone, discovered work that waits for an OK, crew job lists without prices, parts stock, recurring service plans and launch holds. Imported from the yard's own messy spreadsheets.",
  },
  "settings": {
    "labor_rate": 145, "trip_charge": 95, "parts_markup": 0.35, "tax_rate": 0.07,
    "preauth_limit": 750, "special_order_over": 1000, "special_order_deposit_rate": 0.5,
    "free_storage_days": 7, "storage_rate": 2.10, "plan_lead_days": 14, "comeback_days": 30,
    "estimate_nudge_days": 7, "test_today": "2026-12-14",
  },
  "roles": [
    {"id": "owner", "label": "Owner", "default": "all"},
    {"id": "service", "label": "Service manager"},
    {"id": "parts", "label": "Parts & office"},
    {"id": "tech", "label": "Crew lead", "hide_types": ["money"]},
    {"id": "captain", "label": "Captain"},
  ],
  "users": [
    {"id": "marisol", "name": "Marisol Ocampo", "role": "owner", "subtitle": "Keelhaven Marine · Miami River"},
    {"id": "luis", "name": "Luis Ferro", "role": "service", "subtitle": "Service manager"},
    {"id": "gwen", "name": "Gwen Albury", "role": "parts", "subtitle": "Parts & office"},
    {"id": "tito", "name": "Tito Reyes", "role": "tech", "crew": "A", "subtitle": "Crew A · Mechanical"},
    {"id": "andre", "name": "Andre Baptiste", "role": "tech", "crew": "B", "subtitle": "Crew B · Hull & detail"},
    {"id": "rick", "name": "Rick Hale", "role": "captain", "match": "Rick Hale", "subtitle": "Captain · Second Wind"},
  ],
  "entities": [],
  "documents": [], "dashboards": [], "imports": [], "seed": {}, "setup": [], "tests": [],
}
const E = spec.entities;

// ---------------- customers ----------------
E.push({
  "id": "customer", "label": "Customer", "prefix": "CUS", "title": "name", "icon": "user", "group": "Customers", "match": ["name"],
  "fields": [f("name", { required:true }), f("phone", { type:"phone" }), f("email", { type:"email" }), f("notes", { type:"longtext" })],
  "collections": [{"id": "boats", "entity": "vessel", "via": "owner", "label": "Boats", "columns": ["model", "marina"]}],
  "list": {"columns": ["name", "phone"]},
  "access": {"service": "all", "parts": "all", "tech": "none", "captain": "none"},
})

// ---------------- vessels ----------------
E.push({
  "id": "vessel", "label": "Boat", "plural": "Boats", "prefix": "V", "title": "name", "icon": "boat", "group": "Customers",
  "subtitle": "concat(model, ' · ', loa, ' ft', if(plan_member, ' · Plan', ''))",
  "match": ["name"],
  "fields": [
    f("name", { required:true, section:"Boat" }), f("model", { label:"Make / model", section:"Boat" }),
    f("loa", { label:"Length (LOA, ft)", type:"number", required:true, section:"Boat" }), f("year", { type:"integer", section:"Boat" }),
    f("engines", { section:"Engines" }), f("engine_count", { label:"Engine count", type:"integer", default:"1", section:"Engines" }),
    f("engine_hours", { label:"Engine hours", type:"number", section:"Engines", help:"Update at every visit. Drives the 100-hour service." }),
    f("owner", { type:"ref", ref:"customer", section:"People" }), f("captain", { section:"People" }),
    f("marina", { label:"Marina / slip", section:"Where" }),
    f("plan_member", { label:"Service plan", type:"bool", section:"Where" }),
    f("notes", { type:"longtext", section:"Boat", hidden_from:["captain"] }),
    f("owed", { label:"Owed on this boat", type:"money", formula:"sum(jobs, balance)", section:"Where", visible_to:["owner", "service", "parts"] }),
  ],
  "collections": [
    {"id": "jobs", "entity": "work_order", "via": "vessel", "label": "Work orders", "columns": ["opened", "total"]},
    {"id": "plans", "entity": "service_plan", "via": "vessel", "label": "Service plan", "columns": ["next_due", "hours_left"]},
  ],
  "list": {"columns": ["name", "model", "marina"], "sort": "name", "filters": [
    {"id": "plan", "label": "Plan members", "where": "plan_member"},
    {"id": "yard", "label": "In the yard", "where": "lower(marina) == 'yard'"},
  ]},
  "access": {
    "service": "all", "parts": "all", "tech": {"read": true, "update": true, "create": false, "delete": false, "hide": ["owner"]},
    "captain": {"read": "contains(captain, user.match)", "update": false, "create": false, "delete": false, "hide": ["owner"]},
  },
})

// ---------------- service menu ----------------
E.push({
  "id": "service_item", "label": "Service", "plural": "Service menu", "prefix": "SVC", "title": "name", "icon": "doc", "group": "Setup",
  "subtitle": "concat(money(rate), if(basis == 'per_ft', ' per foot', if(basis == 'per_engine', ' per engine', '')))",
  "match": ["name", "alias"],
  "fields": [
    f("name", { required:true }), f("alias", { help:"Other names people use for it" }),
    f("basis", { type:"enum", options:[{"id": "per_ft", "label": "Per foot (LOA)"}, {"id": "per_engine", "label": "Per engine"}, {"id": "flat", "label": "Flat"}], required:true }),
    f("rate", { type:"money", required:true }),
    f("system", { type:"enum", options:SYSTEMS }), f("crew", { type:"enum", options:CREWS }), f("where", { type:"enum", options:WHERE }),
    f("interval_months", { label:"Plan: every (months)", type:"integer" }), f("interval_hours", { label:"Plan: every (engine hours)", type:"integer" }),
  ],
  "list": {"columns": ["name", "rate"]},
  "access": {"service": "read", "parts": "read", "tech": "read", "captain": "read"},
  "nav_roles": ["owner", "service"],
})

// ---------------- parts ----------------
E.push({
  "id": "part", "label": "Part", "prefix": "P", "title": "name", "icon": "box", "group": "Parts",
  "subtitle": "concat(sku, ' · bin ', coalesce(bin, '?'), ' · ', coalesce(on_hand, '?'), ' on hand')",
  "match": ["sku", "name"],
  "fields": [
    f("sku", { label:"SKU", required:true }), f("name", { required:true }), f("brand"), f("fits"), f("bin"),
    f("cost", { type:"money", visible_to:["owner", "parts", "service"] }),
    f("price", { label:"Sell price", type:"money", formula:"round(cost * (1 + settings.parts_markup), 2)" }),
    f("on_hand", { label:"On hand", type:"number" }), f("reorder_at", { label:"Reorder at", type:"number" }),
    f("vendor"), f("last_ordered", { label:"Last ordered", type:"date" }),
    f("special_order", { label:"Special order", type:"bool" }),
    f("below_reorder", { label:"Needs reorder", type:"bool", formula:"reorder_at != null and on_hand != null and on_hand < reorder_at" }),
    f("notes", { type:"longtext" }),
  ],
  "alerts": [
    {"id": "reorder", "when": "below_reorder", "message": "{{coalesce(on_hand, 0)}} left, reorder point is {{reorder_at}}. Reorder from {{vendor}}.", "tone": "warn"},
    {"id": "nocount", "when": "on_hand == null", "message": "No count on file. Count it.", "tone": "info"},
  ],
  "list": {"columns": ["name", "sku", "on_hand", "price"], "sort": "name", "filters": [
    {"id": "low", "label": "Needs reorder", "where": "below_reorder"}, {"id": "nocount", "label": "No count", "where": "on_hand == null"},
  ]},
  "access": {"service": {"read": true, "update": true, "create": true, "delete": false}, "parts": "all",
             "tech": {"read": true, "update": true, "create": false, "delete": false}, "captain": "none"},
})

// ---------------- work orders ----------------
const LINE_TOTALS = {
  "labor_total": "sum(billable, if(kind == 'labor', amount, 0))",
  "parts_total": "sum(billable, if(kind == 'part', amount, 0))",
  "service_total": "sum(billable, if(kind == 'service' or kind == 'other', amount, 0))",
}
const wo_fields = [
  f("vessel", { label:"Boat", type:"ref", ref:"vessel", required:true, section:"Job" }),
  f("job", { required:true, section:"Job" }),
  f("system", { type:"enum", options:SYSTEMS, section:"Job", help:"Used to spot comebacks" }),
  f("where", { type:"enum", options:WHERE, default:"mobile", section:"Job" }),
  f("crew", { type:"enum", options:CREWS, section:"Job" }),
  f("scheduled_for", { label:"Scheduled", type:"date", section:"Job" }),
  f("visits", { label:"Trips to the boat", type:"integer", default:"1", min:1, section:"Job", help:"$95 per trip for jobs at the slip" }),
  f("opened", { type:"date", default:"today()", section:"Job" }),
  f("wo_no", { label:"WO #", section:"Job" }),
  f("notes", { type:"longtext", section:"Job", hidden_from:["captain"] }),
  f("plan_visit", { label:"Plan visit", type:"bool", readonly:true, section:"Job" }),
  f("plan_service", { label:"Plan service", type:"ref", ref:"service_item", readonly:true, section:"Job" }),
  // money
  f("labor_total", { label:"Labor", type:"money", formula:LINE_TOTALS["labor_total"], section:"Money" }),
  f("parts_total", { label:"Parts", type:"money", formula:LINE_TOTALS["parts_total"], section:"Money" }),
  f("service_total", { label:"Services", type:"money", formula:LINE_TOTALS["service_total"], section:"Money" }),
  f("trip_charge", { label:"Trip charge", type:"money", formula:"if(where == 'mobile' and count(quoted) > 0, coalesce(visits, 1) * settings.trip_charge, 0)", section:"Money" }),
  f("storage_days", { label:"Storage days billed", type:"integer", formula:"if(where == 'yard' and done_on != null, max(days_between(done_on, coalesce(released_on, today())) - settings.free_storage_days, 0), 0)", section:"Yard" }),
  f("storage_charge", { label:"Yard storage", type:"money", formula:"storage_days * settings.storage_rate * coalesce(vessel.loa, 0)", section:"Money" }),
  f("tax", { label:"Sales tax (parts)", type:"money", formula:"sum(billable, tax)", section:"Money" }),
  f("total", { type:"money", formula:"if(status in ['estimate', 'sent'], estimate_total, if(count(lines) > 0, labor_total + parts_total + service_total + trip_charge + storage_charge + tax, coalesce(legacy_invoiced, legacy_estimate, 0) + storage_charge))", section:"Money" }),
  f("paid", { label:"Paid", type:"money", section:"Money" }),
  f("balance", { label:"Balance", type:"money", formula:"if(status == 'paid' and count(lines) == 0, 0, if(status in ['estimate', 'sent', 'declined', 'cancelled'], 0, total - coalesce(paid, 0)))", section:"Money" }),
  f("estimate_total", { label:"Estimate", type:"money", formula:"if(count(lines) > 0, sum(quoted, line_total) + trip_charge, coalesce(legacy_estimate, 0))", section:"Money" }),
  f("pending_total", { label:"Waiting on OK", type:"money", formula:"sum(pending, line_total)", section:"Money" }),
  f("parts_deposit_due", { label:"Special-order deposit", type:"money", formula:"round(sum(special_parts, line_total) * settings.special_order_deposit_rate, 2)", section:"Money" }),
  f("deposit_paid", { label:"Deposit paid", type:"money", section:"Money" }),
  f("parts_cost", { label:"Parts cost", type:"money", formula:"sum(billable, cost)", section:"Margin", visible_to:["owner", "parts"] }),
  f("margin", { label:"Gross margin", type:"money", formula:"total - tax - parts_cost", section:"Margin", visible_to:["owner", "parts"] }),
  f("legacy_estimate", { label:"Estimate (old sheet)", type:"money", readonly:true, section:"Old sheet" }),
  f("legacy_invoiced", { label:"Invoiced (old sheet)", type:"money", readonly:true, section:"Old sheet" }),
  // approval
  f("sent_on", { label:"Estimate sent", type:"date", readonly:true, section:"Approval" }),
  f("approved_by", { label:"Approved by", readonly:true, section:"Approval" }),
  f("approved_on", { label:"Approved on", type:"date", readonly:true, section:"Approval" }),
  f("approved_amount", { label:"Approved amount", type:"money", readonly:true, section:"Approval" }),
  f("declined_reason", { label:"Reason", readonly:true, section:"Approval" }),
  // yard
  f("done_on", { label:"Work done", type:"date", editable_by:["owner", "service"], section:"Yard" }),
  f("released_on", { label:"Released", type:"date", readonly:true, section:"Yard" }),
  f("release_override", { label:"Launch-hold override", readonly:true, section:"Yard" }),
  f("is_comeback", { label:"Comeback", type:"bool", formula:"count(comebacks) > 0", section:"Job" }),
]
const special_where = "status == 'approved' and kind == 'part' and part.special_order and amount > settings.special_order_over"
E.push({
  "id": "work_order", "hide_blank": true, "label": "Work order", "plural": "Work orders", "prefix": "WO", "icon": "wrench", "group": "Work",
  "title": "concat(vessel.name, ' · ', job)",
  "subtitle": "concat(if(where == 'yard', 'Yard', 'Slip'), if(crew, concat(' · Crew ', crew), ''), if(scheduled_for, concat(' · ', fmt_date(scheduled_for)), ''), if(wo_no, concat(' · #', wo_no), ''))",
  "fields": wo_fields,
  "collections": [
    {"id": "lines", "entity": "wo_line", "via": "work_order", "label": "Work", "layout": "line", "first": true, "columns": ["summary", "detail", "line_total"]},
    {"id": "quoted", "entity": "wo_line", "via": "work_order", "where": "status != 'declined'", "hidden": true},
    {"id": "billable", "entity": "wo_line", "via": "work_order", "where": "status == 'approved'", "hidden": true},
    {"id": "pending", "entity": "wo_line", "via": "work_order", "where": "status == 'proposed' and parent.status in ['approved', 'in_progress', 'waiting_parts']", "hidden": true},
    {"id": "special_parts", "entity": "wo_line", "via": "work_order", "where": special_where, "hidden": true},
    {"id": "comebacks", "entity": "work_order", "hidden": true, "label": "Earlier job, same system",
     "match": "vessel == parent.vessel and system == parent.system and system != 'detail' and status not in ['cancelled', 'declined', 'estimate', 'sent'] and coalesce(done_on, opened) <= parent.opened and days_between(coalesce(done_on, opened), parent.opened) <= settings.comeback_days and opened < parent.opened"},
    {"id": "plan_matches", "entity": "service_plan", "hidden": true, "match": "vessel == parent.vessel and service.system == parent.system"},
  ],
  "workflow": {
    "field": "status",
    "states": [
      {"id": "estimate", "label": "Estimate", "short": "Quote", "tone": "neutral"},
      {"id": "sent", "label": "Waiting on OK", "short": "Sent", "tone": "warn"},
      {"id": "approved", "label": "Approved", "short": "OK'd", "tone": "good"},
      {"id": "in_progress", "label": "In progress", "short": "Working", "tone": "info"},
      {"id": "waiting_parts", "label": "Waiting on parts", "tone": "warn", "minor": true},
      {"id": "done", "label": "Work done", "short": "Done", "tone": "good"},
      {"id": "invoiced", "label": "Invoiced", "short": "Billed", "tone": "info"},
      {"id": "paid", "label": "Paid", "tone": "done"},
      {"id": "released", "label": "Launched", "tone": "done", "minor": true},
      {"id": "declined", "label": "Declined", "tone": "bad"},
      {"id": "cancelled", "label": "Cancelled", "tone": "bad"},
    ],
    "initial": "estimate",
    "transitions": [
      {"id": "send", "label": "Send estimate", "from": ["estimate"], "to": "sent", "roles": ["owner", "service"],
       "guards": [{"check": "count(lines) > 0", "message": "Add the work first."}],
       "set": {"sent_on": "today()"},
       "effects": [{"notify": {"to_role": "captain", "message": "Estimate for {{vessel.name}}: {{job}}, {{money(estimate_total)}}. Needs your OK.", "tone": "warn"}}]},
      {"id": "approve", "label": "Approve estimate", "from": ["sent"], "to": "approved", "roles": ["captain", "owner", "service"],
       "set": {"approved_by": "if(user.role == 'captain', concat('Capt. ', user.name), concat(user.name, ' (for customer)'))", "approved_on": "today()", "approved_amount": "estimate_total"},
       "effects": [{"update_related": {"path": "pending", "set": {"status": "'approved'"}}},
                   {"notify": {"to_role": "service", "message": "{{approved_by}} approved {{vessel.name}}: {{job}} ({{money(approved_amount)}}). Schedule it.", "tone": "good"}}]},
      {"id": "decline", "label": "Decline", "from": ["sent"], "to": "declined", "roles": ["captain", "owner", "service"], "tone": "danger",
       "inputs": [{"id": "reason", "label": "Why", "type": "text", "field": "declined_reason", "required": true}]},
      {"id": "start", "label": "Start work", "from": ["estimate", "sent", "approved"], "to": "in_progress", "roles": ["owner", "service", "tech"],
       "require": ["crew"],
       "guards": [{"check": "status == 'approved' or (vessel.plan_member and count(lines) > 0 and estimate_total <= settings.preauth_limit)",
                   "message": "Needs the customer's OK first.{{if(vessel.plan_member, concat(' Plan pre-approval covers up to $750; this is ', money(estimate_total), '.'), '')}}"}]},
      {"id": "wait_parts", "label": "Waiting on parts", "from": ["in_progress"], "to": "waiting_parts", "roles": ["owner", "service", "parts", "tech"],
       "guards": [{"check": "coalesce(deposit_paid, 0) >= parts_deposit_due", "message": "Special order over $1,000: collect the 50% deposit ({{money(parts_deposit_due)}}) before ordering."}]},
      {"id": "parts_in", "label": "Parts are in", "from": ["waiting_parts"], "to": "in_progress", "roles": ["owner", "service", "parts", "tech"]},
      {"id": "complete", "label": "Mark work done", "from": ["in_progress"], "to": "done", "roles": ["owner", "service", "tech"],
       "guards": [{"check": "count(pending) == 0", "message": "{{count(pending)}} added {{if(count(pending) == 1, 'item is', 'items are')}} still waiting on the customer's OK. Get the OK or decline it first."}],
       "set": {"done_on": "today()"}},
      {"id": "invoice", "label": "Send invoice", "from": ["done"], "to": "invoiced", "roles": ["owner", "service", "parts"]},
      {"id": "record_payment", "label": "Record payment", "from": ["invoiced"], "to": "paid", "roles": ["owner", "parts"],
       "inputs": [{"id": "amount", "label": "Amount received", "type": "money", "field": "paid", "required": true, "suggest": "total"}],
       "guards": [{"check": "total - coalesce(paid, 0) <= 0.01", "message": "Still owed: {{money(total - coalesce(paid, 0))}}."}]},
      {"id": "release", "label": "Release / launch", "from": ["done", "invoiced", "paid"], "to": "released", "roles": ["owner", "service", "parts"],
       "hidden_when": "where != 'yard'",
       "guards": [{"check": "balance <= 0.01 or not is_blank(release_override)", "message": "Launch hold: owes {{money(balance)}}. Stays on the stands until paid, or Marisol overrides."}],
       "set": {"released_on": "today()"}},
      {"id": "cancel", "label": "Cancel job", "from": ["estimate", "sent", "approved"], "to": "cancelled", "roles": ["owner", "service"], "tone": "danger",
       "inputs": [{"id": "reason", "label": "Why", "type": "text", "field": "declined_reason", "required": true}]},
    ],
  },
  "actions": [
    {"id": "approve_added", "label": "OK added work", "roles": ["captain", "owner", "service"],
     "when": "count(pending) > 0 and status in ['approved', 'in_progress', 'waiting_parts']",
     "effects": [{"update_related": {"path": "pending", "set": {"status": "'approved'"}}},
                 {"notify": {"to_role": "tech", "message": "{{vessel.name}}: added work approved. Go ahead.", "tone": "good"}},
                 {"notify": {"to_role": "service", "message": "{{vessel.name}}: added work approved by {{user.name}}.", "tone": "good"}}]},
    {"id": "decline_added", "label": "Not now", "roles": ["captain", "owner", "service"], "tone": "danger",
     "when": "count(pending) > 0 and status in ['approved', 'in_progress', 'waiting_parts']",
     "effects": [{"update_related": {"path": "pending", "set": {"status": "'declined'"}}},
                 {"notify": {"to_role": "service", "message": "{{vessel.name}}: {{user.name}} declined the added work.", "tone": "bad"}}]},
    {"id": "schedule", "label": "Schedule", "roles": ["owner", "service"],
     "when": "status in ['estimate', 'sent', 'approved', 'in_progress', 'waiting_parts']",
     "inputs": [{"id": "crew", "label": "Crew", "type": "enum", "options": CREWS, "field": "crew", "required": true},
                {"id": "date", "label": "Day", "type": "date", "field": "scheduled_for", "required": true}]},
    {"id": "record_deposit", "label": "Record parts deposit", "roles": ["owner", "parts", "service"],
     "when": "parts_deposit_due > 0 and coalesce(deposit_paid, 0) < parts_deposit_due",
     "inputs": [{"id": "amount", "label": "Deposit received", "type": "money", "field": "deposit_paid", "required": true, "suggest": "parts_deposit_due"}]},
    {"id": "override_hold", "label": "Override launch hold", "roles": ["owner"], "tone": "danger",
     "when": "where == 'yard' and balance > 0.01 and is_blank(release_override) and status in ['done', 'invoiced']",
     "inputs": [{"id": "reason", "label": "Why let it go unpaid", "type": "text", "field": "release_override", "required": true}]},
  ],
  "alerts": [
    {"id": "pending", "roles": ["owner", "service", "parts"], "when": "count(pending) > 0", "message": "{{count(pending)}} added {{if(count(pending) == 1, 'item', 'items')}} waiting on the customer's OK · {{money(pending_total)}}.", "tone": "warn"},
    {"id": "pending_crew", "roles": ["tech"], "when": "count(pending) > 0", "message": "{{count(pending)}} added {{if(count(pending) == 1, 'item', 'items')}} waiting on the customer's OK. Don't start {{if(count(pending) == 1, 'it', 'them')}} yet.", "tone": "warn"},
    {"id": "pending_captain", "roles": ["captain"], "when": "count(pending) > 0", "message": "The crew found {{count(pending)}} more {{if(count(pending) == 1, 'item', 'items')}} · {{money(pending_total)}}. Nothing gets done without your OK.", "tone": "warn"},
    {"id": "hold", "roles": ["owner", "service", "parts", "captain"], "when": "where == 'yard' and status in ['done', 'invoiced', 'paid'] and balance > 0.01 and is_blank(release_override)", "message": "Launch hold: owes {{money(balance)}}.", "tone": "bad"},
    {"id": "left_owing", "roles": ["owner", "service", "parts", "captain"], "when": "status == 'released' and balance > 0.01", "message": "Left the yard owing {{money(balance)}}.", "tone": "bad"},
    {"id": "storage_on", "roles": ["owner", "service", "parts", "captain"], "when": "where == 'yard' and done_on != null and released_on == null and storage_days > 0", "message": "Yard storage running: {{storage_days}} days · {{money(storage_charge)}} so far.", "tone": "warn"},
    {"id": "storage_free", "roles": ["owner", "service", "parts", "captain"], "when": "where == 'yard' and done_on != null and released_on == null and storage_days == 0 and status not in ['released', 'cancelled']", "message": "Free storage until {{fmt_date(done_on + settings.free_storage_days)}}, then {{money(settings.storage_rate * vessel.loa)}} a day.", "tone": "info"},
    {"id": "comeback", "when": "is_comeback", "message": "Comeback: same system within 30 days. Labor is on us.", "tone": "warn"},
    {"id": "preauth", "roles": ["owner", "service", "parts", "tech"], "when": "status in ['estimate', 'sent'] and vessel.plan_member and count(lines) > 0 and estimate_total <= settings.preauth_limit", "message": "Plan member: pre-approved up to $750. Crew can start.", "tone": "info"},
  ],
  "automations": [
    {"id": "plan_line", "on": "create", "when": "plan_service != null and count(lines) == 0",
     "do": [{"create": {"entity": "wo_line", "values": {"work_order": "id", "kind": "'service'", "service": "plan_service", "qty": "1"}}}]},
    {"id": "comeback_alert", "on": "create", "when": "is_comeback",
     "do": [{"notify": {"to_role": "owner", "message": "Comeback: {{vessel.name}} is back within 30 days for {{label('system')}}. Labor is no charge.", "tone": "bad"}}]},
    {"id": "preauth_start", "on": "transition:start", "when": "approved_by == null",
     "do": [{"set": {"approved_by": "'Plan pre-authorization'", "approved_on": "today()", "approved_amount": "estimate_total"}},
            {"update_related": {"path": "pending", "set": {"status": "'approved'"}}}]},
    {"id": "plan_done", "on": "enter:done",
     "do": [{"update_related": {"path": "plan_matches", "set": {"last_done": "today()", "last_hours": "coalesce(parent.vessel.engine_hours, last_hours)"}}}]},
    {"id": "nudge", "on": "daily", "when": "status == 'sent' and days_since(coalesce(sent_on, opened)) >= settings.estimate_nudge_days",
     "do": [{"notify": {"to_role": "service", "message": "No answer on the {{vessel.name}} estimate in {{days_since(coalesce(sent_on, opened))}} days. Follow up or close it.", "tone": "info"}}]},
  ],
  "list": {"columns": ["job", "vessel", "total"], "sort": "opened desc", "filters": [
    {"id": "open", "label": "Open", "where": `status in ${LIVE}`},
    {"id": "ok", "label": "Waiting on OK", "where": "status == 'sent' or count(pending) > 0"},
    {"id": "yard", "label": "In the yard", "where": "where == 'yard' and status in " + LIVE},
    {"id": "owed", "label": "Owes money", "where": "balance > 0.01"},
    {"id": "plan", "label": "Plan visits", "where": "plan_visit"},
  ]},
  "search": ["job", "wo_no", "notes"],
  "access": {
    "service": "all", "parts": {"read": true, "update": true, "create": true, "delete": false},
    "tech": {"read": `crew == user.crew and status in ${OPEN}`, "update": `crew == user.crew and status in ${OPEN}`, "create": false, "delete": false, "hide": ["notes"]},
    "captain": {"read": `contains(vessel.captain, user.match) and status != 'cancelled'`, "update": false, "create": false, "delete": false,
                "hide": ["notes", "legacy_estimate", "legacy_invoiced", "plan_service", "wo_no"]},
  },
})

// ---------------- work order lines ----------------
const AMOUNT = ("round(if(kind == 'labor', if(work_order.is_comeback, 0, coalesce(hours, 0) * settings.labor_rate), "
           + "if(kind == 'part', coalesce(qty, 1) * part.cost * (1 + settings.parts_markup), "
           + "if(kind == 'service', coalesce(qty, 1) * service.rate * if(service.basis == 'per_ft', coalesce(work_order.vessel.loa, 0), if(service.basis == 'per_engine', coalesce(work_order.vessel.engine_count, 1), 1)), "
           + "coalesce(price_each, 0) * coalesce(qty, 1)))), 2)")
E.push({
  "id": "wo_line", "label": "Line", "plural": "Lines", "prefix": "L", "hidden": true, "title": "summary",
  "fields": [
    f("work_order", { type:"ref", ref:"work_order", required:true, touch_parent:true }),
    f("kind", { label:"Type", type:"enum", options:[{"id": "labor", "label": "Labor"}, {"id": "part", "label": "Part"}, {"id": "service", "label": "Service menu"}, {"id": "other", "label": "Other"}], required:true }),
    f("description", { label:"What", help:"e.g. Replace stbd shaft seal" }),
    f("hours", { type:"number", required:"kind == 'labor'" }),
    f("part", { type:"ref", ref:"part", required:"kind == 'part'" }),
    f("service", { type:"ref", ref:"service_item", required:"kind == 'service'" }),
    f("qty", { type:"number", default:"1" }),
    f("price_each", { label:"Price each (other)", type:"money" }),
    f("amount", { type:"money", formula:AMOUNT }),
    f("tax", { type:"money", formula:"if(kind == 'part', round(amount * settings.tax_rate, 2), 0)" }),
    f("line_total", { label:"Total", type:"money", formula:"amount + tax" }),
    f("cost", { type:"money", formula:"if(kind == 'part', coalesce(qty, 1) * part.cost, 0)", visible_to:["owner", "parts"] }),
    f("summary", { type:"text", formula:"if(not is_blank(description), description, if(kind == 'service', service.name, if(kind == 'part', part.name, if(kind == 'labor', 'Labor', 'Other'))))" }),
    f("detail", { type:"text", formula:"concat(if(kind == 'labor', concat(hours, ' h labor'), if(kind == 'part', concat(qty, ' × ', part.name), if(kind == 'service', if(service.basis == 'per_ft', concat(work_order.vessel.loa, ' ft boat'), if(service.basis == 'per_engine', concat(work_order.vessel.engine_count, ' engines'), 'Flat rate')), label('kind')))), if(work_order.is_comeback and kind == 'labor', ' · no charge (comeback)', ''))" }),
  ],
  "workflow": {"field": "status", "states": [
      {"id": "proposed", "label": "Needs OK", "tone": "warn"}, {"id": "approved", "label": "OK'd", "tone": "good"}, {"id": "declined", "label": "Declined", "tone": "bad"}],
    "initial": "proposed",
    "transitions": [
      {"id": "ok_line", "label": "OK this", "from": ["proposed"], "to": "approved", "roles": ["captain", "owner", "service"]},
      {"id": "decline_line", "label": "Decline this", "from": ["proposed"], "to": "declined", "roles": ["captain", "owner", "service"]},
    ]},
  "automations": [
    {"id": "use_stock", "on": ["create", "update"], "when": "kind == 'part' and status == 'approved' and part != null", "once": true,
     "do": [{"update_related": {"path": "part", "set": {"on_hand": "coalesce(on_hand, 0) - coalesce(parent.qty, 1)"}}}]},
    {"id": "found_work", "on": "create", "when": `work_order.status in ['approved', 'in_progress', 'waiting_parts']`,
     "do": [{"notify": {"to_role": "captain", "message": "{{work_order.vessel.name}}: the crew found more work. {{summary}}, {{money(line_total)}}. Needs your OK.", "tone": "warn"}},
            {"notify": {"to_role": "service", "message": "{{work_order.vessel.name}}: {{summary}} added, waiting on the customer.", "tone": "info"}}]},
  ],
  "access": {
    "service": "all", "parts": "all",
    "tech": {"read": "work_order.crew == user.crew", "create": "work_order.crew == user.crew and work_order.status in ['approved', 'in_progress', 'waiting_parts', 'estimate']", "update": false, "delete": false},
    "captain": {"read": "contains(work_order.vessel.captain, user.match)", "create": false, "update": false, "delete": false},
  },
})

// ---------------- service plans ----------------
E.push({
  "id": "service_plan", "label": "Plan service", "plural": "Plans", "prefix": "SP", "icon": "repeat", "group": "Work",
  "title": "concat(vessel.name, ' · ', service.name)",
  "subtitle": "concat(if(next_due, concat('Due ', fmt_date(next_due)), 'No date'), if(hours_left != null, concat(' · ', hours_left, ' engine hrs left'), ''))",
  "fields": [
    f("vessel", { label:"Boat", type:"ref", ref:"vessel", required:true }),
    f("service", { type:"ref", ref:"service_item", required:true }),
    f("last_done", { label:"Last done", type:"date" }),
    f("last_hours", { label:"Engine hours then", type:"number" }),
    f("next_due", { label:"Next due", type:"date", formula:"if(last_done != null and service.interval_months != null, add_months(last_done, service.interval_months), null)" }),
    f("hours_due", { label:"Due at engine hours", type:"number", formula:"if(service.interval_hours != null and last_hours != null, last_hours + service.interval_hours, null)" }),
    f("hours_left", { label:"Engine hours left", type:"number", formula:"if(hours_due != null and vessel.engine_hours != null, hours_due - vessel.engine_hours, null)" }),
    f("due_now", { label:"Coming due", type:"bool", formula:"(next_due != null and days_until(next_due) <= settings.plan_lead_days) or (hours_left != null and hours_left <= 0)" }),
    f("member", { label:"Plan member", type:"bool", formula:"vessel.plan_member" }),
  ],
  "collections": [
    {"id": "open_jobs", "entity": "work_order", "label": "Open job", "match": `vessel == parent.vessel and system == parent.service.system and status in ${OPEN}`, "columns": ["status", "scheduled_for"]},
  ],
  "alerts": [
    {"id": "hours", "when": "hours_left != null and hours_left <= 0", "message": "Due by engine hours ({{vessel.engine_hours}} of {{hours_due}}).", "tone": "warn"},
    {"id": "overdue", "when": "next_due != null and days_until(next_due) < 0 and count(open_jobs) == 0", "message": "Overdue since {{fmt_date(next_due)}}.", "tone": "bad"},
    {"id": "nodate", "when": "last_done == null", "message": "No last-done date on file.", "tone": "info"},
    {"id": "notmember", "when": "not member", "message": "Not a plan member: no automatic visits.", "tone": "info"},
  ],
  "automations": [
    {"id": "open_visit", "on": "daily", "once": false, "when": "member and due_now and count(open_jobs) == 0",
     "do": [{"create": {"entity": "work_order", "values": {
        "vessel": "vessel", "job": "concat(service.name, ' (plan)')", "system": "service.system", "where": "service.where", "crew": "service.crew",
        "plan_visit": "true", "plan_service": "service", "opened": "today()",
        "scheduled_for": "if(next_due != null and next_due > today(), next_due, today() + 2)"}}},
        {"notify": {"to_role": "service", "message": "Plan visit opened: {{vessel.name}} {{lower(service.name)}}, due {{if(next_due, fmt_date(next_due), 'by engine hours')}}.", "tone": "info"}}]},
  ],
  "list": {"columns": ["vessel", "service", "next_due"], "sort": "next_due", "filters": [
    {"id": "due", "label": "Coming due", "where": "member and due_now"}, {"id": "members", "label": "Members", "where": "member"},
  ]},
  "access": {"service": "all", "parts": "read", "tech": "none", "captain": {"read": "contains(vessel.captain, user.match)", "create": false, "update": false, "delete": false}},
})

// ---------------- seed: service menu ----------------
spec["seed"]["service_item"] = [
  {"id": "SVC-1", "name": "Haul & block", "alias": "annual haul-out", "basis": "per_ft", "rate": 24, "system": "hull", "crew": "B", "where": "yard", "interval_months": 12},
  {"id": "SVC-2", "name": "Bottom paint", "basis": "per_ft", "rate": 38, "system": "hull", "crew": "B", "where": "yard"},
  {"id": "SVC-3", "name": "Wash & wax", "basis": "per_ft", "rate": 14, "system": "detail", "crew": "B", "where": "mobile"},
  {"id": "SVC-4", "name": "Monthly wash", "basis": "per_ft", "rate": 4, "system": "detail", "crew": "B", "where": "mobile", "interval_months": 1},
  {"id": "SVC-5", "name": "Quarterly bottom clean", "alias": "bottom clean", "basis": "per_ft", "rate": 5, "system": "hull", "crew": "B", "where": "mobile", "interval_months": 3},
  {"id": "SVC-6", "name": "100-hour engine service", "alias": "100 hr service", "basis": "per_engine", "rate": 650, "system": "engine", "crew": "A", "where": "mobile", "interval_months": 12, "interval_hours": 100},
  {"id": "SVC-7", "name": "Generator service", "basis": "flat", "rate": 680, "system": "generator", "crew": "A", "where": "mobile", "interval_months": 12},
]

// ---------------- imports ----------------
spec["imports"] = [
  {"id": "customers", "label": "Boats sheet → customers", "entity": "customer", "file": "customers_vessels.csv", "key": ["name"], "merge": "fill",
   "columns": {"name": ["Owner"], "phone": ["Phone"], "email": ["Email"]}},
  {"id": "vessels", "label": "Boats sheet → boats", "entity": "vessel", "file": "customers_vessels.csv", "key": ["name"], "merge": "fill",
   "columns": {
     "name": ["Boat"], "model": ["Make/Model"], "loa": ["LOA"], "year": ["Year"], "engines": ["Engines"],
     "engine_count": {"from": ["Engines"], "patterns": [["^(\\d+)\\s*x", "$1"], ["twin", "2"], ["triple", "3"], [".", "1"]]},
     "engine_hours": ["Eng hrs"], "owner": ["Owner"], "captain": ["Captain"], "marina": ["Marina / slip"],
     "plan_member": {"from": ["Plan"], "map": {"gold": "yes", "plan": "yes", "y": "yes", "yes": "yes", "monthly wash": "no", "plan?": "no", "no": "no"}},
     "notes": ["Notes"]}},
  {"id": "parts", "label": "Parts list", "entity": "part", "file": "parts.csv", "key": ["sku"], "merge": "fill",
   "columns": {"sku": ["SKU"], "name": ["Part"], "brand": ["Brand"], "fits": ["Fits"], "bin": ["Bin"], "cost": ["Cost"], "on_hand": ["On hand"],
               "reorder_at": ["Reorder at"], "vendor": ["Vendor"], "last_ordered": ["Last ordered"],
               "special_order": {"from": ["Notes"], "when": "special order", "patterns": [[".", "yes"]]}, "notes": ["Notes"]}},
  {"id": "plans", "label": "Luis's service calendar", "entity": "service_plan", "file": "service_calendar.csv", "year": 2026,
   "columns": {"vessel": ["Boat"], "service": ["Service"], "last_done": ["Last done"], "last_hours": ["Last hrs"]}},
  {"id": "work_orders", "label": "Work order log 2026", "entity": "work_order", "file": "work_orders_2026.csv", "year": 2026,
   "columns": {
     "wo_no": ["WO#"], "opened": ["Opened"], "vessel": ["Boat"], "job": ["Job"],
     "system": {"from": ["Job"], "patterns": [["shaft|seal|cutless|running gear", "running_gear"], ["\\bgen", "generator"], ["haul|bottom", "hull"],
                                               ["wash|wax|detail|canvas|teak", "detail"], ["bilge|\\bAC\\b", "electrical"], ["zinc", "hull"], [".", "engine"]]},
     "where": {"from": ["Where"], "patterns": [["yard", "yard"], [".", "mobile"]]},
     "crew": {"from": ["Crew"], "patterns": [["^a$|crew a|tito", "A"], ["^b$|crew b|andre", "B"]]},
     "legacy_estimate": ["Est"], "approved_by": ["Approved by"], "legacy_invoiced": ["Invoiced"], "paid": ["Paid"],
     "status": {"from": ["Status"], "map": {
        "paid": "paid", "done inv sent": "invoiced", "done": "done", "waiting parts": "waiting_parts", "wp": "waiting_parts",
        "in progress": "in_progress", "approved": "approved", "est sent": "sent", "quote sent": "sent", "declined": "declined",
        "launched": "released", "released": "released", "open": "estimate", "cancelled": "cancelled", "canceled": "cancelled"}},
     "notes": ["Notes"]}},
]
spec.imports = [0, 1, 2, 3, 4].map((i) => spec.imports[i]);

// ---------------- live work on top of the history ----------------
spec["setup"] = [
  // Second Wind, 26-047: 100-hour service at the slip under plan pre-auth; Tito finds a weeping seal.
  {"find": "work_order", "where": "wo_no == '26-047'", "save": "sw"},
  {"as": "luis"},
  {"update": "sw", "values": {"scheduled_for": "2026-12-14", "visits": 1}},
  {"create": "wo_line", "values": {"work_order": "@sw", "kind": "service", "service": "SVC-6", "qty": 1}, "save": "sw1", "quiet": true},
  {"do": "ok_line", "on": "sw1"},
  {"find": "part", "where": "sku == 'CAT-1R-0739'", "save": "oilf"},
  {"create": "wo_line", "values": {"work_order": "@sw", "kind": "part", "part": "@oilf", "qty": 2, "description": "Oil filters"}, "save": "sw2", "quiet": true},
  {"do": "ok_line", "on": "sw2"},
  {"as": "tito"},
  {"create": "wo_line", "values": {"work_order": "@sw", "kind": "labor", "hours": 7, "description": "Replace stbd shaft seal (weeping)"}},
  {"find": "part", "where": "sku == 'TIDES-SSK-200'", "save": "kit"},
  {"create": "wo_line", "values": {"work_order": "@sw", "kind": "part", "part": "@kit", "qty": 1, "description": "Seal rebuild kit, 2 in SureSeal"}},
  // Mojito Hour, 26-044: bottom paint done Dec 9, owes $2,960, wants to launch Friday.
  {"as": "luis"},
  {"find": "work_order", "where": "wo_no == '26-044'", "save": "mh"},
  {"update": "mh", "values": {"done_on": "2026-12-09"}},
  // Salt Ledger, 26-049: plan wash this week, Crew B.
  {"find": "work_order", "where": "wo_no == '26-049'", "save": "sl"},
  {"update": "sl", "values": {"scheduled_for": "2026-12-15", "crew": "B"}},
  {"create": "wo_line", "values": {"work_order": "@sl", "kind": "service", "service": "SVC-4", "qty": 1}},
  // Seaduction generator, approved, needs a day.
  {"find": "work_order", "where": "wo_no == '26-042'", "save": "sd"},
  {"create": "wo_line", "values": {"work_order": "@sd", "kind": "service", "service": "SVC-7", "qty": 1}, "save": "sd1", "quiet": true},
  {"do": "ok_line", "on": "sd1"},
  // Gratitude IPS leak: diagnosis estimate waiting on the owner.
  {"find": "work_order", "where": "wo_no == '26-046'", "save": "gr"},
  {"create": "wo_line", "values": {"work_order": "@gr", "kind": "labor", "hours": 3, "description": "Diagnose stbd IPS pod oil leak"}},
  {"do": "send", "on": "gr"},
]

// ---------------- documents ----------------
const LINES_TABLE = ("<table><tr><th>Work</th><th>Amount</th></tr>{{#each lines}}{{#if status != 'declined'}}<tr><td>{{summary}}<br><small>{{detail}}{{#if status == 'proposed'}} · needs your OK{{/if}}</small></td><td>{{money(line_total)}}</td></tr>{{/if}}{{/each}}"
                + "{{#if trip_charge > 0}}<tr><td>Trip charge ({{coalesce(visits, 1)}} × $95)</td><td>{{money(trip_charge)}}</td></tr>{{/if}}")
spec["documents"] = [
  {"id": "estimate", "label": "Estimate", "entity": "work_order", "roles": ["owner", "service", "parts", "captain"], "when": "status in ['estimate', 'sent', 'approved', 'in_progress', 'waiting_parts'] and count(lines) > 0",
   "template": "<header><h1>Keelhaven Marine</h1><p>Miami River boat yard · mobile service</p></header><h2>Estimate · {{vessel.name}}</h2><p class='meta'>{{vessel.model}} · {{vessel.loa}} ft · {{job}} · {{label('where')}}</p>"
               + LINES_TABLE + "<tr class='tot'><td>Estimate total</td><td>{{money(estimate_total)}}</td></tr></table>"
                + "<p>Labor $145/hr. Parts include 7% sales tax; labor is not taxed. Anything we find once we're in there comes to you as a separate item to OK before we touch it.</p>"
                + "{{#if vessel.plan_member}}<p><b>Plan member:</b> jobs up to $750 are pre-approved.</p>{{/if}}{{#if approved_by}}<p class='sign'>Approved by {{approved_by}} on {{fmt_date(approved_on)}} for {{money(approved_amount)}}.</p>{{/if}}"},
  {"id": "invoice", "label": "Invoice", "entity": "work_order", "roles": ["owner", "service", "parts", "captain"], "when": "status in ['done', 'invoiced', 'paid', 'released']",
   "template": "<header><h1>Keelhaven Marine</h1><p>Invoice{{#if wo_no}} · WO {{wo_no}}{{/if}}</p></header><h2>{{vessel.name}} · {{job}}</h2><p class='meta'>{{vessel.owner.name}}</p>"
                + "{{#if count(lines) > 0}}" + LINES_TABLE + "{{else}}<table><tr><td>{{job}}</td><td>{{money(coalesce(legacy_invoiced, legacy_estimate, 0))}}</td></tr>{{/if}}"
                + "{{#if storage_charge > 0}}<tr><td>Yard storage, {{storage_days}} days × {{vessel.loa}} ft × $2.10</td><td>{{money(storage_charge)}}</td></tr>{{/if}}"
                + "<tr class='tot'><td>Total</td><td>{{money(total)}}</td></tr><tr><td>Paid</td><td>{{money(coalesce(paid, 0))}}</td></tr><tr class='tot'><td>Balance</td><td>{{money(balance)}}</td></tr></table>"
                + "{{#if where == 'yard' and balance > 0.01}}<p><b>Boats are launched once the balance is paid.</b></p>{{/if}}"},
  {"id": "job_sheet", "label": "Job sheet (crew)", "entity": "work_order", "roles": ["owner", "service", "tech"], "when": "status in ['estimate', 'sent', 'approved', 'in_progress', 'waiting_parts']",
   "template": "<header><h1>Job sheet</h1><p>{{vessel.name}} · {{vessel.marina}}</p></header><table><tr><td>Boat</td><td>{{vessel.model}}, {{vessel.loa}} ft</td></tr><tr><td>Engines</td><td>{{vessel.engines}} · {{vessel.engine_hours}} hrs</td></tr>"
                + "<tr><td>Crew</td><td>{{label('crew')}}</td></tr><tr><td>Day</td><td>{{fmt_date(scheduled_for)}}</td></tr></table><h2>Work</h2><table>{{#each lines}}<tr><td>{{summary}}</td><td>{{#if status == 'approved'}}GO{{else}}{{#if status == 'proposed'}}<b>WAIT FOR OK</b>{{else}}skip{{/if}}{{/if}}</td></tr>{{/each}}</table>"
                + "<p class='sign'>Found something else? Add it as a line. The customer approves it from their phone.</p>"},
]

// ---------------- dashboards ----------------
const OWED = "balance > 0.01 and status in ['done', 'invoiced', 'released', 'paid']"
spec["dashboards"] = [
  {"id": "owner", "label": "Today", "roles": ["owner"], "widgets": [
    {"id": "owed", "type": "metric", "label": "Owed to you", "entity": "work_order", "where": OWED, "value": "sum(rows, balance)", "format": "money", "alert_when": "value > 0"},
    {"id": "waiting", "type": "metric", "label": "Waiting on customer OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "value": "sum(rows, if(status == 'sent', estimate_total, pending_total))", "format": "money"},
    {"id": "open", "type": "metric", "label": "Open work", "entity": "work_order", "where": `status in ${OPEN}`, "value": "sum(rows, estimate_total)", "format": "money"},
    {"id": "holds", "type": "queue", "label": "Launch holds", "entity": "work_order", "where": "where == 'yard' and status in ['done', 'invoiced'] and balance > 0.01 and is_blank(release_override)", "columns": ["balance"], "actions": ["override_hold"]},
    {"id": "left", "type": "queue", "label": "Unpaid invoices", "entity": "work_order", "where": "balance > 0.01 and status in ['released', 'invoiced']", "sort": "opened", "columns": ["balance"], "limit": 5},
    {"id": "ok", "type": "queue", "label": "Waiting on customer OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "sort": "opened desc", "columns": ["estimate_total"], "limit": 5},
    {"id": "comebacks", "type": "queue", "label": "Comebacks this year", "entity": "work_order", "where": "is_comeback", "columns": ["opened"]},
    {"id": "by_system", "type": "bar", "label": "Billed this year by system", "entity": "work_order", "where": "status in ['invoiced', 'paid', 'released']", "group": "system", "value": "sum(rows, total)", "format": "money", "limit": 6},
  ]},
  {"id": "service", "label": "Today", "roles": ["service"], "widgets": [
    {"id": "waiting", "type": "metric", "label": "Waiting on OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "value": "sum(rows, if(status == 'sent', estimate_total, pending_total))", "format": "money"},
    {"id": "unsched", "type": "metric", "label": "Not scheduled", "entity": "work_order", "where": `status in ['approved', 'estimate'] and (scheduled_for == null or crew == null)`, "value": "count(rows)", "format": "number", "alert_when": "value > 0"},
    {"id": "plans", "type": "metric", "label": "Plan visits open", "entity": "work_order", "where": `plan_visit and status in ${OPEN}`, "value": "count(rows)", "format": "number"},
    {"id": "ok", "type": "queue", "label": "Waiting on customer OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "sort": "opened desc", "columns": ["estimate_total"], "limit": 5},
    {"id": "sched", "type": "queue", "label": "Needs a crew and a day", "entity": "work_order", "where": `status in ['approved', 'estimate'] and (scheduled_for == null or crew == null)`, "sort": "opened", "columns": ["opened"], "actions": ["schedule"], "limit": 6},
    {"id": "today", "type": "queue", "label": "On the water this week", "entity": "work_order", "where": `status in ${OPEN} and scheduled_for != null and days_until(scheduled_for) <= 7`, "sort": "scheduled_for", "columns": ["scheduled_for"], "limit": 8},
  ]},
  {"id": "parts", "label": "Today", "roles": ["parts"], "widgets": [
    {"id": "owed", "type": "metric", "label": "Owed", "entity": "work_order", "where": OWED, "value": "sum(rows, balance)", "format": "money", "alert_when": "value > 0"},
    {"id": "low", "type": "metric", "label": "Parts to reorder", "entity": "part", "where": "below_reorder", "value": "count(rows)", "format": "number", "alert_when": "value > 0"},
    {"id": "toinv", "type": "queue", "label": "Ready to invoice", "entity": "work_order", "where": "status == 'done' and balance > 0.01", "columns": ["total"], "actions": ["invoice"]},
    {"id": "holds", "type": "queue", "label": "Launch holds", "entity": "work_order", "where": "where == 'yard' and status in ['done', 'invoiced'] and balance > 0.01", "columns": ["balance"]},
    {"id": "reorder", "type": "queue", "label": "Reorder", "entity": "part", "where": "below_reorder", "sort": "name", "columns": ["on_hand", "reorder_at"], "limit": 8},
  ]},
  {"id": "tech", "label": "My jobs", "roles": ["tech"], "widgets": [
    {"id": "mine", "type": "queue", "label": "Your jobs", "entity": "work_order", "where": `crew == user.crew and status in ['approved', 'in_progress', 'waiting_parts', 'estimate', 'sent']`, "sort": "scheduled_for", "columns": ["scheduled_for"], "actions": ["start", "complete"]},
    {"id": "hold", "roles": ["owner", "service", "parts", "captain"], "type": "queue", "label": "Waiting on the customer", "entity": "work_order", "where": "crew == user.crew and count(pending) > 0", "columns": ["scheduled_for"]},
  ]},
  {"id": "captain", "label": "Your boats", "roles": ["captain"], "widgets": [
    {"id": "needs", "type": "metric", "label": "Waiting on your OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "value": "sum(rows, if(status == 'sent', estimate_total, pending_total))", "format": "money", "alert_when": "value > 0"},
    {"id": "owed", "type": "metric", "label": "Open invoices", "entity": "work_order", "where": OWED, "value": "sum(rows, balance)", "format": "money"},
    {"id": "ok", "type": "queue", "label": "Needs your OK", "entity": "work_order", "where": "status == 'sent' or count(pending) > 0", "columns": ["pending_total"], "actions": ["approve", "approve_added"]},
    {"id": "now", "type": "queue", "label": "In the works", "entity": "work_order", "where": `status in ${OPEN}`, "sort": "scheduled_for", "columns": ["scheduled_for"]},
    {"id": "plans", "type": "queue", "label": "Plan services", "entity": "service_plan", "where": "true", "sort": "next_due", "columns": ["next_due"]},
  ]},
]

spec.tests = tests;
const out = path.join(import.meta.dirname, 'system.json');
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log('wrote', out);
