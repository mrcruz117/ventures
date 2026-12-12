# ConePlan launch kit (for MC)

Everything here is a draft for you to send yourself. Nothing has been sent, and no account exists.

## Who pays $29 for a plan

People who need a traffic control plan a few times a year and don't have a traffic engineer:

1. **Small contractors pulling right-of-way permits**: plumbers (sewer laterals), concrete
   (driveway aprons, sidewalk panels), landscapers, sign and awning installers, roofers with a
   dumpster in the street, fence and utility contractors. The city asks for a TCP with the permit
   and they don't know how to draw one.
2. **Property managers and HOAs** closing a lane or sidewalk for a repair.
3. **Event organizers** closing a lane for a block party or race (lower priority).

Not the target: traffic control companies and engineers. They own RapidPlan or CAD and draw plans
for a living. They may still be a channel (see "Partners").

## Where to find them (no ads needed for the first ten)

- **Your local permit office's public permit list.** Many cities publish issued right-of-way and
  street-use permits with the contractor's name on an open data portal (check yours; not verified
  city by city). Every name on it is a past buyer of exactly this.
- **Contractor Facebook groups and r/Construction, r/Plumbing, r/Concrete**: search "traffic
  control plan" and "TCP permit" to see people asking. Answer the question; link the free
  calculators, not the paid plan.
- **Supply houses and equipment rental counters** (cones, signs, barricades): the counter staff
  get asked "what do I need for a lane closure?" every week.
- **People you already know**: any contractor in your or RC's network who has pulled a street permit.

## Message drafts

**Cold email or DM to a contractor from a permit list**
> Hi [name], I saw [company] pulled a street permit on [street] in [month]. I'm building a tool
> that draws the traffic control plan cities ask for with a right-of-way permit: you answer six
> questions and get the drawing, distances, signs and cone list as a PDF. Would you look at it for
> five minutes and tell me if it would have saved you time? Here's a sample: [link]. No sales pitch.
> — Michael

**Post in a contractor group (answering a question, not advertising)**
> For a lane closure on a 35 mph street the MUTCD taper is L = W × S² / 60, so a 12 ft lane needs
> 245 ft of taper, cones every 35 ft, and a 250 ft buffer before your work. I made a free calculator
> that does it for any speed: [link to /cone-spacing-calculator.html]. Check your city's permit
> page too; some want their own manual (LA uses WATCH, Phoenix its Barricade Manual).

**Supply house / rental counter**
> Do customers ask you what signs and cones they need for a lane closure? I made a one-page sheet
> that works it out from the speed limit. Could I leave a stack of cards with a QR code at the
> counter? If it's useful to your customers it brings them back to rent the gear.

## The ten-minute conversation

Ask, then listen. Don't demo until question 4.

1. "Last time you needed a traffic control plan, what was the job and what did you do?"
2. "How long did it take, and what did it cost you (your time, a TCP company, a rejected permit)?"
3. "Did the city send it back? What did they want changed?"
4. Show them a plan for their kind of job. "Would this have been accepted? What's missing?"
5. "Would you have paid $29 for this, that day?" If no: "What would it have to do?"

Write down: city, job type, how they did it before, what it cost, whether the city would accept
ConePlan's plan, and the exact words they used. Those words go on the landing page.

## What counts as a yes

- **Go:** 3 of 10 say they'd have paid, or one city's permit office says a ConePlan plan would be
  accepted for simple closures. Then: domain, Stripe, hosting (~$5/mo), and post the free
  calculators where these people ask questions.
- **Change:** they need it, but the city wants its local manual or a stamp. Build the manual picker
  for that city first (see LOG.md), or partner with a traffic engineer who stamps ConePlan plans
  for a fee.
- **Stop:** nobody has needed a plan in the last year, or they all use a TCP company and are happy.

## Partners worth one call

- **A traffic control company** (like Bob's Barricades): they rent the cones and signs. A free
  plan that ends with "rent this gear from [them]" sends them customers. They might pay for the
  referral or white-label it.
- **A licensed traffic engineer** who would review and stamp ConePlan plans for cities that need a
  stamp, for a split of a higher price ($99–149 stamped).

## Before money changes hands (your call, not mine)

- Terms of use that say the plan is based on the MUTCD and the user is responsible for site
  conditions and their permit (the plan footer says this; a lawyer should look at real terms).
- Decide whether ConePlan needs E&O insurance once people rely on plans in the field.
