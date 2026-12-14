# Marea: intake interview

*Studio (AI interviewer) with Elena Varela, owner. Yami Rojas (catering coordinator) and Tomás Quispe (chef / kitchen manager) join partway. Fictional client. Sunday, December 13, 2026.*

**Studio:** Hi Elena, I'm Studio. One question at a time, about 30 minutes. At the end you get a plain-English spec to check before anything gets built. First: what is Marea, in two sentences?

**Elena · owner:** Cuban-Peruvian. Two restaurants, Little Havana on Calle Ocho since 2014 and Coral Gables since 2020. And catering and private events, which went from a side hustle to almost a third of revenue.

**Studio:** A third of revenue from catering. Where does it hurt more, the restaurants or the catering?

**Elena · owner:** Catering, 100%. The restaurants run on Toast, fine. Catering lives in a Google Sheet, Instagram DMs, the website form email and Yami's phone. BEOs are Word docs. Costing is an Excel from who knows when.

**Studio:** Parking Toast for later. Walk me through one real catering job, first message to last payment. Pick a recent one.

**Elena · owner:** A quince at Gables last month. The mom DMs us on Instagram, Yami sends a quote, they pay a deposit, we confirm, they give us the final number, we do the party, we invoice, they pay the rest.

**Studio:** So: inquiry → quoted → deposit paid → confirmed → headcount locked → executed → invoiced → paid. Is 'confirmed' its own step, or the moment the deposit lands?

**Elena · owner:** Deposit in, it's confirmed. Although for regulars Andrés sometimes confirms on a handshake and the deposit comes later.

**Studio:** Those two pull against each other. If a regular holds the patio on a handshake and a paying client wants the same Saturday, who gets it? Should the system ever confirm without a deposit?

**Elena · owner:** ...No. That's literally how we got burned in July. Deposit first, always, regulars too. I'll tell Andrés.

**Studio:** Clear: nothing is confirmed until the deposit is paid. How big is the deposit?

**Elena · owner:** 30%.

**Yami · catering:** Sorry, jumping in, Yami here. It's 50% now. We changed it in March after the Brickell no-show. 30% is the old contract, and the website still says 30.

**Elena · owner:** She's right, 50. Fix the website too. See, this is why I need a system.

**Studio:** 50% everywhere, website included. Yami, since you're here: how do you price? Per head, per tray?

**Yami · catering:** Per head, three packages. Classic $38, Signature $52, Chef's Table $75. Add-ons on top: ceviche station $12 a head, whole lechón $650. Bar is quoted separately.

**Studio:** Smallest job you'll take, and what goes on top of the per-head price?

**Yami · catering:** Drop-off delivery is $1,500 minimum, before tax. Under that I send them to the restaurant for pickup trays. Private staffed events get 20% service charge, drop-off doesn't. Then 7% tax, on the service charge too I think. I have to check with our accountant.

**Studio:** I'll mark tax on the service charge 'to confirm'. Math check: 60 guests, Signature, private. 60 × $52 = $3,120, +20% = $3,744, +7% = $4,006.08. Deposit $2,003.04. Right?

**Yami · catering:** Exactly how I do it on the calculator. Takes me 20 minutes a quote because the Sheet doesn't do math, and then I retype it all into Word.

**Studio:** How long is a quote good for?

**Yami · catering:** 10 days. After that prices move, seafood especially. Honestly half the time I forget to follow up, they go cold, and I mark them lost.

**Studio:** So a nudge to you on day 7, and it expires on day 10. When does the final headcount lock?

**Yami · catering:** 7 days before. After that it can go up if Tomás says OK, never down. They pay for the number they gave us.

**Studio:** And if they cancel?

**Elena · owner:** Inside 14 days they lose the deposit. Outside 14 days we refund it minus a fee... no, full refund. We're nice.

**Studio:** 14+ days out, full refund; inside 14, you keep the deposit. Does anything need sign-off before you say yes?

**Elena · owner:** Anything over 80 guests, Andrés approves. Big events eat the whole Gables kitchen.

**Studio:** Over 80 on the quote, or on the final count? A 70-person quote can turn into 95.

**Elena · owner:** Hm. On the quote. And if it grows past 80 later, Andrés looks again.

**Studio:** Now July. I heard there was a double booking.

**Elena · owner:** July 18. Two private events, same Saturday, both on the Gables patio. One was in the Sheet, one only in Yami's DMs. We moved one inside and comped dessert. About $600 and a very angry mother of the bride.

**Studio:** So each space holds one event per time slot. What spaces are there, and how many fit?

**Elena · owner:** Gables: patio up to 120, private room 40. Little Havana: back room 50. Plus off-site, which is only limited by staff.

**Studio:** Wait: the patio fits 120, but over 80 needs Andrés. So 81 to 120 on the patio is fine with his approval?

**Elena · owner:** Exactly. 80 is about the kitchen, 120 is the fire marshal. Tomás, tell them about September.

**Tomás · chef:** Corporate lunch, one guest with a shellfish allergy. It was in an email to Yami, never made the BEO. We caught it because the guest asked the server about the causa de camarón. Too close.

**Studio:** What would have stopped it?

**Tomás · chef:** Allergies on the BEO, big and red, and I sign that I read it. No signature, the event doesn't go out. And version numbers: half the time BEO quantities are wrong because the count changed and the Word doc didn't.

**Studio:** So every event lists allergies, or an explicit 'none'; the BEO is versioned; and nothing is executed until the kitchen signs the current version. Only you can sign?

**Tomás · chef:** Me, or the sous at that location: Daniela at Little Havana, Rafa at Gables. And if allergies change after we sign, we sign again.

**Studio:** Costing. Elena, what food cost are you aiming for?

**Elena · owner:** 30%. Over 32% I want to know. I'm pretty sure ceviche mixto and lomo saltado are underwater.

**Studio:** Your Excel says ceviche mixto $7.10 on $24 = 29.6%, lomo saltado $8.40 on $29 = 29.0%. Both look fine, but both costs are dated March 2022. Tomás, real numbers?

**Tomás · chef:** That Excel is from 2022, maybe half updated. Shrimp was $7 a pound, now $11.50, octopus worse: ceviche is more like $9.40 a plate. Tenderloin's up about 25%, so lomo is around $10.30.

**Studio:** So 39% and 35.5%. Two flags, as Elena guessed. I'd mark any cost older than 12 months as stale. Do catering menus use the same recipes?

**Tomás · chef:** Same recipes, smaller. A catering portion is about 70% of a plate. And yes, flag the old ones.

**Studio:** Purchasing. How does ordering work today?

**Tomás · chef:** Sunday night we count both kitchens on paper. Order is par minus on hand, pars per location. Monday I text vendors: seafood Mon/Thu $250 min, meat Tue/Fri $400, produce daily but Sunday $150.

**Studio:** And when Little Havana runs out of ají amarillo on a Friday?

**Tomás · chef:** Someone drives a tub over from Gables. Nobody writes it down, so Sunday's count is wrong at both places. Doesn't need approval, just needs to be written down.

**Studio:** Access. Elena, you see everything?

**Elena · owner:** Everything. Andrés sees Coral Gables, costs included. Tomás sees costs and inventory, not what each client paid. Yami sees events and clients, not food cost. Line staff: prep sheets and BEOs for their kitchen, that's it.

**Studio:** Check: Yami builds the quotes. If she can't see food cost, she can't see margin on her own events. Intended?

**Elena · owner:** Intended. She sells, I watch margin. She sees prices, not costs. And Andrés sees Gables catering, clients and revenue. Not Little Havana.

**Studio:** Documents. What goes out the door?

**Yami · catering:** The proposal to the client, the invoice after, the BEO to kitchen and floor, and Tomás's prep sheets for the line.

**Studio:** Monday morning, one screen. Elena, what's on it?

**Elena · owner:** Catering pipeline in dollars. Events in the next two weeks. Deposits we're waiting on. Food cost by dish, bad ones in red. And real margin per event: I think catering runs 25%. Could be 10. No idea.

**Tomás · chef:** And what's below par, per location. From the counts you already have.

**Studio:** Recap: deposit 50%, nothing confirmed without it. Quotes expire day 10. Headcount locks 7 days out, only up. Cancel inside 14 days keeps the deposit. Over 80 needs Andrés. Allergies need a kitchen signature. Anything wrong?

**Elena · owner:** Close. Andrés approves Gables. Big off-site jobs run out of Little Havana come to me, there's no GM there.

**Studio:** Updated. You'll get the spec to review: 34 rules and 5 open questions, starting with tax on the service charge. Nothing gets built until you sign off.
