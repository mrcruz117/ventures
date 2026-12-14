# Linden Family Dental — case file (fictional sample client)

Canonical facts. Interview, intake spec, tickets and the built system must all agree with this.
Today in the demo: Monday 14 Dec 2026. Location: one office, Orlando FL. 5 operatories ("ops").

## People (users)
- Dr. Priya Raman — owner dentist. Role `owner`. Bought the practice 2019.
- Dr. Marcus Bell — associate dentist. Role `dentist`.
- Tasha Greene — senior hygienist (14 yrs). Role `hygienist`.
- Luis Ortega — hygienist. Role `hygienist`.
- Carmen Diaz — office manager: insurance, preauths, billing, collections. Role `office_manager`.
- Jordan Lee — front desk: phones, scheduling, confirmations, recall calls, check-in. Role `front_desk`.

## Ops (chairs)
Op 1, Op 2 = restorative (dentists). Op 3, Op 4, Op 5 = hygiene. Op 5 is Tues/Thu only historically but treat as always open.

## Today's tools (pains)
Old practice software (a 2011 desktop install, export to CSV only), a paper lab log binder, a whiteboard for the lab cases, Excel for preauths, sticky notes for recall calls, the insurance portals.

## Canonical rules (use these IDs exactly; R-number order is fixed)
- R1 One appointment per op at a time. No overlaps. (Story: Oct 2026 Op 2 double-booked, crown seat + emergency, patient waited 50 min and left a 1-star review.)
- R2 A provider can't be booked in two overlapping appointments.
- R3 Hygiene appointments (cleaning, perio maintenance) go in hygiene ops 3–5; restorative work (fillings, crown prep, crown seat) goes in Op 1–2. New patient exams and emergencies can go anywhere.
- R4 Standard lengths: cleaning 60 min, perio maintenance 60, new patient 90, filling 60, crown prep 90, crown seat 30, emergency 30.
- R5 Recall interval: 6 months normally, 3 months for perio patients. (Conflict in interview: Dr. Raman first says "every 6 months, everyone"; Tasha corrects: perio patients are 3 months — about 40 patients.) Recall due = last hygiene visit + interval.
- R6 Front desk works the recall list: patients due within 30 days or overdue with nothing booked. Each call is logged; after 3 logged attempts with no booking, stop calling and send a letter.
- R7 Most plans cover 2 cleanings per calendar year. Booking a 3rd in the same calendar year shows a warning (not a block): patient pays the cleaning fee.
- R8 Insurance estimate: coverage by category per plan (typically preventive 100%, basic 80%, major 50%), insurance pays at most the patient's remaining annual max; patient pays the rest. Annual max resets Jan 1 (calendar-year plans).
- R9 Preauthorization needed before scheduling a treatment plan that has any major procedure (crowns, bridges, implants) for an insured patient, or totals over $1,000. (Conflict: Dr. Bell says "Keystone never asks for preauth on crowns"; Carmen: we preauth all crowns anyway after a $1,240 denial in Aug 2026.) Exception: the patient can sign to go ahead without it, accepting the full patient estimate as self-pay risk.
- R10 Preauth follow-up: if a submitted preauth has no answer in 14 days, Carmen gets a task to call the carrier. Approved preauths are good for 180 days.
- R11 Major work: 50% of the patient portion is collected before the crown prep / start of work.
- R12 Lab cases: a crown seat can't be scheduled sooner than the lab's turnaround after it was sent (Bayshore Dental Lab 10 days, Precision Ceramics 14 days). The seat appointment can't start (check-in) until the case is marked received. Warn when a case's due-back date is less than 2 days before the seat appointment.
- R13 Front desk sees schedule, contact, insurance and balances but not clinical notes. Hygienists see clinical info and the schedule but not balances, fees or production. Only the owner sees production by provider.
- R14 Medical alerts (premed, allergies, blood thinners) show on every appointment for clinical staff. Patients flagged premed: the hygienist/dentist must confirm premed taken before seating them.
- R15 Unconfirmed appointments for tomorrow show on the front desk list each morning; text confirmations go out 2 days before (not built now — open question about texting vendor).
- R16 Two no-shows in 12 months flags the patient; the front desk sees a warning when booking them (book in the last slot of the day / confirm by phone).
- R17 Treatment plans are presented with a printed estimate (fee, insurance estimate, patient portion per line) that the patient signs to accept.
- R18 The owner wants accepted-but-unscheduled treatment in dollars, front and center ("money we already sold and never delivered" — she guesses $80k+).

## Numbers to use in a worked example
Patient on "Sunbelt Dental PPO" (preventive 100 / basic 80 / major 50, $1,500 annual max, $1,100 already used this year → $400 remaining):
Crown D2740 $1,250 + core buildup D2950 $285 = fee $1,535. Insurance raw estimate 50% = $767.50, capped at remaining max $400 → insurance $400, patient portion $1,135. 50% down before prep = $567.50.
Fictional carriers: Sunbelt Dental PPO, Keystone Dental Basic, Atlas Dental Premier, Harborline Dental HMO, plus self-pay.
Labs: Bayshore Dental Lab (10 days), Precision Ceramics (14 days).

Fictional everything. No real carriers, labs, practices or people.
