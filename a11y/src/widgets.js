const f = (c, outcome, what, extra = {}) => ({ c, outcome, what, ...extra });
const UNSAFE = /delete|remove|destroy|log ?out|sign ?out|pay|buy|purchase|checkout|submit|send|publish|cancel (my )?(plan|subscription|account)|unsubscribe|archive|reset/i;

export async function widgetCheck(page) {
  const startUrl = page.url();
  const triggers = await page.evaluate((unsafe) => {
    const a = window.__a11y;
    const re = new RegExp(unsafe, 'i');
    const OPENER = /^[+\s]*(new|create|add|open|invite|share|filter|filters|more|options|menu|edit|details|show)\b/i;
    const els = [...document.querySelectorAll('[aria-haspopup]:not([aria-haspopup=false]),[aria-expanded],[aria-controls],[data-bs-toggle],[data-toggle],[data-dialog],[data-modal],[data-target^="#"],button[popovertarget],button[commandfor]'),
      ...[...document.querySelectorAll('button,[role=button]')].filter((b) => !b.form && OPENER.test(a.name(b)))];
    const seen = new Set();
    return els.filter((e) => {
      if (!a.visible(e) || e.disabled || seen.has(e)) return false;
      seen.add(e);
      return !re.test(a.name(e)) && !(e.tagName === 'A' && e.getAttribute('href') && !e.getAttribute('href').startsWith('#')) && !(e.type === 'submit' && e.form);
    }).slice(0, 8).map((e) => ({ ...a.info(e), expanded: e.getAttribute('aria-expanded'), haspopup: e.getAttribute('aria-haspopup') }));
  }, UNSAFE.source);

  const out = [];
  let tested = 0;
  for (const t of triggers) {
    if (page.url() !== startUrl) await page.goto(startUrl, { waitUntil: 'load' });
    const ok = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el || !window.__a11y.visible(el)) return false;
      window.__vis = new Set([...document.querySelectorAll('body *')].filter((e) => window.__a11y.visible(e)));
      el.focus();
      return document.activeElement === el;
    }, t.selector);
    if (!ok) continue;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    if (page.url() !== startUrl) continue;
    const r = await page.evaluate((sel) => {
      const a = window.__a11y;
      const trig = document.querySelector(sel);
      const shown = [];
      for (const e of document.querySelectorAll('body *')) if (!window.__vis.has(e) && a.visible(e) && !shown.some((s) => s.contains(e))) shown.push(e);
      const isDialog = (e) => e.matches('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]') || (getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > innerWidth * 0.3 && e.getBoundingClientRect().height > innerHeight * 0.2 && [...e.querySelectorAll('button,a[href],input,select,textarea')].length > 0);
      let dialog = null;
      for (const s of shown) { const d = isDialog(s) ? s : s.querySelector('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]'); if (d && a.visible(d)) { dialog = d; break; } }
      window.__dialog = dialog;
      window.__shownW = shown;
      return {
        shownCount: shown.length,
        shownText: shown.map((s) => a.text(s.innerText)).join(' ').slice(0, 60),
        expandedAfter: trig?.getAttribute('aria-expanded'),
        dialog: dialog ? { selector: a.cssPath(dialog), name: a.name(dialog), role: dialog.getAttribute('role') || dialog.tagName.toLowerCase(), modal: dialog.getAttribute('aria-modal') === 'true' || dialog.matches('dialog:modal') || (() => { for (let e = dialog; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e), rr = e.getBoundingClientRect(); if (st.position === 'fixed' && (rr.width >= innerWidth * 0.9 && rr.height >= innerHeight * 0.9 || (e === dialog && rr.width > innerWidth * 0.3 && !e.matches('[role=dialog]:not([aria-modal=true]),dialog:not(:modal)')))) return true; } return [...document.querySelectorAll('body *')].some((e) => e !== dialog && !e.contains(dialog) && getComputedStyle(e).position === 'fixed' && a.visible(e) && e.getBoundingClientRect().width >= innerWidth * 0.9 && e.getBoundingClientRect().height >= innerHeight * 0.9 && /backdrop|overlay|scrim|mask/i.test(e.className + ' ' + e.id)); })(), focusInside: dialog.contains(document.activeElement) } : null,
      };
    }, t.selector);
    if (!r.shownCount) {
      if (t.expanded !== null && r.expandedAfter === t.expanded) continue;
      continue;
    }
    tested++;
    const label = `"${t.name || t.tag}"`;
    if (!r.dialog) {
      if (t.expanded === null && r.expandedAfter === null && !t.haspopup) out.push(f('4.1.2', 'fail', `${label} opens a panel but doesn't tell screen readers it's open (no aria-expanded).`, { where: t.selector, rule: 'disclosure-state' }));
      else if (t.expanded !== null && r.expandedAfter === t.expanded) out.push(f('4.1.2', 'fail', `${label} opens a panel but aria-expanded stays "${t.expanded}".`, { where: t.selector, rule: 'disclosure-state' }));
      else out.push(f('4.1.2', 'pass', `${label} announces its open state with aria-expanded.`));
    } else {
      const d = r.dialog;
      if (!d.focusInside) out.push(f('2.4.3', 'fail', `Opening the ${label} dialog leaves keyboard focus behind it on the page, so keyboard and screen reader users don't know it opened.`, { where: d.selector, rule: 'dialog-focus-in' }));
      else out.push(f('2.4.3', 'pass', `Opening the ${label} dialog moves focus into it.`));
      if (!d.name) out.push(f('4.1.2', 'fail', `The ${label} dialog has no accessible name; give it aria-labelledby pointing at its heading.`, { where: d.selector, rule: 'dialog-name' }));
      if (!['dialog', 'alertdialog'].includes(d.role)) out.push(f('4.1.2', 'fail', `The ${label} popup looks and behaves like a dialog but has no dialog role, so screen readers don't announce it.`, { where: d.selector, rule: 'dialog-role' }));
      if (d.modal && d.focusInside) {
        let escaped = false;
        for (let i = 0; i < 25; i++) {
          await page.keyboard.press('Tab');
          if (await page.evaluate(() => window.__dialog && document.activeElement && document.activeElement !== document.body && !window.__dialog.contains(document.activeElement))) { escaped = true; break; }
        }
        if (escaped) out.push(f('2.4.3', 'fail', `Tabbing out of the ${label} dialog moves focus to the page behind it while the dialog is still open.`, { where: d.selector, rule: 'dialog-focus-escape' }));
      }
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const after = await page.evaluate((sel) => ({
      closed: (window.__shownW || []).every((e) => !window.__a11y.visible(e)),
      focusBack: document.activeElement === document.querySelector(sel),
      focusLost: document.activeElement === document.body || !document.activeElement,
    }), t.selector);
    if (r.dialog) {
      if (!after.closed) out.push(f('2.1.2', 'review', `Escape doesn't close the ${label} dialog. Confirm there is a keyboard-reachable close button.`, { where: r.dialog.selector }));
      else if (!after.focusBack) out.push(f('2.4.3', 'fail', `Closing the ${label} dialog ${after.focusLost ? 'drops focus to the top of the page' : 'moves focus somewhere other than the button that opened it'}, so keyboard users lose their place.`, { where: t.selector, rule: 'dialog-focus-return' }));
      else out.push(f('2.4.3', 'pass', `Closing the ${label} dialog returns focus to the button that opened it.`));
    }
    if (!after.closed) {
      await page.evaluate((sel) => document.querySelector(sel)?.focus(), t.selector);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      if (await page.evaluate(() => (window.__shownW || []).some((e) => window.__a11y.visible(e)))) await page.goto(startUrl, { waitUntil: 'load' });
    }
  }
  if (page.url() !== startUrl) await page.goto(startUrl, { waitUntil: 'load' });
  return out.length || tested ? out : [];
}
