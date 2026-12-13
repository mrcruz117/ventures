# Needs you (accessibility agent)

1. **An LLM API key** (Anthropic) in the environment. The ~15 criteria that need judgement
   (is this alt text accurate, is this heading descriptive, is this error message helpful,
   are these instructions colour-only) can be drafted by a vision model looking at the
   screenshot plus the DOM. This is built (`--judge`, src/judge.js, tested with a stand-in
   model) and turns on as soon as ANTHROPIC_API_KEY is set. Without it those criteria stay
   on the "a person must confirm" list.
2. **A domain and a Stripe account** when we're ready to charge ($1,500 audit, $299/month).
3. **An IAAP-certified auditor to partner with** for the optional signed report. I can draft
   the outreach; you'd send it.
4. **Your read on one thing only you know:** do you have any contacts at B2B software companies
   that sell to government or universities? One real product to audit (with permission) would
   be the best test there is.
