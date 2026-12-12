"""Tiny static 'build': wraps web/_src/*.html bodies with a shared header/footer.
Run: python3 scripts/partials.py   (outputs into web/)"""
import os, re, glob
ROOT = os.path.join(os.path.dirname(__file__), '..', 'web')
HEAD = '''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{{BASE}}{path}">
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/css/style.css">
{extra}</head>
<body>
<header class="site"><div class="wrap">
  <a class="logo" href="/"><img src="/favicon.svg" alt="" width="22" height="22">CertCheck</a>
  <nav class="site"><a href="/tools/coi-checker">COI checker</a><a href="/tools/coi-request-letter">Request letter</a><a href="/tools/coi-tracking-spreadsheet">Spreadsheet</a><a href="/guides/how-to-read-an-acord-25">ACORD 25 guide</a><a href="/#pricing">Pricing</a><a href="/app/#login">Log in</a></nav>
</div></header>
'''
FOOT = '''<footer class="site"><div class="wrap">
  <p><strong>CertCheck</strong> tracks certificates of insurance for small contractors and <a href="/for/property-managers">property managers</a>, and for <a href="/for/landlords">landlords tracking tenant insurance</a>.
  Free tools: <a href="/tools/coi-checker">COI checker</a> · <a href="/tools/coi-request-letter">COI request letter generator</a> · <a href="/tools/coi-tracking-spreadsheet">COI tracking spreadsheet template</a> · <a href="/guides/how-to-read-an-acord-25">How to read an ACORD 25</a> · <a href="/guides/certificate-holder-vs-additional-insured">Certificate holder vs additional insured</a> · <a href="/guides/waiver-of-subrogation">Waiver of subrogation</a> · <a href="/guides/coi-expiration-tracking">Tracking COI expirations</a> · <a href="/guides/primary-and-non-contributory">Primary &amp; non-contributory</a> · <a href="/guides/acord-25-vs-27-vs-28">ACORD 25 vs 27 vs 28</a>.</p>
  <p>CertCheck is not an insurance company, agent or law firm and does not give legal or insurance advice. A certificate of insurance is evidence of coverage, not coverage itself; confirm endorsements and contract terms with your agent or attorney. <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> (drafts).</p>
</div></footer>
</body>
</html>
'''
for src in glob.glob(os.path.join(ROOT, '_src', '**', '*.html'), recursive=True):
    rel = os.path.relpath(src, os.path.join(ROOT, '_src'))
    body = open(src).read()
    meta = dict(re.findall(r'<!--\s*(\w+):\s*(.*?)\s*-->', body.split('\n\n', 1)[0]))
    body = body.split('\n\n', 1)[1]
    path = '/' + rel.replace('index.html', '').replace('.html', '')
    out = HEAD.format(lang=meta.get('lang', 'en'), title=meta['title'], desc=meta['desc'], path=path, extra=meta.get('extra', '').replace('\\n', '\n') + ('\n' if meta.get('extra') else '')) + body + FOOT
    dst = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    open(dst, 'w').write(out)
    print('built', rel)
