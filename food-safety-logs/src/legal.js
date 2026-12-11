// DRAFT terms and privacy policy. Must be reviewed by a lawyer before launch (see NEEDS-YOU.md).
import { html, page, BRAND } from './html.js';

const UPDATED = '2026-12-11';
const draft = html`<p class="flash warn">Draft, pending legal review. Last updated ${UPDATED}.</p>`;

export function termsPage(base) {
  return page({
    title: `Terms of Service | ${BRAND}`, canonical: `${base}/terms`,
    body: String(html`<article class="guide"><h1>Terms of Service</h1>${draft}
    <h2>1. What ${BRAND} is</h2>
    <p>${BRAND} is a record-keeping tool. It helps you write down temperatures, checks and corrective actions and compares readings against limits taken from the FDA Food Code 2022.</p>
    <h2>2. What ${BRAND} is not</h2>
    <p>${BRAND} is <strong>not food-safety, legal or regulatory advice</strong>, and it is not a substitute for a food safety plan, a certified food protection manager, or your local health department. Your state, county or city may use a different edition of the Food Code or stricter limits. You are responsible for knowing and following the rules that apply to you, for taking accurate readings with a calibrated thermometer, and for the safety of the food you serve.</p>
    <h2>3. Your records</h2>
    <p>You own the records you enter. You can view and export them (print/PDF or CSV) at any time, including after your trial ends or you cancel. We keep your records while your account exists and delete them within 30 days after you ask us to close your account.</p>
    <h2>4. Your kitchen link</h2>
    <p>Anyone with your kitchen link can add entries to your log. Keep it private, and reset it from your account if it is shared by mistake. You are responsible for entries made through your link.</p>
    <h2>5. Billing</h2>
    <p>After the free trial, ${BRAND} costs the price shown at checkout, billed monthly through Stripe until you cancel. You can cancel at any time from the billing page; your plan runs to the end of the paid period. No refunds for partial months unless required by law.</p>
    <h2>6. Acceptable use</h2>
    <p>Don't enter false records, attempt to break or overload the service, or access other customers' data.</p>
    <h2>7. Availability and liability</h2>
    <p>We work to keep ${BRAND} available and your data safe, but the service is provided "as is" without warranties. To the fullest extent allowed by law, our total liability for any claim is limited to the amount you paid us in the 12 months before the claim, and we are not liable for indirect or consequential losses, including inspection results, fines, closures or foodborne illness.</p>
    <h2>8. Changes</h2>
    <p>We may update these terms. We'll post the new date here and, for material changes, tell account owners by email.</p>
    <p><a href="/privacy">Privacy policy</a></p></article>`),
  });
}

export function privacyPage(base) {
  return page({
    title: `Privacy Policy | ${BRAND}`, canonical: `${base}/privacy`,
    body: String(html`<article class="guide"><h1>Privacy Policy</h1>${draft}
    <h2>What we collect</h2>
    <ul><li>Account: your email address, business name, time zone, and a hashed password.</li>
    <li>Log entries: readings, notes, corrective actions and the initials staff enter. We don't ask for staff names, emails or phone numbers.</li>
    <li>Billing: handled by Stripe. We store your Stripe customer and subscription IDs, never your card number.</li>
    <li>Cookies: a login session cookie, a cookie that remembers initials on a kitchen device, and a short-lived message cookie. No advertising or tracking cookies.</li></ul>
    <h2>How we use it</h2>
    <p>Only to run ${BRAND}: storing and showing your records, sending account and billing emails, and keeping the service secure. We don't sell your data or share it with advertisers.</p>
    <h2>Who else processes it</h2>
    <p>Our hosting provider (servers and backups) and Stripe (payments).</p>
    <h2>Your choices</h2>
    <p>You can export your records at any time and ask us to delete your account and data.</p>
    <p><a href="/terms">Terms of Service</a></p></article>`),
  });
}
