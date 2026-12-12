# CertCheck launch kit (for MC)

Everything here is a draft for you to send yourself. Nothing has been sent, no account exists, and
nobody has been contacted. Anything marked **(unverified)** is my assumption, not a checked fact.

## What you can show today

- Run it: `cd coi-tracker && npm install && npm start`, then open http://localhost:8080.
- "Explore with sample vendors" on a new account fills the dashboard in one click (6 vendors in
  every state). Good for a screen share.
- Once hosted, send people `https://<domain>/app/?demo=1`: a no-signup demo with the sample
  vendors (throwaway, deleted after 24 hours). The free checker at `/tools/coi-checker` reads a
  PDF in their browser without uploading it, which makes "try it on one of yours" low-risk.
- Until it's hosted, links in the messages below won't work for other people. Either deploy first
  (`DEPLOY.md`, about an hour on a $5 VPS) or send the screenshots in `web/img/`.

## Who pays $29/month

People who must collect certificates of insurance from subs or vendors, track expirations, and have
no one whose job that is:

1. **Small general contractors and remodelers** with roughly 5–50 subs a year. The office manager
   or the owner chases COIs from a spreadsheet and an inbox. The pain spikes when their own
   insurer's audit asks for every sub's certificate **(unverified: we haven't confirmed how common
   audit-driven requests are; ask in interviews)**.
2. **Small property managers and HOA managers** who need certificates from every vendor
   (landscapers, plumbers, cleaners) before they set foot on a property.
3. **Facilities managers at small organizations** (churches, schools, nonprofits) hiring
   contractors occasionally. Lower priority: fewer vendors, less pain.

4. **Small commercial landlords** tracking tenants' certificates against lease requirements.
   It's a documented chore (property software vendors write about it, and landlords ask how to do
   it in forums) **(unverified: whether small landlords would pay $29/month for it; ask)**.
   Page: /for/landlords.

Not the target: large GCs and portfolios with hundreds of vendors and a risk manager. They buy
myCOI, TrustLayer, Jones or Billy after a demo (see PLAN.md for what's public about their pricing).

Why $29: below the quote-only tools, in line with the low-end listings in PLAN.md (Certo from
$29/month, Certificial $49 professional, both per third-party listings). TrustLayer advertises a
free tier up to 50 vendors, so expect "why not TrustLayer free?" and listen to the answer.

## Where to find the first ten (no ads)

- **People you already know.** Any GC, remodeler or property manager in your network. Start here;
  warm intros get real answers.
- **Their insurance agents.** Independent agents issue certificates all day and hear clients
  complain about chasing subs. One agent who likes the tool can introduce several clients. Best
  partner channel **(unverified: test with one or two agents)**.
- **Local builders' and remodelers' associations** and **property manager associations**. Many
  publish member directories, and some run newsletters or meetups that take short talks
  **(unverified per area: check your local chapters)**.
- **Public building permit lists.** Many cities publish issued permits with the contractor name on
  an open data portal. Contractors with several permits a year are GCs with subs
  **(unverified city by city)**.
- **Online communities**: r/Construction, r/Contractor, r/PropertyManagement, and contractor
  Facebook groups. Search "certificate of insurance", "COI", "subcontractor insurance" and answer
  questions with the free tools (checker, request letter, spreadsheet template, guides). Don't
  post ads; read each group's rules first.

## Message drafts

**1. To a GC or property manager you know (or a warm intro)**
> Hi [name], quick one. How do you keep track of your subs' certificates of insurance right now?
> I built a small tool for it: you upload the COI PDF, it reads the dates and limits, flags who's
> expired or short against your requirements, and drafts the "please send a new certificate" email
> with a link the sub can upload to. You can click around a demo first, no signup: [demo link].
> Could I get 10 minutes of your honest opinion? Not selling anything yet; I want to know if it
> would actually save you time. — [your name]

**2. To an independent insurance agent**
> Hi [name], I'm building a simple tool for small contractors to track their subs' certificates of
> insurance: expirations, limits, additional insured. I imagine your contractor clients ask you
> about this, or call when their audit wants every sub's COI. Would you be open to 10 minutes on
> how your clients handle it today and what goes wrong? If it's useful, I'd love your take on
> whether to offer it to them. — [your name]

**3. Answering a question in a forum or group (help first, link second)**
> The things to check on a sub's COI: the insured name matches your contract, every coverage you
> require has a row, expiration dates are after the job ends, limits meet your minimums, and ADDL
> INSD / SUBR WVD are marked if your contract requires them. Ask for the endorsements too: the
> certificate itself says it confers no rights on the holder. I wrote up a checklist with sources
> here: [link to /guides/how-to-read-an-acord-25], and there's a free checker you can drop a PDF
> into; it reads the file in your browser, nothing is uploaded: [link to /tools/coi-checker].

## The ten-minute conversation

Ask, then listen. Don't show the product until question 4.

1. "Walk me through the last time you needed a sub's certificate of insurance. What happened?"
2. "How do you keep track of expirations today? Who does it, and how long does it take a month?"
3. "Has an expired or wrong certificate ever cost you anything: an audit charge, a claim, a job
   delay, a fight with a sub?"
4. Show the sample dashboard and the chase list. "What's missing, or what would you not trust?"
5. "Would you pay $29 a month for this today? If not, what would it have to do, or cost?"

Write down: company type and size, number of subs/vendors, how they track now, what went wrong,
whether they'd pay, and their exact words. Those words go on the landing page.

## Go / change / stop

- **Go:** 3 of 10 say they'd pay $29/month now, or 2 actually put their own vendors in and come back
  a week later. Then deploy (DEPLOY.md), turn on Stripe, ask those people to be first customers,
  and keep posting the free tools where the questions are.
- **Change:**
  - They want it but won't pay monthly: try a yearly price, or per-project pricing.
  - Agents love it and owners shrug: sell to agents, white-labeled for their clients.
  - Their certificates don't read well: get 10 real PDFs (with permission, redacted) and fix the
    parser before anything else.
  - They need it to email subs automatically: set up an email provider (NEEDS-YOU #7) and build
    the reminder emails.
- **Stop:** most say a spreadsheet is fine and nothing has gone wrong, or they're happy on
  TrustLayer's free tier and can't name a reason to switch.

## Before money changes hands (your call)

- Get the draft privacy policy and terms (`/privacy`, `/terms`) reviewed and completed. We store
  customers' vendors' insurance PDFs.
- Pick a name and domain ("CertCheck" is a placeholder; availability and trademark unchecked).
- Decide whether CertCheck needs E&O (errors and omissions) insurance once people rely on its
  compliance checks. Ask an agent; I haven't researched it.
