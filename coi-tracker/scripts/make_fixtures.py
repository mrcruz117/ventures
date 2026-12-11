"""Generate synthetic certificate-of-liability-insurance PDFs for tests.

These are our own simplified look-alikes laid out like a typical liability
certificate (they are NOT the ACORD form). Run: python3 scripts/make_fixtures.py
"""
import os
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter

OUT = os.path.join(os.path.dirname(__file__), "..", "test", "fixtures")

def build(path, d, form=False):
    c = canvas.Canvas(path, pagesize=letter)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(40, 760, "CERTIFICATE OF LIABILITY INSURANCE")
    c.setFont("Helvetica", 6)
    c.drawString(40, 750, "SYNTHETIC TEST FIXTURE - NOT A REAL CERTIFICATE")
    c.setFont("Helvetica", 7)
    fields = []

    def val(x, y, text, name, w=60):
        if text is None or text == "":
            return
        if form:
            fields.append((name, x, y, text, w))
        else:
            c.drawString(x, y, text)

    c.drawString(470, 770, "DATE (MM/DD/YYYY)")
    val(470, 760, d["issued"], "issue_date")
    c.drawString(40, 720, "PRODUCER")
    val(40, 710, d["producer"], "producer_name", 200)
    c.drawString(40, 700, "100 Agency Way, Springfield")
    c.drawString(40, 670, "INSURED")
    val(40, 660, d["insured"], "insured_name", 200)
    c.drawString(40, 650, "55 Shop Rd, Springfield")
    c.drawString(320, 720, "INSURER(S) AFFORDING COVERAGE")
    c.drawString(320, 710, "INSURER A : Example Mutual Insurance Co")
    c.drawString(320, 700, "INSURER B : Sample Casualty Co")

    c.drawString(40, 600, "COVERAGES")
    c.drawString(230, 586, "ADDL"); c.drawString(258, 586, "SUBR")
    c.drawString(40, 576, "INSR LTR"); c.drawString(70, 576, "TYPE OF INSURANCE")
    c.drawString(230, 576, "INSD"); c.drawString(258, 576, "WVD")
    c.drawString(290, 576, "POLICY NUMBER"); c.drawString(360, 576, "POLICY EFF")
    c.drawString(415, 576, "POLICY EXP"); c.drawString(475, 576, "LIMITS")

    def amt(y, v, name):
        if v:
            val(545, y, "$ " + v, name)

    gl = d.get("gl")
    c.drawString(40, 556, "A"); c.drawString(70, 556, "X COMMERCIAL GENERAL LIABILITY")
    if gl:
        val(234, 556, gl.get("addl", ""), "gl_addl", 12)
        val(262, 556, gl.get("subr", ""), "gl_subr", 12)
        val(290, 556, "GL-55501", "gl_policy")
        val(360, 556, gl["eff"], "gl_eff"); val(415, 556, gl["exp"], "gl_exp")
    c.drawString(475, 556, "EACH OCCURRENCE"); amt(556, gl and gl["occ"], "gl_occ")
    c.drawString(70, 544, "CLAIMS-MADE  X OCCUR")
    c.drawString(475, 544, "DAMAGE TO RENTED PREMISES"); amt(544, gl and "100,000", "gl_dmg")
    c.drawString(475, 532, "MED EXP (Any one person)"); amt(532, gl and "5,000", "gl_med")
    c.drawString(475, 520, "PERSONAL & ADV INJURY"); amt(520, gl and gl["occ"], "gl_pai")
    c.drawString(70, 508, "GEN'L AGGREGATE LIMIT APPLIES PER: X POLICY")
    c.drawString(475, 508, "GENERAL AGGREGATE"); amt(508, gl and gl["agg"], "gl_agg")
    c.drawString(475, 496, "PRODUCTS - COMP/OP AGG"); amt(496, gl and gl["agg"], "gl_prod")

    au = d.get("auto")
    c.drawString(40, 476, "B"); c.drawString(70, 476, "AUTOMOBILE LIABILITY")
    if au:
        val(290, 476, "AU-7731", "au_policy")
        val(360, 476, au["eff"], "au_eff"); val(415, 476, au["exp"], "au_exp")
    c.drawString(475, 476, "COMBINED SINGLE LIMIT (Ea accident)"); amt(466, au and au["csl"], "au_csl")
    c.drawString(70, 456, "X ANY AUTO"); c.drawString(475, 452, "BODILY INJURY (Per person)")

    um = d.get("umb")
    c.drawString(40, 432, "A"); c.drawString(70, 432, "X UMBRELLA LIAB   X OCCUR")
    if um:
        val(290, 432, "UM-1200", "um_policy")
        val(360, 432, um["eff"], "um_eff"); val(415, 432, um["exp"], "um_exp")
    c.drawString(475, 432, "EACH OCCURRENCE"); amt(432, um and um["occ"], "um_occ")
    c.drawString(70, 420, "EXCESS LIAB   CLAIMS-MADE")
    c.drawString(475, 420, "AGGREGATE"); amt(420, um and um["occ"], "um_agg")

    wc = d.get("wc")
    c.drawString(40, 396, "B"); c.drawString(70, 396, "WORKERS COMPENSATION")
    c.drawString(70, 386, "AND EMPLOYERS' LIABILITY  Y/N")
    if wc:
        val(262, 396, wc.get("subr", ""), "wc_subr", 12)
        val(290, 396, "WC-9001", "wc_policy")
        val(360, 396, wc["eff"], "wc_eff"); val(415, 396, wc["exp"], "wc_exp")
    c.drawString(475, 396, "X PER STATUTE   OTH-ER")
    c.drawString(475, 384, "E.L. EACH ACCIDENT"); amt(384, wc and wc["el"], "wc_el")
    c.drawString(475, 372, "E.L. DISEASE - EA EMPLOYEE"); amt(372, wc and wc["el"], "wc_ee")
    c.drawString(475, 360, "E.L. DISEASE - POLICY LIMIT"); amt(360, wc and wc["el"], "wc_pl")

    c.drawString(40, 330, "DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES")
    val(40, 320, d.get("desc", ""), "desc", 400)
    c.drawString(40, 280, "CERTIFICATE HOLDER")
    val(40, 270, d["holder"], "holder", 200)
    c.drawString(320, 280, "CANCELLATION")
    c.drawString(320, 270, "SHOULD ANY OF THE ABOVE DESCRIBED POLICIES BE CANCELLED BEFORE")
    c.drawString(320, 262, "THE EXPIRATION DATE THEREOF, NOTICE WILL BE DELIVERED IN")
    c.drawString(320, 254, "ACCORDANCE WITH THE POLICY PROVISIONS.")

    if form:
        for name, x, y, text, w in fields:
            c.acroForm.textfield(name=name, value=text, x=x, y=y - 2, width=w, height=10,
                                 fontSize=7, borderWidth=0, fillColor=None)
    c.save()

GOOD = dict(
    issued="11/15/2026", producer="Springfield Insurance Agency", insured="Bright Line Electric LLC",
    holder="Rivera Builders Inc", desc="Certificate holder is additional insured per written contract.",
    gl=dict(addl="Y", subr="Y", eff="03/01/2026", exp="03/01/2027", occ="1,000,000", agg="2,000,000"),
    auto=dict(eff="03/01/2026", exp="03/01/2027", csl="1,000,000"),
    umb=dict(eff="03/01/2026", exp="03/01/2027", occ="5,000,000"),
    wc=dict(subr="Y", eff="03/01/2026", exp="03/01/2027", el="1,000,000"),
)
LOW = dict(
    issued="06/02/2026", producer="Corner Insurance", insured="Quick Paint Co",
    holder="Rivera Builders Inc",
    gl=dict(addl="", subr="", eff="06/01/2026", exp="06/01/2027", occ="500,000", agg="1,000,000"),
    auto=dict(eff="06/01/2026", exp="06/01/2027", csl="500,000"),
    wc=dict(subr="", eff="06/01/2026", exp="06/01/2027", el="500,000"),
)
EXPIRED = dict(
    issued="01/10/2025", producer="Harbor Risk Partners", insured="Delta Plumbing Inc",
    holder="Rivera Builders Inc",
    gl=dict(addl="Y", subr="Y", eff="01/01/2025", exp="01/01/2026", occ="1,000,000", agg="2,000,000"),
    auto=dict(eff="01/01/2025", exp="01/01/2026", csl="1,000,000"),
    wc=dict(subr="Y", eff="01/01/2025", exp="01/01/2026", el="1,000,000"),
)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    build(os.path.join(OUT, "good.pdf"), GOOD)
    build(os.path.join(OUT, "low-limits.pdf"), LOW)
    build(os.path.join(OUT, "expired.pdf"), EXPIRED)
    build(os.path.join(OUT, "good-form.pdf"), GOOD, form=True)
    # image-only style PDF: no extractable text
    c = canvas.Canvas(os.path.join(OUT, "blank.pdf"), pagesize=letter)
    c.rect(40, 40, 500, 700); c.save()
    print("ok")
