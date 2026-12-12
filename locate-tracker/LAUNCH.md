# Locate Tracker launch kit (for MC)

Everything here is a draft for you to send yourself. Nothing has been sent, no account exists, and
nobody has been contacted. Claims marked *(unverified)* are my best guess and need checking.

## Before you show it to anyone

1. **Get a link people can open.** Fastest: put the `web/` folder on free static hosting
   (Cloudflare Pages / Netlify; free plan works without the server). Or demo from your laptop:
   `cd locate-tracker && npm start` → http://localhost:8787.
2. **Read your own state's page** (`/states/<state>.html`) against your state's one-call law. Every
   rule is labeled "search excerpt, pending official text" because the build environment couldn't
   open statute sites. A contractor who knows the rules will spot a wrong number in seconds, and
   correctness is the whole pitch.

## Who pays $19/month

The owner (or the office person who calls in tickets) at a **2–10 person crew that digs most days
and has several tickets open at once**:

1. **Fence installers**: every job is post holes, so every job is a ticket. High volume, short
   jobs, lots of tickets expiring. Probably the best first target.
2. **Irrigation and landscape installers**: trenching on many residential sites per week.
3. **Pool builders**: long jobs that outlive a ticket, so renewals matter.
4. **Small plumbing / sewer lateral and small excavation subs.**

Why they'd pay: the free plan covers 3 active tickets. A crew running 5–15 at once hits the limit in
week one. The paid alternative found in research starts around $100/month plus a fee per ticket
(Irth 811spotter Plus) *(pricing from search snippets, unverified on the live page)*, and the free
state portals each show one state's tickets but don't remind you before expiry *(unverified for
every state)*.

Not the target: utilities, locators and large GCs. They have KorTerra, Irth, BOSS811 or an in-house
system.

## Where to find the first ten (no ads)

- **People you already know.** Anyone in your or your friends' network who builds fences, puts in
  sprinklers or pools. Start here.
- **Public permit lists.** Many cities publish issued fence, pool and sewer permits with the
  contractor's name on an open-data portal *(availability varies by city; unverified)*. A fence or
  pool permit means they dug last month.
- **Supply-house counters.** Fence supply yards, irrigation suppliers (e.g. SiteOne, Ewing) and pool
  supply counters. Their customers are exactly these crews, every morning.
- **Online trade groups.** r/fencebuilding, r/Irrigation, r/landscaping, r/Plumbing, r/pools and
  trade Facebook groups. Search "811 ticket expired", "locate ticket", "how long is an 811 ticket
  good for" and answer the question with the state page. Don't post ads.
- **Search.** The free state pages and calculators are the long game: people search "how long is an
  811 ticket good for in [state]". Submit `/sitemap.xml` to Google Search Console once there's a
  domain.

## Message drafts

**1. Cold email or DM to a contractor from a permit list**
> Hi [name], I saw [company] pulled a [fence/pool] permit on [street] recently. I'm building a
> simple tracker for 811 locate tickets: you paste the ticket email and it shows when you can dig,
> which utilities still haven't responded, and when the ticket runs out, on your phone, for the
> whole crew. Would you spend ten minutes telling me how you keep track of tickets now? I'm not
> selling anything yet. Here's what it looks like: [link]. Thanks, [your name]

**2. Answering a question in a trade group (help first, link second)**
> In [state] the ticket is good for [N days, from the state page] and you have to [renew rule].
> The day you call doesn't count toward the wait. I put the rules for each state, with the
> statute or 811 page they come from, here: [link to /states/<state>.html]. There's a date
> calculator on it too. Double-check against your ticket, since the date printed on it is what counts.

**3. Supply-house counter**
> Do your fence/irrigation customers ever get burned by an expired 811 ticket or digging before
> the gas company marked? I made a free tool that tracks their tickets and tells the crew STOP or
> OK on their phone. Could I leave a small stack of cards with a QR code at the counter?

## The ten-minute conversation

Ask, then listen. Don't show the app until question 4.

1. "Walk me through your last ticket: who called it in, and how did the crew know when they could
   dig?"
2. "How many tickets do you usually have open at once? Where do you keep them: paper, texts, the
   811 portal, a spreadsheet?"
3. "Has a ticket ever expired mid-job, or did you dig before a utility responded? What happened?
   (fine, repair bill, a lost day)"
4. Show the job-site view and paste in one of their real ticket emails. "Did it get the dates
   right? What's missing?"
5. "Would you pay $19 a month for this today? If not, what would it have to do?"

Write down: state, trade, crew size, open tickets at once, how they track now, any incident and its
cost, whether the paste parser read their ticket, and their exact words. Those words go on the
landing page. **Ask them to forward you one real ticket email** (redact what they like); real
formats will fix the paste parser faster than anything else.

## What counts as a yes

- **Go:** 3 of 10 say they'd pay, or 2 crews keep using the free version for two weeks without being
  reminded. Then: domain, Stripe ($19/mo price), hosting (~$5/mo), Search Console, and post state
  pages where these crews ask questions.
- **Change:** they want it but need something specific. Likely candidates: email or text reminders
  instead of calendar alarms (needs a server and email provider), tickets synced across the crew's
  phones, or automatic import from the 811 center's emails. Build that one thing next.
- **Stop:** they say the 811 portal or app already does this well enough, or they only have one or
  two tickets open at a time. If so, the free state pages may still be worth keeping as an SEO
  asset for another product.

## Before money changes hands (your call, not mine)

- **Verify the rules for every state you market in** against the official statute or one-call
  center text (NEEDS-YOU #1). Mark them "official" in `web/js/states.js`.
- **Terms of use** that say it's a reminder tool, not legal advice, and that the ticket and the
  one-call center are the authority. The app says this on every page already; a lawyer should look
  at real terms.
- **Decide whether you need E&O insurance** once crews rely on it for dig decisions.
