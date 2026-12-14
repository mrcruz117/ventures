// Builds clients/linden/system.json. The spec is the product; this script only saves typing.
import fs from 'node:fs';
import path from 'node:path';
import type { Json, Obj } from '../../tools/json.ts';
const HERE = import.meta.dirname;

const HYG = "['cleaning', 'perio_maint']"
const RESTO = "['filling', 'crown_prep', 'crown_seat']"
const LIVE = "['scheduled', 'confirmed', 'checked_in', 'seated']"
const CLIN = ["owner", "dentist", "hygienist"]
const DESK = ["owner", "front_desk", "office_manager"]

const settings = {
    "recall_months": 6, "perio_recall_months": 3, "recall_window_days": 30, "recall_max_calls": 3,
    "preauth_threshold": 1000, "preauth_followup_days": 14, "preauth_valid_days": 180,
    "major_down": 0.5, "lab_warn_days": 2, "noshow_flag": 2, "test_today": "2026-12-14",
}

const roles = [
    {"id": "owner", "label": "Owner dentist", "default": "all"},
    {"id": "dentist", "label": "Dentist"},
    {"id": "hygienist", "label": "Hygienist", "hide_types": ["money"]},
    {"id": "office_manager", "label": "Office manager"},
    {"id": "front_desk", "label": "Front desk"},
]
const users = [
    {"id": "jordan", "name": "Jordan Lee", "role": "front_desk"},
    {"id": "priya", "name": "Dr. Priya Raman", "role": "owner", "staff": "ST-1"},
    {"id": "marcus", "name": "Dr. Marcus Bell", "role": "dentist", "staff": "ST-2"},
    {"id": "tasha", "name": "Tasha Greene", "role": "hygienist", "staff": "ST-3"},
    {"id": "luis", "name": "Luis Ortega", "role": "hygienist", "staff": "ST-4"},
    {"id": "carmen", "name": "Carmen Diaz", "role": "office_manager"},
]

function acc(read: Json = true, create: Json = false, update: Json = false, delete_: Json = false, { hide, readonly }: { hide?: string[]; readonly?: string[] } = {}): Obj {
    const a: Obj = {"read": read, "create": create, "update": update, "delete": delete_};
    if (hide?.length) a["hide"] = hide;
    if (readonly?.length) a["readonly"] = readonly;
    return a;
}

const ALL = acc(true, true, true, false)
const READ = acc(true)

const entities: Obj[] = [];

entities.push({
    "id": "staff", "label": "Provider", "plural": "Providers", "prefix": "ST", "title": "name", "icon": "user", "group": "Setup",
    "subtitle": "label('kind')", "nav_roles": ["owner"],
    "fields": [{"id": "name", "required": true}, {"id": "kind", "type": "enum", "options": ["dentist", "hygienist"], "required": true}],
    "collections": [{"id": "appointments", "entity": "appointment", "via": "provider", "label": "Appointments", "columns": ["date", "start", "patient", "kind"]}],
    "access": Object.fromEntries(["dentist", "hygienist", "office_manager", "front_desk"].map((r) => [r, READ])),
})
entities.push({
    "id": "op", "label": "Operatory", "plural": "Operatories", "prefix": "OP", "title": "name", "hidden": true, "subtitle": "label('kind')",
    "fields": [{"id": "name", "required": true}, {"id": "kind", "type": "enum", "options": [{"id": "restorative", "label": "Restorative"}, {"id": "hygiene", "label": "Hygiene"}], "required": true}, {"id": "order", "type": "integer"}],
    "access": Object.fromEntries(["dentist", "hygienist", "office_manager", "front_desk"].map((r) => [r, READ])),
})
entities.push({
    "id": "plan", "label": "Insurance plan", "plural": "Insurance plans", "prefix": "INS", "title": "name", "icon": "shield", "group": "Setup",
    "subtitle": "concat(pct(preventive_pct), ' / ', pct(basic_pct), ' / ', pct(major_pct), ' · ', money(annual_max), ' max')",
    "nav_roles": ["owner", "office_manager"],
    "fields": [
        {"id": "name", "label": "Plan", "required": true, "unique": true},
        {"id": "carrier", "required": true},
        {"id": "preventive_pct", "label": "Preventive", "type": "percent", "required": true},
        {"id": "basic_pct", "label": "Basic", "type": "percent", "required": true},
        {"id": "major_pct", "label": "Major", "type": "percent", "required": true},
        {"id": "annual_max", "label": "Annual max", "type": "money", "required": true},
        {"id": "cleanings_per_year", "label": "Cleanings / year", "type": "integer", "default": 2},
        {"id": "notes", "type": "longtext"},
    ],
    "match": ["carrier"],
    "list": {"columns": ["name", "annual_max"], "sort": "name"},
    "access": {"office_manager": ALL, "front_desk": READ, "dentist": READ, "hygienist": READ},
})
entities.push({
    "id": "procedure", "label": "Procedure", "plural": "Fee schedule", "prefix": "PR", "title": "concat(code, ' ', name)", "icon": "doc", "group": "Setup",
    "subtitle": "label('category')", "match": ["code"], "nav_roles": ["owner", "office_manager"],
    "fields": [
        {"id": "code", "label": "Code", "required": true, "unique": true},
        {"id": "name", "required": true},
        {"id": "category", "type": "enum", "options": [{"id": "preventive", "label": "Preventive", "aliases": ["prev", "diagnostic"]}, {"id": "basic", "label": "Basic", "aliases": ["restorative", "basic restorative"]}, {"id": "major", "label": "Major", "aliases": ["prosth", "prosthodontic", "major restorative"]}], "required": true},
        {"id": "fee", "type": "money", "required": true},
        {"id": "needs_lab", "label": "Lab case", "type": "bool"},
    ],
    "list": {"columns": ["code", "category", "fee"], "sort": "code"},
    "access": {"office_manager": ALL, "front_desk": READ, "dentist": READ, "hygienist": READ},
})

// ---------------- patient ----------------
entities.push({
    "id": "patient", "label": "Patient", "plural": "Patients", "prefix": "PT", "title": "name", "icon": "user", "group": "Patients",
    "subtitle": "concat(if(plan, plan.name, 'Self-pay'), if(next_visit, concat(' · next ', fmt_date(next_visit)), if(recall_due, concat(' · recall ', fmt_date(recall_due)), '')))",
    "search": ["name", "phone", "email", "member_id"],
    "fields": [
        {"id": "name", "required": true, "section": "Patient"},
        {"id": "dob", "label": "Date of birth", "type": "date", "section": "Patient"},
        {"id": "phone", "type": "phone", "section": "Patient"},
        {"id": "email", "type": "email", "section": "Patient"},
        {"id": "medical_alert", "label": "Medical alert", "section": "Health", "help": "Allergies, blood thinners, conditions"},
        {"id": "premed", "label": "Premed before treatment", "type": "bool", "section": "Health"},
        {"id": "perio", "label": "Perio patient", "type": "bool", "section": "Health", "help": "Perio patients are on a 3-month recall"},
        {"id": "clinical_notes", "label": "Clinical notes", "type": "longtext", "section": "Health"},
        {"id": "plan", "label": "Insurance", "type": "ref", "ref": "plan", "section": "Insurance"},
        {"id": "member_id", "label": "Member ID", "section": "Insurance"},
        {"id": "benefits_used", "label": "Used this year", "type": "money", "section": "Insurance"},
        {"id": "remaining_max", "label": "Remaining max", "type": "money", "formula": "if(plan, max(plan.annual_max - coalesce(benefits_used, 0), 0), 0)", "section": "Insurance"},
        {"id": "balance", "label": "Balance owed", "type": "money", "section": "Insurance"},
        {"id": "last_hygiene", "label": "Last cleaning", "type": "date", "section": "Recall"},
        {"id": "recall_months", "label": "Recall every (months)", "type": "integer", "formula": "if(perio, settings.perio_recall_months, settings.recall_months)", "section": "Recall"},
        {"id": "recall_due", "label": "Recall due", "type": "date", "formula": "if(last_hygiene, add_months(last_hygiene, recall_months), null)", "section": "Recall"},
        {"id": "next_visit", "label": "Next visit", "type": "date", "formula": "min(appointments, date, date >= today() and status in " + LIVE + ")", "section": "Recall"},
        {"id": "recall_state", "label": "Recall", "type": "enum", "options": [{"id": "booked", "label": "Booked"}, {"id": "overdue", "label": "Overdue"}, {"id": "due", "label": "Due soon"}, {"id": "letter", "label": "Send letter"}, {"id": "ok", "label": "Not due"}],
         "formula": "if(next_visit, 'booked', recall_due == null, 'ok', days_until(recall_due) > settings.recall_window_days, 'ok', coalesce(recall_calls, 0) >= settings.recall_max_calls, 'letter', recall_due < today(), 'overdue', 'due')", "section": "Recall"},
        {"id": "recall_calls", "label": "Recall calls logged", "type": "integer", "readonly": true, "section": "Recall"},
        {"id": "last_call", "label": "Last recall call", "type": "date", "readonly": true, "section": "Recall"},
        {"id": "last_call_note", "label": "Call note", "readonly": true, "section": "Recall"},
        {"id": "no_shows", "label": "No-shows (12 mo)", "type": "integer", "formula": "count(appointments, status == 'no_show' and days_since(date) <= 365)", "section": "Recall"},
    ],
    "collections": [
        {"id": "appointments", "entity": "appointment", "via": "patient", "label": "Appointments", "columns": ["date", "start", "kind", "provider"]},
        {"id": "treatments", "entity": "treatment", "via": "patient", "label": "Treatment plans", "columns": ["fee_total", "patient_portion"]},
        {"id": "lab_cases", "entity": "lab_case", "via": "patient", "label": "Lab cases", "columns": ["kind", "lab", "due_back"]},
    ],
    "alerts": [
        {"id": "premed", "when": "premed", "message": "PREMED: confirm antibiotic taken before treatment", "tone": "bad", "roles": CLIN},
        {"id": "medical", "when": "not is_blank(medical_alert)", "message": "{{medical_alert}}", "tone": "warn", "roles": CLIN},
        {"id": "noshow", "when": "no_shows >= settings.noshow_flag", "message": "{{no_shows}} no-shows this year. Confirm by phone; book the last slot of the day.", "tone": "warn", "roles": DESK},
        {"id": "recall_overdue", "when": "recall_state == 'overdue'", "message": "Recall overdue since {{fmt_date(recall_due)}}, nothing booked", "tone": "warn", "roles": DESK},
        {"id": "letter", "when": "recall_state == 'letter'", "message": "{{recall_calls}} calls, no booking. Send the recall letter.", "tone": "info", "roles": DESK},
    ],
    "actions": [
        {"id": "log_call", "label": "Log recall call", "roles": DESK, "when": "recall_state in ['due', 'overdue']",
         "inputs": [{"id": "note", "label": "What happened", "type": "text", "field": "last_call_note", "required": true}],
         "set": {"recall_calls": "coalesce(recall_calls, 0) + 1", "last_call": "today()"}},
    ],
    "list": {"columns": ["name", "plan", "recall_state", "balance"], "sort": "name",
             "filters": [{"id": "recall", "label": "Recall list", "where": "recall_state in ['due', 'overdue']"},
                         {"id": "letter", "label": "Letters", "where": "recall_state == 'letter'"},
                         {"id": "perio", "label": "Perio", "where": "perio"},
                         {"id": "owes", "label": "Owes money", "where": "balance > 0"}]},
    "access": {
        "dentist": acc(true, true, true, false, { hide:["balance"] }),
        "hygienist": acc(true, false, true, false, { readonly:["name", "dob", "phone", "email", "plan", "member_id"] }),
        "office_manager": acc(true, true, true, false, { hide:["clinical_notes"] }),
        "front_desk": acc(true, true, true, false, { hide:["clinical_notes"], readonly:["perio", "premed", "medical_alert"] }),
    },
})

// ---------------- appointment ----------------
const kinds = [
    {"id": "cleaning", "label": "Cleaning", "color": "#2a9d8f", "aliases": ["prophy", "recall", "hyg", "adult prophy", "child prophy", "cleaning/exam"]},
    {"id": "perio_maint", "label": "Perio maintenance", "color": "#3a7d44", "aliases": ["perio", "perio maint", "pm", "srp"]},
    {"id": "new_patient", "label": "New patient", "color": "#6a4c93", "aliases": ["np", "new pt", "comp exam", "new"]},
    {"id": "filling", "label": "Filling", "color": "#1d6fb8", "aliases": ["fill", "resto", "composite", "mod", "do"]},
    {"id": "crown_prep", "label": "Crown prep", "color": "#d1495b", "aliases": ["prep", "cr prep", "crown"]},
    {"id": "crown_seat", "label": "Crown seat", "color": "#e9a23b", "aliases": ["seat", "cr seat", "deliver crown"]},
    {"id": "emergency", "label": "Emergency", "color": "#b5179e", "aliases": ["er", "emerg", "toothache", "limited"]},
]
entities.push({
    "id": "appointment", "label": "Appointment", "plural": "Schedule", "prefix": "AP", "title": "patient.name", "icon": "calendar", "group": "Schedule",
    "subtitle": "concat(fmt_date(date), ' · ', fmt_time(start), '–', fmt_time(end), ' · ', label('kind'), ' · ', op.name)",
    "schedule": {"date": "date", "start": "start", "end": "end", "lane": "op", "lane_order": "order", "tone_by": "kind", "hours": ["07:00", "17:00"]},
    "fields": [
        {"id": "patient", "type": "ref", "ref": "patient", "required": true, "section": "Visit"},
        {"id": "kind", "label": "Visit type", "type": "enum", "options": kinds, "required": true, "section": "Visit"},
        {"id": "date", "type": "date", "required": true, "section": "Visit"},
        {"id": "start", "label": "Starts", "type": "time", "required": true, "section": "Visit"},
        {"id": "minutes", "label": "Length (min)", "type": "integer", "section": "Visit", "min": 10,
         "default": "=if(kind == 'new_patient', 90, kind == 'crown_prep', 90, kind in ['crown_seat', 'emergency'], 30, 60)", "help": "Standard lengths fill in from the visit type"},
        {"id": "end", "label": "Ends", "type": "time", "formula": "add_minutes(start, minutes)", "section": "Visit"},
        {"id": "op", "label": "Chair", "type": "ref", "ref": "op", "required": true, "section": "Visit"},
        {"id": "provider", "type": "ref", "ref": "staff", "required": true, "section": "Visit"},
        {"id": "treatment", "label": "Treatment plan", "type": "ref", "ref": "treatment", "touch_parent": true, "section": "Visit"},
        {"id": "notes", "label": "Clinical notes", "type": "longtext", "section": "Visit"},
        {"id": "premed_confirmed", "label": "Premed confirmed", "type": "bool", "readonly": true, "section": "Visit"},
        {"id": "cancel_reason", "label": "Reason", "readonly": true, "section": "Visit"},
        {"id": "cleanings_before", "label": "Cleanings already this year", "type": "integer", "section": "Visit",
         "formula": "count(patient.appointments, kind in " + HYG + " and year(date) == year(parent.date) and status not in ['cancelled', 'no_show'] and id != parent.id)"},
    ],
    "collections": [
        {"id": "chair_clash", "entity": "appointment", "label": "Same chair, same time", "match": "op == parent.op and date == parent.date and start < parent.end and end > parent.start and status not in ['cancelled', 'no_show']", "columns": ["start", "end", "kind"]},
        {"id": "provider_clash", "entity": "appointment", "label": "Provider double-booked", "match": "provider == parent.provider and date == parent.date and start < parent.end and end > parent.start and status not in ['cancelled', 'no_show']", "columns": ["start", "end", "op"]},
        {"id": "lab_cases", "entity": "lab_case", "label": "Lab case", "match": "patient == parent.patient and status != 'seated' and parent.kind == 'crown_seat'", "columns": ["kind", "lab", "due_back"]},
    ],
    "workflow": {
        "field": "status",
        "states": [
            {"id": "scheduled", "label": "Scheduled", "tone": "neutral"},
            {"id": "confirmed", "label": "Confirmed", "tone": "info"},
            {"id": "checked_in", "label": "Here", "tone": "info"},
            {"id": "seated", "label": "In chair", "tone": "good"},
            {"id": "completed", "label": "Done", "tone": "done"},
            {"id": "no_show", "label": "No-show", "tone": "bad"},
            {"id": "cancelled", "label": "Cancelled", "tone": "bad"},
        ],
        "transitions": [
            {"id": "confirm", "label": "Confirm", "from": ["scheduled"], "to": "confirmed", "roles": DESK},
            {"id": "check_in", "label": "Check in", "from": ["scheduled", "confirmed"], "to": "checked_in", "roles": DESK,
             "guards": [{"check": "kind != 'crown_seat' or (count(lab_cases) > 0 and all(lab_cases, status == 'received'))", "message": "The crown isn't back from the lab yet. Don't seat the patient; reschedule."}]},
            {"id": "seat", "label": "Seat patient", "from": ["checked_in"], "to": "seated", "roles": CLIN,
             "guards": [{"check": "not patient.premed or premed_confirmed", "message": "Premed patient: confirm the antibiotic was taken first."}]},
            {"id": "complete", "label": "Finish visit", "from": ["seated"], "to": "completed", "roles": CLIN},
            {"id": "no_show", "label": "No-show", "from": ["scheduled", "confirmed"], "to": "no_show", "roles": DESK, "tone": "danger", "hidden_when": "days_until(date) > 0"},
            {"id": "cancel", "label": "Cancel", "from": ["scheduled", "confirmed"], "to": "cancelled", "roles": DESK, "tone": "danger",
             "inputs": [{"id": "reason", "label": "Why", "type": "text", "field": "cancel_reason", "required": true}]},
        ],
    },
    "actions": [
        {"id": "confirm_premed", "label": "Premed taken ✓", "roles": CLIN, "when": "patient.premed and not premed_confirmed and status in ['checked_in', 'confirmed', 'scheduled']", "set": {"premed_confirmed": "true"}},
    ],
    "rules": [
        {"id": "R1", "check": "count(chair_clash) == 0", "when": "status not in ['cancelled', 'no_show']", "field": "start",
         "message": "{{op.name}} is already booked then ({{fmt_time(first(chair_clash, true, start))}}–{{fmt_time(first(chair_clash, true, end))}}, {{first(chair_clash, true, patient.name)}})."},
        {"id": "R2", "check": "count(provider_clash) == 0", "when": "status not in ['cancelled', 'no_show']", "field": "provider",
         "message": "{{provider.name}} is already with {{first(provider_clash, true, patient.name)}} then."},
        {"id": "R3h", "check": "kind not in " + HYG + " or op.kind == 'hygiene'", "field": "op", "message": "Cleanings go in a hygiene chair (Op 3–5)."},
        {"id": "R3r", "check": "kind not in " + RESTO + " or op.kind == 'restorative'", "field": "op", "message": "Restorative work goes in Op 1 or Op 2."},
        {"id": "R3p", "check": "kind not in " + HYG + " or provider.kind == 'hygienist' or op.kind == 'hygiene'", "field": "provider", "message": "Cleanings are booked with a hygienist."},
        {"id": "R7", "on": ["create"], "severity": "warning", "when": "kind in " + HYG + " and patient.plan != null", "check": "cleanings_before < coalesce(patient.plan.cleanings_per_year, 2)",
         "message": "3rd cleaning this year: {{patient.plan.name}} covers {{coalesce(patient.plan.cleanings_per_year, 2)}}. Patient pays for this one."},
        {"id": "R16", "on": ["create"], "severity": "warning", "check": "patient.no_shows < settings.noshow_flag",
         "message": "{{patient.no_shows}} no-shows this year. Confirm by phone and use the last slot of the day."},
        {"id": "R9", "on": ["create"], "when": "treatment != null", "check": "treatment.ready_to_schedule",
         "message": "Can't book {{treatment.title_text}} yet: {{treatment.blocker}}"},
        {"id": "R12", "when": "kind == 'crown_seat' and status not in ['cancelled', 'no_show', 'completed']", "check": "all(lab_cases, due_back == null or parent.date >= due_back)",
         "message": "Too early: the lab has the crown until {{fmt_date(first(lab_cases, true, due_back))}}."},
    ],
    "alerts": [
        {"id": "premed", "when": "patient.premed and not premed_confirmed and status not in ['completed', 'cancelled', 'no_show']", "message": "PREMED: confirm antibiotic before seating", "tone": "bad", "roles": CLIN},
        {"id": "medical", "when": "not is_blank(patient.medical_alert) and status not in ['completed', 'cancelled', 'no_show']", "message": "{{patient.medical_alert}}", "tone": "warn", "roles": CLIN},
        {"id": "clash", "when": "count(chair_clash) > 0 and status not in ['cancelled', 'no_show']", "message": "Double-booked: {{op.name}} also has {{first(chair_clash, true, patient.name)}} at {{fmt_time(first(chair_clash, true, start))}}", "tone": "bad"},
        {"id": "lab_missing", "when": "kind == 'crown_seat' and status in ['scheduled', 'confirmed'] and not all(lab_cases, status == 'received')", "message": "Crown not back from the lab yet (due {{fmt_date(first(lab_cases, true, due_back))}})", "tone": "warn"},
        {"id": "third_cleaning", "when": "kind in " + HYG + " and patient.plan != null and cleanings_before >= coalesce(patient.plan.cleanings_per_year, 2) and status not in ['completed', 'cancelled']", "message": "3rd cleaning this year: not covered", "tone": "info", "roles": DESK},
        {"id": "noshow", "when": "patient.no_shows >= settings.noshow_flag and status in ['scheduled', 'confirmed']", "message": "{{patient.no_shows}} no-shows this year: confirm by phone", "tone": "warn", "roles": DESK},
    ],
    "automations": [
        {"id": "recall_reset", "label": "Cleaning done resets recall", "on": "transition:complete", "when": "kind in " + HYG,
         "do": [{"update_related": {"path": "patient", "set": {"last_hygiene": "parent.date", "recall_calls": "0"}}}]},
        {"id": "premed_note", "label": "Premed heads-up", "on": "transition:check_in", "when": "patient.premed and not premed_confirmed",
         "do": [{"notify": {"to_role": "hygienist", "message": "{{patient.name}} is here and is PREMED. Confirm before seating.", "tone": "bad"}}]},
    ],
    "list": {"columns": ["date", "start", "kind", "op", "provider"], "sort": "date",
             "filters": [{"id": "today", "label": "Today", "where": "date == today()"},
                         {"id": "tomorrow", "label": "Tomorrow", "where": "days_until(date) == 1"},
                         {"id": "unconfirmed", "label": "Unconfirmed", "where": "status == 'scheduled' and days_until(date) >= 0 and days_until(date) <= 2"}]},
    "access": {
        "dentist": acc(true, true, true),
        "hygienist": acc(true, false, true),
        "office_manager": acc(true, true, true, false, { hide:["notes"] }),
        "front_desk": acc(true, true, true, false, { hide:["notes"] }),
    },
})

// ---------------- treatment plan ----------------
entities.push({
    "id": "treatment", "label": "Treatment plan", "plural": "Treatment", "prefix": "TX", "title": "patient.name", "icon": "clipboard", "group": "Treatment",
    "subtitle": "concat(title_text, ' · ', money(fee_total))",
    "match": ["ref_no"],
    "fields": [
        {"id": "ref_no", "label": "Plan #", "readonly": true, "section": "Plan"},
        {"id": "patient", "type": "ref", "ref": "patient", "required": true, "section": "Plan"},
        {"id": "dentist", "type": "ref", "ref": "staff", "required": true, "section": "Plan"},
        {"id": "presented_on", "label": "Presented", "type": "date", "readonly": true, "section": "Plan"},
        {"id": "title_text", "label": "Work", "formula": "coalesce(first(lines, procedure.needs_lab, procedure.name), first(lines, procedure.category == 'major', procedure.name), first(lines, true, procedure.name), 'No procedures yet')", "section": "Plan"},
        {"id": "fee_total", "label": "Fee", "type": "money", "formula": "sum(lines, fee)", "section": "Estimate"},
        {"id": "ins_raw", "label": "Coverage before max", "type": "money", "formula": "sum(lines, ins_raw)", "section": "Estimate"},
        {"id": "ins_estimate", "label": "Insurance pays (est.)", "type": "money", "formula": "if(patient.plan, min(ins_raw, patient.remaining_max), 0)", "section": "Estimate"},
        {"id": "capped", "label": "Hit annual max", "type": "bool", "formula": "patient.plan != null and ins_raw > patient.remaining_max", "section": "Estimate"},
        {"id": "patient_portion", "label": "Patient pays", "type": "money", "formula": "fee_total - ins_estimate", "section": "Estimate"},
        {"id": "has_major", "label": "Has major work", "type": "bool", "formula": "any(lines, procedure.category == 'major')", "section": "Insurance"},
        {"id": "needs_preauth", "label": "Needs preauth", "type": "bool", "formula": "patient.plan != null and (has_major or fee_total > settings.preauth_threshold)", "section": "Insurance"},
        {"id": "preauth_status", "label": "Preauth", "formula": "last(preauths, true, status)", "section": "Insurance"},
        {"id": "self_pay_signed", "label": "Signed to go ahead without preauth", "type": "bool", "readonly": true, "section": "Insurance"},
        {"id": "deposit_due", "label": "Due before work starts", "type": "money", "formula": "if(has_major, round(patient_portion * settings.major_down, 2), 0)", "section": "Estimate"},
        {"id": "deposit_paid", "label": "Paid toward it", "type": "money", "readonly": true, "section": "Estimate"},
        {"id": "preauth_ok", "type": "bool", "formula": "not needs_preauth or preauth_status == 'approved' or self_pay_signed", "section": "Insurance"},
        {"id": "deposit_ok", "type": "bool", "formula": "deposit_due <= 0 or coalesce(deposit_paid, 0) >= deposit_due - 0.005", "section": "Estimate"},
        {"id": "ready_to_schedule", "label": "Ready to book", "type": "bool", "formula": "status in ['accepted', 'scheduled'] and preauth_ok and deposit_ok", "section": "Plan"},
        {"id": "blocker", "label": "Waiting on", "section": "Plan",
         "formula": "if(status in ['draft', 'presented'], 'waiting on the patient to sign', not preauth_ok, if(preauth_status == 'submitted', concat('preauth sent to ', patient.plan.carrier, ', no answer yet'), preauth_status == 'denied', 'preauth denied', concat('needs a preauth to ', patient.plan.carrier)), not deposit_ok, concat(money(deposit_due - coalesce(deposit_paid, 0)), ' down payment'), '')"},
        {"id": "decline_reason", "label": "Reason", "readonly": true, "section": "Plan"},
    ],
    "collections": [
        {"id": "lines", "entity": "tx_line", "via": "treatment", "label": "Procedures", "columns": ["procedure", "tooth", "fee", "ins_raw"]},
        {"id": "preauths", "entity": "preauth", "via": "treatment", "label": "Preauthorization", "columns": ["submitted_on", "approved_amount"]},
        {"id": "appointments", "entity": "appointment", "via": "treatment", "label": "Visits", "columns": ["date", "start", "kind"]},
    ],
    "workflow": {
        "field": "status",
        "states": [
            {"id": "draft", "label": "Draft", "tone": "neutral"},
            {"id": "presented", "label": "Presented", "tone": "info"},
            {"id": "accepted", "label": "Accepted", "tone": "warn"},
            {"id": "scheduled", "label": "Scheduled", "tone": "good"},
            {"id": "completed", "label": "Completed", "tone": "done"},
            {"id": "declined", "label": "Declined", "tone": "bad"},
        ],
        "transitions": [
            {"id": "present", "label": "Present to patient", "from": ["draft"], "to": "presented", "roles": ["owner", "dentist"], "set": {"presented_on": "today()"},
             "guards": [{"check": "count(lines) > 0", "message": "Add at least one procedure."}]},
            {"id": "accept", "label": "Patient signed", "from": ["presented"], "to": "accepted", "roles": ["owner", "dentist", "office_manager", "front_desk"]},
            {"id": "mark_scheduled", "label": "Mark scheduled", "from": ["accepted"], "to": "scheduled", "roles": ["owner"], "hidden_when": "true"},
            {"id": "complete", "label": "Mark complete", "from": ["scheduled"], "to": "completed", "roles": ["owner", "dentist"]},
            {"id": "decline", "label": "Patient declined", "from": ["presented", "accepted"], "to": "declined", "roles": ["owner", "dentist", "office_manager", "front_desk"], "tone": "danger",
             "inputs": [{"id": "reason", "label": "Why", "type": "text", "field": "decline_reason", "required": true}]},
        ],
    },
    "actions": [
        {"id": "request_preauth", "label": "Start preauth", "roles": ["owner", "office_manager"], "when": "needs_preauth and count(preauths) == 0 and status in ['presented', 'accepted']",
         "effects": [{"create": {"entity": "preauth", "values": {"treatment": "id"}}}]},
        {"id": "take_deposit", "label": "Take down payment", "roles": ["owner", "office_manager", "front_desk"], "when": "status == 'accepted' and not deposit_ok",
         "inputs": [{"id": "amount", "label": "Amount received", "type": "money", "required": true, "suggest": "deposit_due - coalesce(deposit_paid, 0)"}],
         "set": {"deposit_paid": "coalesce(deposit_paid, 0) + input.amount"}},
        {"id": "self_pay", "label": "Patient signs: go ahead without preauth", "roles": ["owner", "office_manager", "front_desk"],
         "when": "needs_preauth and preauth_status != 'approved' and not self_pay_signed and status == 'accepted'", "set": {"self_pay_signed": "true"}},
    ],
    "alerts": [
        {"id": "blocked", "when": "status == 'accepted' and not ready_to_schedule", "message": "Can't book yet: {{blocker}}", "tone": "warn"},
        {"id": "ready", "when": "status == 'accepted' and ready_to_schedule", "message": "Ready to book. Accepted {{days_since(presented_on)}} days ago, nothing on the schedule.", "tone": "bad"},
        {"id": "capped", "when": "capped and status in ['draft', 'presented', 'accepted']", "message": "Insurance max nearly used up: only {{money(patient.remaining_max)}} left this year. Max resets Jan 1.", "tone": "info"},
    ],
    "automations": [
        {"id": "booked", "label": "First visit booked", "on": "change", "when": "status == 'accepted' and count(appointments, status not in ['cancelled', 'no_show']) > 0", "do": [{"transition": "mark_scheduled"}]},
    ],
    "list": {"columns": ["patient", "dentist", "fee_total", "status"], "sort": "presented_on desc",
             "filters": [{"id": "unscheduled", "label": "Accepted, not booked", "where": "status == 'accepted'"},
                         {"id": "open", "label": "To present", "where": "status in ['draft', 'presented']"},
                         {"id": "booked", "label": "Scheduled", "where": "status == 'scheduled'"}]},
    "access": {
        "dentist": acc(true, true, true),
        "hygienist": acc(true),
        "office_manager": acc(true, true, true),
        "front_desk": acc(true, false, false),
    },
})
entities.push({
    "id": "tx_line", "label": "Procedure", "plural": "Procedures", "prefix": "TL", "hidden": true,
    "title": "concat(procedure.code, ' ', procedure.name, if(tooth, concat(' #', tooth), ''))",
    "fields": [
        {"id": "treatment", "label": "Plan", "type": "ref", "ref": "treatment", "required": true, "touch_parent": true, "on_delete": "cascade"},
        {"id": "procedure", "type": "ref", "ref": "procedure", "required": true},
        {"id": "tooth", "label": "Tooth"},
        {"id": "fee", "type": "money", "default": "=procedure.fee", "help": "From the fee schedule"},
        {"id": "category", "formula": "if(procedure.category == 'major', 'Major', procedure.category == 'basic', 'Basic', 'Preventive')"},
        {"id": "cov_pct", "label": "Covered", "type": "percent", "formula": "if(treatment.patient.plan == null, 0, procedure.category == 'preventive', treatment.patient.plan.preventive_pct, procedure.category == 'basic', treatment.patient.plan.basic_pct, treatment.patient.plan.major_pct)"},
        {"id": "ins_raw", "label": "Ins. est.", "type": "money", "formula": "fee * cov_pct"},
        {"id": "pt_raw", "label": "Patient est.", "type": "money", "formula": "fee - ins_raw"},
    ],
    "access": {"dentist": ALL, "office_manager": ALL, "hygienist": READ, "front_desk": READ},
})

entities.push({
    "id": "preauth", "label": "Preauth", "plural": "Preauths", "prefix": "PA", "title": "treatment.patient.name", "icon": "shield", "group": "Treatment",
    "subtitle": "concat(treatment.patient.plan.carrier, ' · ', money(amount), if(submitted_on, concat(' · sent ', fmt_date(submitted_on)), ''))",
    "fields": [
        {"id": "treatment", "label": "Treatment plan", "type": "ref", "ref": "treatment", "required": true, "touch_parent": true},
        {"id": "carrier", "formula": "treatment.patient.plan.carrier"},
        {"id": "amount", "label": "Fee submitted", "type": "money", "formula": "treatment.fee_total"},
        {"id": "submitted_on", "label": "Sent", "type": "date", "readonly": true},
        {"id": "waiting_days", "label": "Days waiting", "type": "integer", "formula": "if(status == 'submitted', days_since(submitted_on), null)"},
        {"id": "approved_amount", "label": "Carrier will pay", "type": "money", "readonly": true},
        {"id": "decided_on", "label": "Answer received", "type": "date", "readonly": true},
        {"id": "expires", "label": "Good until", "type": "date", "formula": "if(status == 'approved' and decided_on, decided_on + settings.preauth_valid_days, null)"},
        {"id": "carrier_ref", "label": "Carrier reference #"},
        {"id": "notes", "type": "longtext"},
    ],
    "workflow": {
        "field": "status",
        "states": [{"id": "to_submit", "label": "To send", "tone": "neutral"}, {"id": "submitted", "label": "Waiting on carrier", "tone": "warn"}, {"id": "approved", "label": "Approved", "tone": "good"}, {"id": "denied", "label": "Denied", "tone": "bad"}],
        "transitions": [
            {"id": "submit", "label": "Sent to carrier", "from": ["to_submit"], "to": "submitted", "roles": ["owner", "office_manager"], "set": {"submitted_on": "today()"}},
            {"id": "approve", "label": "Approved", "from": ["submitted"], "to": "approved", "roles": ["owner", "office_manager"], "set": {"decided_on": "today()"},
             "inputs": [{"id": "amount", "label": "Carrier will pay", "type": "money", "field": "approved_amount", "required": true, "suggest": "treatment.ins_estimate"}]},
            {"id": "deny", "label": "Denied", "from": ["submitted"], "to": "denied", "roles": ["owner", "office_manager"], "tone": "danger", "set": {"decided_on": "today()"},
             "inputs": [{"id": "why", "label": "Carrier's reason", "type": "text", "field": "notes", "required": true}]},
            {"id": "resubmit", "label": "Resubmit", "from": ["denied"], "to": "submitted", "roles": ["owner", "office_manager"], "set": {"submitted_on": "today()"}},
        ],
    },
    "alerts": [
        {"id": "chase", "when": "status == 'submitted' and waiting_days >= settings.preauth_followup_days", "message": "{{waiting_days}} days, no answer. Call {{carrier}}.", "tone": "bad"},
        {"id": "expired", "when": "expires != null and expires < today()", "message": "Approval expired {{fmt_date(expires)}}. Resubmit before treatment.", "tone": "warn"},
    ],
    "automations": [
        {"id": "followup", "label": "14-day preauth chase", "on": "daily", "when": "status == 'submitted' and days_since(submitted_on) >= settings.preauth_followup_days",
         "do": [{"notify": {"to_role": "office_manager", "message": "No answer from {{carrier}} in {{days_since(submitted_on)}} days on {{treatment.patient.name}}'s preauth. Call them.", "tone": "bad"}}]},
    ],
    "list": {"columns": ["carrier", "amount", "status"], "sort": "submitted_on",
             "filters": [{"id": "waiting", "label": "Waiting", "where": "status == 'submitted'"}, {"id": "to_send", "label": "To send", "where": "status == 'to_submit'"}]},
    "nav_roles": ["owner", "office_manager"],
    "access": {"office_manager": ALL, "dentist": READ, "front_desk": READ},
})

entities.push({
    "id": "lab", "label": "Lab", "prefix": "LAB", "title": "name", "hidden": true,
    "fields": [{"id": "name", "required": true}, {"id": "turnaround_days", "label": "Turnaround (days)", "type": "integer", "required": true}, {"id": "phone", "type": "phone"}],
    "access": Object.fromEntries(["dentist", "hygienist", "office_manager", "front_desk"].map((r) => [r, READ])),
})
entities.push({
    "id": "lab_case", "label": "Lab case", "plural": "Lab cases", "prefix": "LC", "title": "patient.name", "icon": "flask", "group": "Lab",
    "subtitle": "concat(label('kind'), if(tooth, concat(' #', tooth), ''), ' · ', lab.name, if(due_back, concat(' · due ', fmt_date(due_back)), ''))",
    "fields": [
        {"id": "patient", "type": "ref", "ref": "patient", "required": true},
        {"id": "kind", "label": "Case", "type": "enum", "options": [{"id": "crown", "label": "Crown", "aliases": ["pfm", "zirconia", "emax", "e.max", "cr"]}, {"id": "bridge", "label": "Bridge", "aliases": ["br", "3-unit"]}, {"id": "night_guard", "label": "Night guard", "aliases": ["ng", "guard", "occlusal guard"]}, {"id": "denture", "label": "Denture", "aliases": ["partial", "flipper"]}], "required": true},
        {"id": "tooth"},
        {"id": "shade"},
        {"id": "lab", "type": "ref", "ref": "lab", "required": true},
        {"id": "sent_on", "label": "Sent", "type": "date"},
        {"id": "due_back", "label": "Due back", "type": "date", "formula": "if(sent_on, sent_on + lab.turnaround_days, null)"},
        {"id": "seat_appt", "label": "Seat appointment", "type": "ref", "ref": "appointment", "formula": "first(patient.appointments, kind == 'crown_seat' and status in " + LIVE + ", id)"},
        {"id": "seat_date", "label": "Seat date", "type": "date", "formula": "seat_appt.date"},
        {"id": "remake_reason", "label": "Remake reason", "readonly": true},
    ],
    "workflow": {
        "field": "status",
        "states": [{"id": "to_send", "label": "To send", "tone": "neutral"}, {"id": "sent", "label": "At the lab", "tone": "warn"}, {"id": "received", "label": "Back", "tone": "good"}, {"id": "seated", "label": "Seated", "tone": "done"}],
        "transitions": [
            {"id": "send", "label": "Sent to lab", "from": ["to_send"], "to": "sent", "roles": ["owner", "dentist", "front_desk", "office_manager"], "set": {"sent_on": "today()"}},
            {"id": "receive", "label": "Case is back", "from": ["sent"], "to": "received", "roles": ["owner", "dentist", "front_desk", "office_manager", "hygienist"]},
            {"id": "remake", "label": "Send back for remake", "from": ["received"], "to": "sent", "roles": ["owner", "dentist"], "tone": "danger", "set": {"sent_on": "today()"},
             "inputs": [{"id": "why", "label": "What's wrong", "type": "text", "field": "remake_reason", "required": true}]},
            {"id": "seat", "label": "Seated", "from": ["received"], "to": "seated", "roles": ["owner", "dentist"]},
        ],
    },
    "alerts": [
        {"id": "late", "when": "status == 'sent' and due_back < today()", "message": "Late: was due {{fmt_date(due_back)}}. Call {{lab.name}}.", "tone": "bad"},
        {"id": "tight", "when": "status == 'sent' and seat_appt != null and due_back != null and days_between(due_back, seat_date) < settings.lab_warn_days and due_back >= today()", "message": "Cutting it close: due back {{fmt_date(due_back)}}, seat is {{fmt_date(seat_date)}}.", "tone": "warn"},
        {"id": "no_seat", "when": "status == 'received' and seat_appt == null", "message": "Crown is back but no seat appointment is booked.", "tone": "warn"},
    ],
    "list": {"columns": ["kind", "lab", "due_back", "status"], "sort": "due_back",
             "filters": [{"id": "out", "label": "At the lab", "where": "status == 'sent'"}, {"id": "back", "label": "Back, not seated", "where": "status == 'received'"}]},
    "access": {"dentist": ALL, "office_manager": ALL, "front_desk": acc(true, true, true), "hygienist": acc(true, false, true)},
})

const documents = [
    {"id": "estimate", "label": "Treatment estimate", "entity": "treatment", "roles": ["owner", "dentist", "office_manager", "front_desk"],
     "template": "<header><h1>Linden Family Dental</h1><p>Treatment estimate</p></header>"
      + "<h2>{{patient.name}}</h2><p class='meta'>Plan {{coalesce(ref_no, id)}} · {{dentist.name}} · {{fmt_date(coalesce(presented_on, today()))}} · {{if(patient.plan, patient.plan.name, 'Self-pay')}}</p>"
      + "<table><tr><th>Procedure</th><th>Fee</th><th>Ins. est.</th><th>You</th></tr>"
      + "{{#each lines}}<tr><td>{{procedure.code}} {{procedure.name}}{{#if tooth}} #{{tooth}}{{/if}}</td><td>{{money(fee)}}</td><td>{{money(ins_raw)}}</td><td>{{money(pt_raw)}}</td></tr>{{/each}}"
      + "<tr class='sub'><td>Total</td><td>{{money(fee_total)}}</td><td>{{money(ins_raw)}}</td><td>{{money(fee_total - ins_raw)}}</td></tr>"
      + "{{#if capped}}<tr><td colspan='3'>Insurance stops at your remaining annual max</td><td>{{money(patient.remaining_max)}}</td></tr>{{/if}}"
      + "<tr class='tot'><td colspan='2'>Insurance pays (est.)</td><td colspan='2'>{{money(ins_estimate)}}</td></tr>"
      + "<tr class='tot'><td colspan='2'>You pay (est.)</td><td colspan='2'>{{money(patient_portion)}}</td></tr></table>"
      + "{{#if deposit_due > 0}}<p><b>Before we start:</b> 50% of your portion, {{money(deposit_due)}}, is due at the first visit.</p>{{/if}}"
      + "{{#if needs_preauth}}<p>We'll ask {{patient.plan.carrier}} to pre-approve this. If you choose to go ahead before they answer, you're responsible for the full estimate.</p>{{/if}}"
      + "<p>This is an estimate. Your insurance decides what it pays when the claim is filed.</p><p class='sig'>Patient signature ____________________ Date ________</p>"},
    {"id": "preauth_summary", "label": "Preauth summary", "entity": "preauth", "roles": ["owner", "office_manager"],
     "template": "<header><h1>Linden Family Dental</h1><p>Predetermination request</p></header><h2>{{treatment.patient.name}}</h2>"
      + "<p class='meta'>{{carrier}} · Member {{treatment.patient.member_id}} · DOB {{fmt_date(treatment.patient.dob)}}</p>"
      + "<table><tr><th>Code</th><th>Tooth</th><th>Fee</th></tr>{{#each treatment.lines}}<tr><td>{{procedure.code}} {{procedure.name}}</td><td>{{tooth}}</td><td>{{money(fee)}}</td></tr>{{/each}}"
      + "<tr class='tot'><td colspan='2'>Total submitted</td><td>{{money(amount)}}</td></tr></table><p>Treating dentist: {{treatment.dentist.name}}. X-rays and narrative attached in the carrier portal.</p>"},
    {"id": "recall_letter", "label": "Recall letter", "entity": "patient", "roles": ["owner", "front_desk", "office_manager"], "when": "recall_state in ['letter', 'overdue']",
     "template": "<header><h1>Linden Family Dental</h1><p>We miss you</p></header><p>Dear {{name}},</p>"
      + "<p>Your next cleaning was due {{fmt_date(recall_due)}}{{#if perio}} (every 3 months for your gum health){{/if}}. We tried to reach you by phone and would love to get you back on the schedule.</p>"
      + "<p>Call us or reply to this letter and we'll find a time that works.</p><p>Linden Family Dental</p>"},
]

const dashboards = [
    {"id": "desk", "label": "Today", "roles": ["front_desk"], "widgets": [
        {"id": "unconf", "type": "metric", "label": "Unconfirmed tomorrow", "entity": "appointment", "where": "days_until(date) == 1 and status == 'scheduled'", "value": "count(rows)", "alert_when": "value > 0"},
        {"id": "recall", "type": "metric", "label": "Recall calls to make", "entity": "patient", "where": "recall_state in ['due', 'overdue']", "value": "count(rows)"},
        {"id": "today_n", "type": "metric", "label": "Patients today", "entity": "appointment", "where": "date == today() and status not in ['cancelled']", "value": "count(rows)"},
        {"id": "sched", "type": "schedule", "label": "Today by chair", "entity": "appointment"},
        {"id": "confirm", "type": "queue", "label": "Confirm for tomorrow", "entity": "appointment", "where": "days_until(date) == 1 and status == 'scheduled'", "sort": "start", "columns": ["start", "kind"], "actions": ["confirm"], "limit": 6},
        {"id": "recalls", "type": "queue", "label": "Recall list", "entity": "patient", "where": "recall_state in ['due', 'overdue']", "sort": "recall_due", "columns": ["recall_due", "phone"], "actions": ["log_call"], "limit": 6},
    ]},
    {"id": "hyg", "label": "My day", "roles": ["hygienist"], "widgets": [
        {"id": "mine", "type": "metric", "label": "My patients today", "entity": "appointment", "where": "date == today() and provider == user.staff and status != 'cancelled'", "value": "count(rows)"},
        {"id": "premed", "type": "metric", "label": "Premed today", "entity": "appointment", "where": "date == today() and provider == user.staff and patient.premed and status not in ['cancelled', 'completed']", "value": "count(rows)", "alert_when": "value > 0"},
        {"id": "perio", "type": "metric", "label": "Perio patients", "entity": "appointment", "where": "date == today() and provider == user.staff and patient.perio", "value": "count(rows)"},
        {"id": "sched", "type": "schedule", "label": "My chair today", "entity": "appointment", "where": "provider == user.staff", "only_used_lanes": true},
        {"id": "next", "type": "queue", "label": "Up next", "entity": "appointment", "where": "date == today() and provider == user.staff and status in ['scheduled', 'confirmed', 'checked_in', 'seated']", "sort": "start", "columns": ["start", "kind"], "actions": ["confirm_premed", "seat", "complete"], "limit": 5},
    ]},
    {"id": "doc", "label": "Today", "roles": ["dentist"], "widgets": [
        {"id": "mine", "type": "metric", "label": "My patients today", "entity": "appointment", "where": "date == today() and provider == user.staff and status != 'cancelled'", "value": "count(rows)"},
        {"id": "present", "type": "metric", "label": "Plans to present", "entity": "treatment", "where": "status == 'draft' and dentist == user.staff", "value": "count(rows)"},
        {"id": "labs", "type": "metric", "label": "Crowns at the lab", "entity": "lab_case", "where": "status == 'sent'", "value": "count(rows)"},
        {"id": "sched", "type": "schedule", "label": "My chairs today", "entity": "appointment", "where": "provider == user.staff", "only_used_lanes": true},
        {"id": "labq", "type": "queue", "label": "Lab cases to watch", "entity": "lab_case", "where": "status in ['sent', 'received'] and seat_appt != null", "sort": "due_back", "columns": ["due_back", "lab"], "actions": ["receive"], "limit": 5},
    ]},
    {"id": "om", "label": "Today", "roles": ["office_manager"], "widgets": [
        {"id": "unsched", "type": "metric", "label": "Sold, not booked", "entity": "treatment", "where": "status == 'accepted'", "value": "sum(rows, fee_total)", "format": "money", "alert_when": "value > 0"},
        {"id": "pa_wait", "type": "metric", "label": "Preauths waiting", "entity": "preauth", "where": "status == 'submitted'", "value": "count(rows)"},
        {"id": "pa_late", "type": "metric", "label": "Past 14 days", "entity": "preauth", "where": "status == 'submitted' and waiting_days >= settings.preauth_followup_days", "value": "count(rows)", "alert_when": "value > 0"},
        {"id": "chase", "type": "queue", "label": "Preauths to chase", "entity": "preauth", "where": "status in ['submitted', 'to_submit']", "sort": "submitted_on", "columns": ["carrier", "amount"], "actions": ["submit"], "limit": 6},
        {"id": "accepted", "type": "queue", "label": "Accepted, not booked", "entity": "treatment", "where": "status == 'accepted'", "sort": "presented_on", "columns": ["fee_total"], "actions": ["request_preauth", "take_deposit"], "limit": 8},
    ]},
    {"id": "owner", "label": "Today", "roles": ["owner"], "widgets": [
        {"id": "unsched", "type": "metric", "label": "Sold, never delivered", "entity": "treatment", "where": "status == 'accepted'", "value": "sum(rows, fee_total)", "format": "money", "alert_when": "value > 0"},
        {"id": "recall", "type": "metric", "label": "Recall overdue", "entity": "patient", "where": "recall_state in ['overdue', 'letter']", "value": "count(rows)"},
        {"id": "today", "type": "metric", "label": "Patients today", "entity": "appointment", "where": "date == today() and status != 'cancelled'", "value": "count(rows)"},
        {"id": "sched", "type": "schedule", "label": "Today by chair", "entity": "appointment"},
        {"id": "by_dentist", "type": "bar", "label": "Accepted treatment by dentist", "entity": "treatment", "where": "status in ['accepted', 'scheduled', 'completed']", "group": "dentist", "value": "sum(rows, fee_total)", "format": "money"},
        {"id": "attn", "type": "queue", "label": "Accepted, not booked", "entity": "treatment", "where": "status == 'accepted'", "sort": "fee_total desc", "columns": ["fee_total"], "limit": 5},
    ]},
]

const imports = [
    {"id": "patients", "label": "Patient list (old software export)", "entity": "patient", "file": "patients.csv", "key": ["name"],
     "columns": {"name": {"from": ["Patient Name"], "person": true}, "dob": ["Birthdate"], "phone": ["Home/Cell"], "email": ["E-Mail"], "plan": {"from": ["Primary Ins"], "map": {"Self Pay": "", "self-pay": "", "cash": ""}}, "member_id": ["Subscriber ID"],
                 "benefits_used": ["Ins Used YTD"], "balance": ["Pat Bal"], "last_hygiene": ["Last Prophy"], "perio": ["Perio?"], "premed": ["Premed"], "medical_alert": ["Med Alert"]}},
    {"id": "schedule", "label": "Appointment book (old software export)", "entity": "appointment", "file": "appointments.csv",
     "columns": {"patient": ["Patient"], "date": ["Appt Date"], "start": ["Time"], "minutes": ["Len"], "op": ["Op"], "provider": ["Prov"], "kind": ["Reason"],
                 "status": {"from": ["Status"], "map": {"Conf": "confirmed", "Unconf": "scheduled", "Complete": "completed", "Broken": "no_show", "Cxl": "cancelled", "Seated": "seated", "Here": "checked_in"}}}},
    {"id": "plans", "label": "Open treatment plans", "entity": "treatment", "file": "treatment_plans.csv", "key": ["ref_no"],
     "columns": {"ref_no": ["Plan #"], "patient": ["Patient"], "dentist": ["Dr"], "presented_on": ["Presented"], "status": {"from": ["Stage"], "map": {"Proposed": "draft", "Presented": "presented", "Accepted": "accepted", "Sched": "scheduled"}}}},
    {"id": "lines", "label": "Treatment plan procedures", "entity": "tx_line", "file": "treatment_lines.csv",
     "columns": {"treatment": ["Plan #"], "procedure": ["Code"], "tooth": ["Th"], "fee": ["Fee"]}},
    {"id": "preauths", "label": "Carmen's preauth tracker", "entity": "preauth", "file": "preauth_tracker.csv", "year": 2026,
     "columns": {"treatment": ["Plan"], "submitted_on": ["Sent"], "approved_amount": ["Approved $"], "decided_on": ["Answer"], "carrier_ref": ["Ref #"], "notes": ["Notes"],
                 "status": {"from": ["Status"], "map": {"pending": "submitted", "waiting": "submitted", "approved": "approved", "ok": "approved", "denied": "denied", "not sent": "to_submit"}}}},
    {"id": "labs", "label": "Lab log binder", "entity": "lab_case", "file": "lab_log.csv", "year": 2026,
     "columns": {"patient": ["Pt"], "kind": ["Item"], "tooth": ["Tooth"], "shade": ["Shade"], "lab": ["Lab"], "sent_on": ["Sent"],
                 "status": {"from": ["Back?"], "map": {"yes": "received", "y": "received", "no": "sent", "": "sent", "seated": "seated", "not sent": "to_send"}}}},
]

const seed: Record<string, Obj[]> = {
    "staff": [{"id": "ST-1", "name": "Dr. Priya Raman", "kind": "dentist"}, {"id": "ST-2", "name": "Dr. Marcus Bell", "kind": "dentist"},
              {"id": "ST-3", "name": "Tasha Greene", "kind": "hygienist"}, {"id": "ST-4", "name": "Luis Ortega", "kind": "hygienist"}],
    "op": [{"id": "OP-1", "name": "Op 1", "kind": "restorative", "order": 1}, {"id": "OP-2", "name": "Op 2", "kind": "restorative", "order": 2},
           {"id": "OP-3", "name": "Op 3", "kind": "hygiene", "order": 3}, {"id": "OP-4", "name": "Op 4", "kind": "hygiene", "order": 4}, {"id": "OP-5", "name": "Op 5", "kind": "hygiene", "order": 5}],
    "lab": [{"id": "LAB-1", "name": "Bayshore Dental Lab", "turnaround_days": 10, "phone": "(407) 555-0142"}, {"id": "LAB-2", "name": "Precision Ceramics", "turnaround_days": 14, "phone": "(407) 555-0177"}],
    "plan": [
        {"id": "INS-1", "name": "Sunbelt Dental PPO", "carrier": "Sunbelt Dental", "preventive_pct": 1, "basic_pct": 0.8, "major_pct": 0.5, "annual_max": 1500, "cleanings_per_year": 2},
        {"id": "INS-2", "name": "Keystone Dental Basic", "carrier": "Keystone Dental", "preventive_pct": 1, "basic_pct": 0.7, "major_pct": 0.4, "annual_max": 1000, "cleanings_per_year": 2},
        {"id": "INS-3", "name": "Atlas Dental Premier", "carrier": "Atlas Dental", "preventive_pct": 1, "basic_pct": 0.9, "major_pct": 0.6, "annual_max": 2500, "cleanings_per_year": 3, "notes": "Plan year runs Jul–Jun for some employers (open question)."},
        {"id": "INS-4", "name": "Harborline Dental HMO", "carrier": "Harborline Dental", "preventive_pct": 1, "basic_pct": 0.6, "major_pct": 0.3, "annual_max": 1200, "cleanings_per_year": 2},
    ],
    "procedure": [
        {"code": "D0120", "name": "Periodic exam", "category": "preventive", "fee": 65}, {"code": "D0150", "name": "Comprehensive exam", "category": "preventive", "fee": 110},
        {"code": "D0210", "name": "Full-mouth x-rays", "category": "preventive", "fee": 150}, {"code": "D0274", "name": "Bitewings (4)", "category": "preventive", "fee": 75},
        {"code": "D1110", "name": "Adult cleaning", "category": "preventive", "fee": 120}, {"code": "D4910", "name": "Perio maintenance", "category": "basic", "fee": 165},
        {"code": "D4341", "name": "Scaling & root planing (quad)", "category": "basic", "fee": 260},
        {"code": "D2391", "name": "Composite filling, 1 surface", "category": "basic", "fee": 185}, {"code": "D2392", "name": "Composite filling, 2 surfaces", "category": "basic", "fee": 235},
        {"code": "D2393", "name": "Composite filling, 3 surfaces", "category": "basic", "fee": 285},
        {"code": "D2740", "name": "Porcelain crown", "category": "major", "fee": 1250, "needs_lab": true}, {"code": "D2950", "name": "Core buildup", "category": "major", "fee": 285},
        {"code": "D6010", "name": "Implant body", "category": "major", "fee": 2100}, {"code": "D6065", "name": "Implant crown", "category": "major", "fee": 1450, "needs_lab": true},
        {"code": "D6240", "name": "Bridge pontic", "category": "major", "fee": 1150, "needs_lab": true}, {"code": "D3330", "name": "Root canal, molar", "category": "major", "fee": 1100},
        {"code": "D9944", "name": "Night guard", "category": "basic", "fee": 450, "needs_lab": true}, {"code": "D7140", "name": "Extraction", "category": "basic", "fee": 195},
    ],
}

for (const p of seed["procedure"]) p["id"] = "PR-" + p["code"];
const spec: Obj = {
    "app": {"name": "Linden", "tagline": "Schedule, recall, treatment and lab cases", "brand": "#1f4e79", "accent": "#3fb8a0", "client": "Linden Family Dental",
            "tabs": ["appointment", "patient", "treatment", "lab_case", "preauth", "plan", "procedure", "staff"],
            "admin_roles": ["owner", "office_manager"], "logo": "tooth", "demo_now": "10:40",
            "description": "A working sample system built by Studio for a made-up five-chair dental practice: schedule by chair with double-booking checks, hygiene recall calls, treatment estimates with insurance caps, preauthorizations, lab cases, and a different view for front desk, hygienists, dentists and the office manager. Imported from the practice's own messy exports."},
    "settings": settings, "roles": roles, "users": users, "entities": entities, "documents": documents,
    "dashboards": dashboards, "imports": imports, "seed": seed,
}
const tests: Json[] = JSON.parse(fs.readFileSync(path.join(HERE, 'tests.json'), 'utf8'));
spec["tests"] = tests;
fs.writeFileSync(path.join(HERE, 'system.json'), JSON.stringify(spec, null, 1));
console.log('wrote system.json:', entities.length, 'entities,', tests.length, 'tests');
