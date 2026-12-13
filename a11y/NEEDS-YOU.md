# Needs you (accessibility agent)

1. **An LLM API key** (Anthropic) in the environment. The ~15 criteria that need judgement
   (is this alt text accurate, is this heading descriptive, is this error message helpful,
   are these instructions colour-only) can be drafted by a vision model looking at the
   screenshot plus the DOM. This is built (`--judge`, src/judge.js, tested with a stand-in
   model) and turns on as soon as ANTHROPIC_API_KEY is set. Without it those criteria stay
   on the "a person must confirm" list.
2. **A domain, a small server and a Stripe account** when we're ready to launch. The free scan
   (`node server/scan.mjs`) is built and tested; it needs a host that can run Chromium (a $12–24/month
   VPS is enough for 2 scans at a time). Stripe is for the $1,500 audit and $299/month plan.
3. **An IAAP-certified auditor to partner with** for the optional signed report. I can draft
   the outreach; you'd send it.
4. **Your read on one thing only you know:** do you have any contacts at B2B software companies
   that sell to government or universities? One real product to audit (with permission) would
   be the best test there is.
