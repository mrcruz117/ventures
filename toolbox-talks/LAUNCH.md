# CrewTalk launch kit (for MC)

Everything here is a draft for you to send yourself. Nothing has been sent, no account exists, and
nobody has been contacted. Claims I couldn't source are marked **(unverified)**.

## Who pays $24/month

The owner (or office manager) of a **small trade contractor, 3–30 people in the field, with crews
that are partly or mostly Spanish-speaking**. Roofing, concrete, framing, landscaping, painting,
small electrical. They already know they "should" do toolbox talks; today it's a PDF read aloud in
English and a clipboard that gets lost.

In order of how much the problem hurts:

1. **California and Washington contractors.** It's written into state rules: California requires
   toolbox/tailgate meetings at least every 10 working days (8 CCR 1509); Washington requires crew
   safety meetings at least weekly, with minutes kept one year (WAC 296-155-110). A missing record
   is a citation risk, not just a best practice.
2. **Subs working for GCs that ask for toolbox-talk records** at prequalification, monthly, or after
   an incident. Many GC safety programs require weekly talks from subs **(unverified how common;
   ask in interviews)**.
3. **Owners whose insurer's loss-control rep has asked about their safety meetings.** Workers' comp
   carriers often review safety programs at renewal **(unverified; ask)**.

Why $24 is easy to say yes to: per-seat tools charge about $24–30 per user per month
(SafetyCulture, Sitemate); content-only Toolbox Monday is $29/month with no sign-in
(prices from public pages, Dec 2026, see PLAN.md). CrewTalk is one flat price per company and
workers never need accounts.

Not the target: companies with a full-time safety manager and Procore/SafetyCulture already in
place. They might still use the free talk pages.

## Where to find the first ten (no ads)

- **People you already know.** Any contractor in your or your family's network with a crew. Start here;
  two warm conversations beat twenty cold ones.
- **State license lookups.** California's CSLB and Washington L&I publish contractor license
  searches; you can filter by trade and city and get business names and public contact info.
  Small roofing and concrete licensees in your area are the list. (Searchable, but check each
  site's terms before pulling contacts in bulk.)
- **Supply house counters** (print `/flyer`, or run `npm run flyer` for a PDF). Roofing supply, concrete/masonry supply and landscape supply yards
  are where owners and foremen stand at 6:30am. Ask the counter if you can leave a stack of
  printed talks (EN/ES) with a QR code. A free, useful printout is the pitch.
- **Contractor Facebook groups, r/Construction, r/Roofing, r/Landscaping:** search "toolbox talk"
  and "safety meeting topics". Answer the question with a link to a free talk page, not the app.
- **Insurance agents and loss-control reps** who write workers' comp for small contractors.
  One agent who likes it can mention it to dozens of clients at renewal.
- **Spanish-language contractor communities** (WhatsApp groups, local Hispanic contractor
  associations and chambers) **(unverified which exist near you; look before reaching out)**.

## Message drafts

Replace bracketed parts. Keep it short; link one specific talk, not the homepage.

**1. Cold email / text to a small contractor owner (English)**
> Hi [name], I'm [your name], a software engineer building a simple tool for crew safety meetings.
> You pick what the crew is doing this week, it gives you a short talk in English and Spanish,
> and everyone signs on their own phone, so you have a record if OSHA, your insurer or a GC asks.
> Here's this week's roofing talk, free to print: [link to /talks/roofing-fall-protection].
> Would you give me ten minutes this week to tell me how you handle safety meetings now? I'm not
> selling anything yet. — [your name]

**2. Same, in Spanish (for an owner or foreman who prefers Spanish)**
> Hola [nombre], soy [su nombre]. Estoy haciendo una herramienta sencilla para las charlas de
> seguridad de las cuadrillas. Usted escoge el trabajo de la semana, le da una charla corta en
> español e inglés, y cada trabajador firma en su propio celular, así queda el registro si OSHA, la
> aseguradora o el contratista general lo pide. Esta es la charla de esta semana, gratis para
> imprimir: [link a /es/charlas/proteccion-contra-caidas-en-techos].
> ¿Me regala diez minutos esta semana para contarme cómo hacen ahora las charlas? Todavía no estoy
> vendiendo nada. — [su nombre]

(Have a native speaker read this before sending; see NEEDS-YOU #2.)

**3. Answer in a contractor group (helping, not advertising)**
> For December I'd do cold stress, ladders on icy mornings, and fire safety around temp heaters.
> If your crew is mostly Spanish-speaking, these print side by side in English and Spanish, free:
> [link to /talks/month/december]. Tip: do it at the truck at start of shift, 10 minutes, ask
> "where's the worst spot on this job?" and get everyone to sign. California wants one every
> 10 working days; Washington weekly.

**4. Insurance agent / loss-control rep**
> I built a free library of bilingual toolbox talks with a phone sign-in log for small
> contractors. If your small construction clients struggle to show safety meeting records at
> renewal, would a one-page handout with a QR code to the free talks be useful to you? I'd value
> ten minutes of your view on what carriers actually look for.

## The ten-minute interview

Ask, then listen. Don't show the app until question 4.

1. "Walk me through the last safety meeting your crew had. Who ran it, what was the topic, how
   did you pick it, and what language was it in?"
2. "Has anyone ever asked you for proof of those meetings: OSHA, your insurer, a GC? What did you
   give them, and how long did it take to find?"
3. "How many of your guys are more comfortable in Spanish? How do you make sure they understand
   the talk today?"
4. Show the demo (`/demo`) on your phone: scan the QR, sign as a worker. "Would your foreman
   actually do this at the truck on Monday morning? What would stop them?"
5. "If this cost $24 a month for the whole company, would you start it this week? If not, what
   would it need, or what would it have to cost?"

Write down: trade, crew size, state, % Spanish-speaking, who asks for records (OSHA / insurer /
GC / nobody), how they keep records now, what they'd pay, and their exact words. The exact words
go on the landing page.

## What counts as a yes

- **Go:** 3 of 10 say they'd start this week at $24, **or** one GC or insurance agent says they'd
  point their subs/clients to it. Then: domain, Stripe (test mode first), hosting, Search Console,
  and print 200 talk handouts with QR codes for supply counters.
- **Change:**
  - They want it but the foreman won't use a phone → lead with the printed talk + paper sheet +
    photo upload (already built) and price the record-keeping, not the app.
  - They only care because a GC asks → sell to the GC: one GC account that sees all its subs'
    records (roadmap v2), priced per project.
  - They'd pay but less → try $15/month or $149/year before cutting features.
- **Stop:** fewer than 2 of 10 hold any regular safety meeting **and** nobody ever asks them for
  records. Then the free library is an SEO asset, not a business.

## Before money changes hands (your call, not mine)

- A construction safety professional reviews the talks (NEEDS-YOU #1). Correctness is the product.
- Terms of use and privacy policy reviewed by a lawyer: the talks supplement, not replace,
  required training; signatures are attendance records, not legal e-signatures; workers' names
  and signatures are stored for the employer.
- Decide how long records are kept and how an owner exports and deletes everything (CSV export
  exists; account deletion does not yet).
