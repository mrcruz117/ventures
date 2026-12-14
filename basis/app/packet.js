(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BasisPacket = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FORM = { W2: 'W-2', B: '1099-B', K: '1099-K', NEC: '1099-NEC', MISC: '1099-MISC', INT: '1099-INT', DIV: '1099-DIV', R: '1099-R', G: '1099-G', SSA: 'SSA-1099' };
  const REASONS = ['splitting rent and bills with roommates', 'gifts or reimbursements from family and friends', 'sales of personal items for less than I paid', 'transfers between my own accounts'];
  const EXCEPTIONS = ['separation from service in or after the year I turned 55', 'total and permanent disability', 'unreimbursed medical expenses above 7.5% of AGI', 'qualified higher education expenses', 'a first home purchase, up to $10,000', 'a qualified birth or adoption, up to $5,000', 'another exception listed in the Form 5329 instructions'];
  const n = v => { const x = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(x) ? x : 0; };
  const $$ = (v, cents) => { const x = Math.abs(v); const s = cents ? x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(x).toLocaleString('en-US'); return (v < 0 ? '-$' : '$') + s; };
  const longDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
  const shortDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${m}/${d}/${y}`; };

  function itemText(it, r) {
    const src = `Form ${FORM[it.form]} from ${it.payer}, ${$$(n(it.amount))}`;
    const m = r.mode;
    if (m === 'agree') return `${src}: I agree with this change.`;
    if (m === 'reported') return `${src}: this income is already included on my return${r.where ? ' (' + r.where + ')' : ''}. Please remove this item.`;
    if (m === 'duplicate') return `${src}: this is the same income as ${r.dupOf || 'another item on this notice'}, so it is counted twice. Please remove this item.`;
    if (m === 'basis') {
      const g = n(it.amount) - n(r.basis), t = (r.term || it.term) === 'long' ? 'long' : 'short';
      if (r.inherited) return `${src} in proceeds: the broker did not report my cost basis, so the notice treats the full proceeds as gain. I inherited these shares, so my basis is their fair market value at the date of death, ${$$(n(r.basis))}, and the gain is long-term: a ${g < 0 ? 'loss' : 'gain'} of ${$$(Math.abs(g))}. Form 8949 for this sale is attached (box E).`;
      return `${src} in proceeds${r.desc ? ' (' + r.desc + ')' : ''}: the broker did not report my cost basis, so the notice treats the full proceeds as gain. My cost basis was ${$$(n(r.basis))}, for a ${t}-term ${g < 0 ? 'loss' : 'gain'} of ${$$(Math.abs(g))}. Form 8949 for this sale is attached (box ${t === 'long' ? 'E' : 'B'}).`;
    }
    if (m === 'notincome') return `${src}: these payments were not income. They were ${REASONS[+r.why || 0]}. Records showing who paid and why are attached.`;
    if (m === 'biz' && !n(r.exp)) return `${src}: I agree with this change.`;
    if (m === 'biz') return `${src}: I agree this was business income. My ordinary and necessary business expenses were ${$$(n(r.exp))}, so net profit is ${$$(n(it.amount) - n(r.exp))}. A Schedule C summary is attached.`;
    if (m === 'rollover') return `${src}: this distribution was rolled over to another eligible retirement plan or IRA within 60 days and is not taxable. Statements from both accounts are attached.`;
    if (m === 'partial' && it.form === 'R') return `${src}: only ${$$(n(r.taxable))} of this distribution is taxable because the rest was a return of my after-tax contributions (basis). Supporting statements are attached.`;
    if (m === 'partial' && it.form === 'G') return `${src}: I repaid ${$$(n(it.amount) - n(r.taxable))} of these benefits, so only ${$$(n(r.taxable))} is taxable. Proof of repayment is attached.`;
    if (m === 'exception') return `${src}: I agree the distribution is taxable, but the 10% additional tax does not apply because of ${EXCEPTIONS[+r.exc || 0]}. Supporting documents are attached.`;
    return `${src}.`;
  }

  function itemDocs(it, r) {
    const m = r.mode, d = [];
    if (m === 'reported') d.push('Copy of the return page that shows it' + (r.where ? ' (' + r.where + ')' : ''));
    if (m === 'duplicate') d.push(`Both forms showing it is the same income (${it.payer})`);
    if (m === 'basis') d.push(`Purchase confirmations or a cost-basis statement from ${it.payer}`);
    if (m === 'notincome') { d.push(`${it.payer} transaction history with each payment labelled`); if (+r.why === 0) d.push('Lease and a note of each roommate\'s share'); if (+r.why === 2) d.push('Receipts or listings showing what you paid for the items sold'); }
    if (m === 'biz' && n(r.exp)) d.push(`Receipts or a log for the ${$$(n(r.exp))} of costs for ${it.payer} work`);
    if (m === 'rollover') d.push(`Statements showing the money left ${it.payer} and arrived in the new account within 60 days`);
    if (m === 'partial' && it.form === 'R') d.push('Records of after-tax contributions (Form 8606 or plan statement)');
    if (m === 'partial' && it.form === 'G') d.push('Proof of the benefits you repaid');
    if (m === 'exception') d.push('Proof the exception applies (for example a bill, letter or closing statement)');
    return d;
  }

  function build(ctx) {
    const { name, status, year, noticeDate, items, resp, res } = ctx;
    const anyNo = items.some(it => (resp[it.id] || {}).mode !== 'agree');
    const paras = items.map((it, i) => (i + 1) + '. ' + itemText(it, resp[it.id] || { mode: 'agree' }));
    const you = res.you, irs = res.irs;
    let pen = '';
    if (irs.penalty > 0 && you.penalty === 0) pen = `Because the corrected understatement of ${$$(Math.max(0, you.increase))} is below the substantial understatement threshold in section 6662(d)(1)(A), I ask that the proposed accuracy-related penalty of ${$$(irs.penalty)} be removed.`;
    else if (you.penalty > 0) pen = 'I ask that the accuracy-related penalty be reconsidered in light of the corrections above.';
    const close = you.increase > 0
      ? `With these corrections, the additional tax for ${year} is ${$$(you.increase)}, not the ${$$(irs.increase)} proposed.${you.addWithheld ? ` Federal tax withheld on these forms (${$$(you.addWithheld)}) should be credited.` : ''}`
      : `With these corrections, no additional tax is due for ${year}.`;
    const signers = status === 'mfj' ? [name || 'Taxpayer', 'Spouse'] : [name || 'Taxpayer'];
    const letter = {
      head: [name || 'Your name', `Tax year ${year}, Notice CP2000 dated ${longDate(noticeDate)}`, `Social Security number: last four ${ctx.ssnLast4 || '____'}`],
      greet: 'To the IRS Automated Underreporter unit,',
      open: `I have reviewed the proposed changes in this notice. ${anyNo ? 'I do not agree with some of them' : 'I agree with them'}. My response to each item follows.`,
      paras, pen, close, signers,
    };
    const docs = new Set();
    items.forEach(it => itemDocs(it, resp[it.id] || { mode: 'agree' }).forEach(d => docs.add(d)));
    docs.add('Signed response page from the notice');
    docs.add('A copy of the full notice');
    const f8949 = items.filter(it => (resp[it.id] || {}).mode === 'basis').map(it => {
      const r = resp[it.id]; const long = (r.term || it.term) === 'long';
      return { desc: r.desc || `Securities sold through ${it.payer}`, box: long ? 'E' : 'B', acq: r.acq ? shortDate(r.acq) : (r.inherited ? 'Inherited' : 'Various'), sold: r.sold ? shortDate(r.sold) : 'Per 1099-B', proceeds: n(it.amount), cost: n(r.basis), gain: n(it.amount) - n(r.basis) };
    });
    const schc = items.filter(it => (resp[it.id] || {}).mode === 'biz' && n(resp[it.id].exp)).map(it => ({ payer: it.payer, gross: n(it.amount), costs: n(resp[it.id].exp), profit: n(it.amount) - n(resp[it.id].exp) }));
    const L = k => [res.base.lines[k], irs.calc.lines[k], you.calc.lines[k]];
    const LB = { wages: 'wages', taxableInt: 'interest', ordDiv: 'dividends', pension: 'retirement income', ssTaxable: 'taxable Social Security', capGain: 'capital gain or loss', sch1Add: 'business and other income' };
    const approx = ctx.approx ? [['Income already on your return', [0, 1, 2].map(() => res.base.lines.totalIncome)],
      ...Object.keys(LB).map(k => [`Added ${LB[k]}`, [0, irs.calc.lines[k] - res.base.lines[k], you.calc.lines[k] - res.base.lines[k]]]).filter(([, v]) => v[1] || v[2])] : null;
    const comp = approx ? [...approx, ...[
      ['Adjustments', L('adjustments')], ['Adjusted gross income', L('agi')], ['Deduction', L('deduction')], ['Qualified business income deduction', L('qbi')],
      ['Taxable income', L('ti')], ['Tax', L('tax')], ['Credits', [0, 1, 2].map(i => L('ctc')[i] + L('otherCredits')[i])],
      ['Self-employment tax', L('seTax')], ['Additional Medicare tax', L('addlMedicare')], ['Net investment income tax', L('niit')], ['10% tax on early distributions', L('earlyDist')],
      ['Total tax', L('totalTax')], ['Refundable credits', L('refundable')]].filter(([k, v]) => v.some(x => x) || ['Adjusted gross income', 'Taxable income', 'Tax', 'Total tax'].includes(k))] : [
      ['Wages', L('wages')], ['Taxable interest', L('taxableInt')], ['Ordinary dividends', L('ordDiv')], ['Pensions and IRAs', [0, 1, 2].map(i => L('ira')[i] + L('pension')[i])],
      ['Taxable Social Security', L('ssTaxable')], ['Capital gain or loss', L('capGain')], ['Business and other income', L('sch1Add')],
      ['Adjustments', L('adjustments')], ['Adjusted gross income', L('agi')], ['Deduction', L('deduction')], ['Qualified business income deduction', L('qbi')],
      ['Taxable income', L('ti')], ['Tax', L('tax')], ['Credits', [0, 1, 2].map(i => L('ctc')[i] + L('otherCredits')[i])],
      ['Self-employment tax', L('seTax')], ['Additional Medicare tax', L('addlMedicare')], ['Net investment income tax', L('niit')], ['10% tax on early distributions', L('earlyDist')],
      ['Total tax', L('totalTax')], ['Refundable credits', L('refundable')],
    ].filter(([k, v]) => v.some(x => x) || ['Adjusted gross income', 'Taxable income', 'Tax', 'Total tax'].includes(k));
    const contents = ['Statement letter', 'Corrected tax computation', ...(f8949.length ? ['Form 8949 detail'] : []), ...(schc.length ? ['Schedule C summary'] : []), 'Checklist of documents to attach'];
    return { anyNo, letter, docs: [...docs], f8949, schc, comp, contents };
  }

  function letterText(p) {
    const l = p.letter;
    return [l.head.join('\n'), l.greet, l.open, ...l.paras, l.pen, l.close, 'Sincerely,', l.signers.map(s => '__________________________   Date ________\n' + s).join('\n\n')].filter(Boolean).join('\n\n');
  }

  function pdf(jsPDF, ctx) {
    const p = build(ctx);
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = 612, H = 792, M = 60, CW = W - 2 * M;
    let y = M, page = 1;
    const foot = () => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(110); doc.text(`${ctx.name || ''}  ·  Response to CP2000, tax year ${ctx.year}  ·  Page ${page}`, M, H - 34); doc.setTextColor(0); };
    const newPage = () => { foot(); doc.addPage(); page++; y = M; };
    const need = h => { if (y + h > H - 60) newPage(); };
    const text = (s, { size = 10.5, bold = false, gap = 4, indent = 0, color = 0 } = {}) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(color);
      const lines = doc.splitTextToSize(s, CW - indent);
      const lh = size * 1.38;
      for (const ln of lines) { need(lh); doc.text(ln, M + indent, y + size); y += lh; }
      y += gap; doc.setTextColor(0);
    };
    const h = s => { need(40); y += 6; text(s, { size: 15, bold: true, gap: 8 }); };
    const rule = () => { doc.setDrawColor(0); doc.setLineWidth(.6); doc.line(M, y, W - M, y); y += 10; };
    const table = (cols, rows, widths, align) => {
      const lh = 15;
      const drawRow = (cells, bold) => {
        doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(9.5);
        const wrapped = cells.map((c, i) => doc.splitTextToSize(String(c), widths[i] - 6));
        const hgt = Math.max(...wrapped.map(w => w.length)) * 12 + 5;
        need(hgt + 2);
        let x = M;
        wrapped.forEach((w, i) => {
          w.forEach((ln, j) => doc.text(ln, align[i] === 'r' ? x + widths[i] - 4 : x + 2, y + 11 + j * 12, align[i] === 'r' ? { align: 'right' } : undefined));
          x += widths[i];
        });
        y += hgt; doc.setDrawColor(190); doc.setLineWidth(.4); doc.line(M, y, W - M, y); y += 2;
      };
      drawRow(cols, true); rows.forEach(r => drawRow(r, false)); y += lh * .4;
    };

    doc.setFillColor(255, 230, 0); doc.rect(M, y, 8, 30, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text('Response to Notice CP2000', M + 18, y + 22);
    y += 48;
    text(`${ctx.name || 'Your name'}  ·  Tax year ${ctx.year}  ·  Notice dated ${longDate(ctx.noticeDate)}`, { size: 11 });
    text(`Send by ${longDate(ctx.dueDate)}`, { size: 11, bold: true, gap: 14 });
    rule();
    h('What to do');
    const steps = [
      `On the notice's own response page, tick "${p.anyNo ? 'I do not agree with some or all of the proposed changes' : 'I agree with all of the proposed changes'}".`,
      `Sign and date it${ctx.status === 'mfj' ? ' (both spouses)' : ''} and add a daytime phone number.`,
      'Sign the statement letter in this packet.',
      'Put together: the response page, this packet and the documents on the checklist.',
      'Fax or mail them to the fax number or address on your notice, or upload them through the IRS Documents Upload Tool if your notice offers it. Keep copies and proof of sending.',
    ];
    steps.forEach((s, i) => text(`${i + 1}.  ${s}`, { indent: 0, gap: 3 }));
    y += 6;
    h('The numbers');
    const res = ctx.res;
    table(['', 'Notice proposes', 'Corrected'], [
      ['Additional tax', $$(res.irs.increase), $$(res.you.increase)],
      ['Accuracy-related penalty', $$(res.irs.penalty), $$(res.you.penalty)],
      ...(res.irs.addWithheld || res.you.addWithheld ? [['Withholding on these forms', $$(-res.irs.addWithheld), $$(-res.you.addWithheld)]] : []),
      ['Interest, estimated to ' + longDate(ctx.dueDate), $$(res.irs.interest, true), $$(res.you.interest, true)],
      ['Total', $$(res.irs.total, true), $$(res.you.total, true)],
    ], [CW - 220, 110, 110], ['l', 'r', 'r']);
    text('Interest here is an estimate at the IRS underpayment rates for each quarter. The IRS will compute the exact amount.', { size: 9, color: 90 });
    h('In this packet');
    p.contents.forEach(s => text('·  ' + s, { gap: 2 }));
    y += 18;
    text('Prepared with Basis, self-help software. You review, sign and send your own response. Basis is not a tax preparer, enrolled agent or lawyer, does not represent you before the IRS, and cannot promise the outcome.', { size: 8.5, color: 110 });
    newPage();

    p.letter.head.forEach(s => text(s, { gap: 0 }));
    y += 14;
    text(p.letter.greet, { gap: 10 });
    text(p.letter.open, { gap: 10 });
    p.letter.paras.forEach(s => text(s, { gap: 9 }));
    if (p.letter.pen) text(p.letter.pen, { gap: 9 });
    text(p.letter.close, { gap: 10 });
    text('Enclosed: ' + ['the corrected tax computation', ...(p.f8949.length ? ['Form 8949 detail'] : []), ...(p.schc.length ? ['a Schedule C summary'] : [])].join(', ') + ', and the supporting documents listed on the checklist.', { gap: 16 });
    text('Sincerely,', { gap: 26 });
    p.letter.signers.forEach(s => { need(48); doc.setDrawColor(0); doc.line(M, y + 10, M + 220, y + 10); doc.line(M + 260, y + 10, M + 360, y + 10); doc.setFontSize(9); doc.text(s, M, y + 22); doc.text('Date', M + 260, y + 22); y += 44; });
    newPage();

    h(`Corrected tax computation, tax year ${ctx.year}`);
    text(`Filing status: ${{ single: 'Single', mfj: 'Married filing jointly', mfs: 'Married filing separately', hoh: 'Head of household', qss: 'Qualifying surviving spouse' }[ctx.status]}. Figures in whole dollars.`, { size: 9.5, color: 80, gap: 8 });
    table(['Line', 'Your return', 'Notice', 'Corrected'], p.comp.map(([k, v]) => [k, ...v.map(x => $$(x))]), [CW - 270, 90, 90, 90], ['l', 'r', 'r', 'r']);
    if (ctx.approx) text('Your return column uses the totals printed on the notice. Income already on the return is shown as one line.', { size: 9, color: 90 });
    if (p.f8949.length) {
      h('Form 8949 detail');
      text('Box B: short-term, basis not reported to the IRS. Box E: long-term, basis not reported to the IRS.', { size: 9.5, color: 80, gap: 6 });
      table(['Description', 'Box', 'Acquired', 'Sold', 'Proceeds', 'Cost', 'Gain'], p.f8949.map(r => [r.desc, r.box, r.acq, r.sold, $$(r.proceeds), $$(r.cost), $$(r.gain)]), [CW - 368, 34, 66, 66, 70, 66, 66], ['l', 'l', 'l', 'l', 'r', 'r', 'r']);
    }
    if (p.schc.length) {
      h('Schedule C summary');
      table(['Payer', 'Gross', 'Costs', 'Profit'], p.schc.map(r => [r.payer, $$(r.gross), $$(r.costs), $$(r.profit)]), [CW - 240, 80, 80, 80], ['l', 'r', 'r', 'r']);
    }
    need(46 + p.docs.length * 22);
    h('Attach');
    p.docs.forEach(d => { need(18); doc.setDrawColor(0); doc.setLineWidth(.8); doc.rect(M, y + 2, 9, 9); text(d, { indent: 18, gap: 4 }); });
    foot();
    return doc;
  }

  return { build, letterText, pdf, itemText, REASONS, EXCEPTIONS, FORM };
});
