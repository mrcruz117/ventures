"""Harder synthetic certificate layouts for parser robustness tests (not the ACORD form).
Run: python3 scripts/make_variants.py"""
import os
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
OUT = os.path.join(os.path.dirname(__file__), '..', 'test', 'fixtures')

def variant_stacked(path):
    """Mixed case labels, amounts on the line under the label, 2-digit years, 'X' marks,
    left-column text sharing the amount's line, insured name two lines below label."""
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 7)
    c.drawString(40, 760, 'Certificate of Liability Insurance'); c.drawString(470, 770, 'DATE (MM/DD/YYYY)'); c.drawString(470, 760, '9/5/26')
    c.drawString(40, 720, 'PRODUCER'); c.drawString(40, 711, 'Contact: J. Smith'); c.drawString(40, 702, 'Lakeside Risk Advisors')
    c.drawString(40, 672, 'INSURED'); c.drawString(40, 662, 'Ridgeback Concrete Inc.'); c.drawString(40, 653, 'PO Box 9')
    c.drawString(228, 590, 'ADDL'); c.drawString(254, 590, 'SUBR'); c.drawString(228, 581, 'INSD'); c.drawString(254, 581, 'WVD')
    c.drawString(475, 581, 'LIMITS')
    c.drawString(40, 560, 'A'); c.drawString(70, 560, 'X Commercial General Liability'); c.drawString(232, 560, 'X')
    c.drawString(290, 560, 'CGL 1189'); c.drawString(360, 560, '07/01/26'); c.drawString(415, 560, '07/01/27')
    c.drawString(475, 560, 'Each Occurrence')
    c.drawString(70, 551, 'Claims-Made  X Occur'); c.drawString(530, 551, '$1,000,000')
    c.drawString(475, 540, 'Damage to Rented Premises'); c.drawString(530, 531, '$300,000')
    c.drawString(475, 520, 'General Aggregate'); c.drawString(530, 511, '$2,000,000')
    c.drawString(40, 480, 'B'); c.drawString(70, 480, 'Automobile Liability'); c.drawString(290, 480, 'BA 77'); c.drawString(360, 480, '07/01/26'); c.drawString(415, 480, '07/01/27')
    c.drawString(475, 480, 'Combined Single Limit (Ea accident)'); c.drawString(70, 471, 'X Any Auto'); c.drawString(530, 471, '$1,000,000')
    c.drawString(40, 440, 'C'); c.drawString(70, 440, "Workers Compensation and Employers' Liability"); c.drawString(258, 440, 'Y')
    c.drawString(290, 440, 'WC 31'); c.drawString(360, 440, '07/01/26'); c.drawString(415, 440, '07/01/27')
    c.drawString(475, 430, 'E.L. Each Accident'); c.drawString(530, 421, '$500,000')
    c.drawString(40, 390, 'Description of Operations / Locations / Vehicles'); c.drawString(40, 380, 'Job: 14 Elm St.')
    c.drawString(40, 340, 'CERTIFICATE HOLDER'); c.drawString(40, 330, 'Rivera Builders Inc')
    c.save()

def variant_two_page(path):
    """Coverage on page 1, certificate holder only on page 2; dollar amounts without $ sign;
    whole table shifted right and down."""
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 8)
    dx, dy = 20, -40
    c.drawString(40+dx, 760+dy, 'CERTIFICATE OF LIABILITY INSURANCE'); c.drawString(470, 770+dy, 'DATE (MM/DD/YYYY)'); c.drawString(470, 760+dy, '10/02/2026')
    c.drawString(40+dx, 700+dy, 'PRODUCER'); c.drawString(40+dx, 690+dy, 'Peak Insurance Group')
    c.drawString(40+dx, 650+dy, 'INSURED'); c.drawString(40+dx, 640+dy, 'Greenway Landscaping LLC')
    c.drawString(240+dx, 590+dy, 'ADDL'); c.drawString(268+dx, 590+dy, 'SUBR'); c.drawString(240+dx, 580+dy, 'INSD'); c.drawString(268+dx, 580+dy, 'WVD')
    y = 560+dy
    c.drawString(70+dx, y, 'COMMERCIAL GENERAL LIABILITY'); c.drawString(244+dx, y, 'Y'); c.drawString(272+dx, y, 'Y')
    c.drawString(300+dx, y, 'GL-9'); c.drawString(355+dx, y, '04/15/2026'); c.drawString(405+dx, y, '04/15/2027'); c.drawString(460+dx, y, 'EACH OCCURRENCE'); c.drawString(540+dx, y, '2,000,000')
    c.drawString(460+dx, y-12, 'GENERAL AGGREGATE'); c.drawString(540+dx, y-12, '4,000,000')
    y = 500+dy
    c.drawString(70+dx, y, 'UMBRELLA LIAB'); c.drawString(300+dx, y, 'UM-2'); c.drawString(355+dx, y, '04/15/2026'); c.drawString(405+dx, y, '04/15/2027'); c.drawString(460+dx, y, 'EACH OCCURRENCE'); c.drawString(540+dx, y, '5,000,000')
    c.drawString(70+dx, y-12, 'EXCESS LIAB'); c.drawString(460+dx, y-12, 'AGGREGATE'); c.drawString(540+dx, y-12, '5,000,000')
    c.showPage(); c.setFont('Helvetica', 8)
    c.drawString(40, 700, 'DESCRIPTION OF OPERATIONS (continued)'); c.drawString(40, 690, 'Landscape maintenance.')
    c.drawString(40, 640, 'CERTIFICATE HOLDER'); c.drawString(40, 630, 'Harbor View HOA')
    c.save()

def variant_shuffled_remarks(path):
    """Text drawn in random order (content-stream order != reading order), and an additional
    remarks page full of decoy dates and dollar amounts that must not be picked up."""
    import random
    rnd = random.Random(7)
    items = [
        (40, 760, 'CERTIFICATE OF LIABILITY INSURANCE'), (470, 770, 'DATE (MM/DD/YYYY)'), (470, 760, '08/20/2026'),
        (40, 720, 'PRODUCER'), (40, 710, 'Coastal Brokerage'), (40, 670, 'INSURED'), (40, 660, 'Atlas Steel Erectors'),
        (230, 586, 'ADDL'), (258, 586, 'SUBR'), (230, 576, 'INSD'), (258, 576, 'WVD'),
        (70, 556, 'COMMERCIAL GENERAL LIABILITY'), (234, 556, 'Y'), (290, 556, 'GL-1'), (360, 556, '02/01/2026'), (415, 556, '02/01/2027'),
        (475, 556, 'EACH OCCURRENCE'), (545, 556, '$ 1,000,000'), (475, 544, 'GENERAL AGGREGATE'), (545, 544, '$ 2,000,000'),
        (70, 500, 'WORKERS COMPENSATION'), (262, 500, 'Y'), (290, 500, 'WC-1'), (360, 500, '02/01/2026'), (415, 500, '02/01/2027'),
        (475, 488, 'E.L. EACH ACCIDENT'), (545, 488, '$ 1,000,000'),
        (40, 440, 'DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES (ACORD 101 attached)'),
        (40, 380, 'CERTIFICATE HOLDER'), (40, 370, 'Rivera Builders Inc'),
    ]
    rnd.shuffle(items)
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 7)
    for x, y, t in items: c.drawString(x, y, t)
    c.showPage(); c.setFont('Helvetica', 7)
    c.drawString(40, 740, 'ADDITIONAL REMARKS SCHEDULE')
    c.drawString(40, 720, 'Prior policy GENERAL LIABILITY 01/01/2020 01/01/2021 EACH OCCURRENCE $ 500,000')
    c.drawString(40, 708, 'Contract dated 03/03/2024; retention $ 25,000; GENERAL AGGREGATE $ 100,000 (prior term)')
    c.save()

def variant_dash_dates(path):
    """Dates written with dashes and a policy number that looks like a date (CGL-03-11-22)."""
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 7)
    c.drawString(40, 760, 'CERTIFICATE OF LIABILITY INSURANCE'); c.drawString(470, 770, 'DATE (MM/DD/YYYY)'); c.drawString(470, 760, '11-02-2026')
    c.drawString(40, 720, 'PRODUCER'); c.drawString(40, 710, 'Main Street Insurance')
    c.drawString(40, 670, 'INSURED'); c.drawString(40, 660, 'Northgate Framing LLC')
    c.drawString(230, 586, 'ADDL'); c.drawString(258, 586, 'SUBR'); c.drawString(230, 576, 'INSD'); c.drawString(258, 576, 'WVD')
    c.drawString(70, 556, 'COMMERCIAL GENERAL LIABILITY'); c.drawString(234, 556, 'Y')
    c.drawString(285, 556, 'CGL-03-11-22'); c.drawString(360, 556, '05-01-2026'); c.drawString(415, 556, '05-01-2027')
    c.drawString(475, 556, 'EACH OCCURRENCE'); c.drawString(545, 556, '$ 1,000,000')
    c.drawString(475, 544, 'GENERAL AGGREGATE'); c.drawString(545, 544, '$ 2,000,000')
    c.drawString(70, 500, 'AUTOMOBILE LIABILITY'); c.drawString(285, 500, 'BA-12-01-19'); c.drawString(360, 500, '05-01-2026'); c.drawString(415, 500, '05-01-2027')
    c.drawString(475, 500, 'COMBINED SINGLE LIMIT'); c.drawString(545, 500, '$ 1,000,000')
    c.drawString(40, 440, 'DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES')
    c.drawString(40, 380, 'CERTIFICATE HOLDER'); c.drawString(40, 370, 'Rivera Builders Inc')
    c.save()

def variant_other_rows(path):
    """Two GL rows (insurers A and B), an empty umbrella row, no workers' comp, and a
    professional liability row in the OTHER slot with its own dates and limits."""
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 7)
    c.drawString(40, 760, 'CERTIFICATE OF LIABILITY INSURANCE'); c.drawString(470, 770, 'DATE (MM/DD/YYYY)'); c.drawString(470, 760, '10/10/2026')
    c.drawString(40, 670, 'INSURED'); c.drawString(40, 660, 'Keystone Engineering PLLC')
    c.drawString(230, 586, 'ADDL'); c.drawString(258, 586, 'SUBR'); c.drawString(230, 576, 'INSD'); c.drawString(258, 576, 'WVD')
    c.drawString(40, 556, 'A'); c.drawString(70, 556, 'COMMERCIAL GENERAL LIABILITY'); c.drawString(234, 556, 'Y')
    c.drawString(290, 556, 'GL-A1'); c.drawString(360, 556, '09/01/2026'); c.drawString(415, 556, '09/01/2027')
    c.drawString(475, 556, 'EACH OCCURRENCE'); c.drawString(545, 556, '$ 1,000,000')
    c.drawString(70, 544, "GEN'L AGGREGATE LIMIT APPLIES PER: POLICY PROJECT LOC OTHER:")
    c.drawString(475, 544, 'GENERAL AGGREGATE'); c.drawString(545, 544, '$ 2,000,000')
    c.drawString(40, 526, 'B'); c.drawString(70, 526, 'COMMERCIAL GENERAL LIABILITY (project)')
    c.drawString(290, 526, 'GL-B7'); c.drawString(360, 526, '01/01/2026'); c.drawString(415, 526, '01/01/2027')
    c.drawString(475, 526, 'EACH OCCURRENCE'); c.drawString(545, 526, '$ 500,000')
    c.drawString(70, 480, 'UMBRELLA LIAB   OCCUR'); c.drawString(475, 480, 'EACH OCCURRENCE'); c.drawString(475, 468, 'AGGREGATE')
    c.drawString(40, 440, 'C'); c.drawString(70, 440, 'PROFESSIONAL LIABILITY'); c.drawString(290, 440, 'PL-5'); c.drawString(360, 440, '03/15/2026'); c.drawString(415, 440, '03/15/2027')
    c.drawString(475, 440, 'EACH CLAIM'); c.drawString(545, 440, '$ 2,000,000'); c.drawString(475, 428, 'AGGREGATE'); c.drawString(545, 428, '$ 2,000,000')
    c.drawString(40, 400, 'DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES')
    c.drawString(40, 360, 'CERTIFICATE HOLDER'); c.drawString(40, 350, 'Rivera Builders Inc')
    c.save()

def variant_wc_retention(path):
    """Umbrella row with DED / RETENTION amount on the line below, and the full WC box wording,
    including 'If yes, describe under DESCRIPTION OF OPERATIONS below' with E.L. limits beside it."""
    c = canvas.Canvas(path, pagesize=letter); c.setFont('Helvetica', 7)
    c.drawString(40, 760, 'CERTIFICATE OF LIABILITY INSURANCE'); c.drawString(470, 770, 'DATE (MM/DD/YYYY)'); c.drawString(470, 760, '07/07/2026')
    c.drawString(40, 670, 'INSURED'); c.drawString(40, 660, 'Ironside Steel LLC')
    c.drawString(230, 586, 'ADDL'); c.drawString(258, 586, 'SUBR'); c.drawString(230, 576, 'INSD'); c.drawString(258, 576, 'WVD')
    c.drawString(70, 556, 'COMMERCIAL GENERAL LIABILITY'); c.drawString(234, 556, 'Y'); c.drawString(262, 556, 'Y')
    c.drawString(290, 556, 'GL-1'); c.drawString(360, 556, '06/01/2026'); c.drawString(415, 556, '06/01/2027')
    c.drawString(475, 556, 'EACH OCCURRENCE'); c.drawString(545, 556, '$ 1,000,000'); c.drawString(475, 544, 'GENERAL AGGREGATE'); c.drawString(545, 544, '$ 2,000,000')
    c.drawString(70, 500, 'X UMBRELLA LIAB   X OCCUR'); c.drawString(290, 500, 'UMB-1'); c.drawString(360, 500, '06/01/2026'); c.drawString(415, 500, '06/01/2027')
    c.drawString(475, 500, 'EACH OCCURRENCE'); c.drawString(545, 500, '$ 5,000,000')
    c.drawString(70, 488, 'EXCESS LIAB   CLAIMS-MADE'); c.drawString(475, 488, 'AGGREGATE'); c.drawString(545, 488, '$ 5,000,000')
    c.drawString(70, 476, 'DED   X RETENTION $ 10,000')
    c.drawString(70, 450, 'WORKERS COMPENSATION'); c.drawString(262, 450, 'Y'); c.drawString(290, 450, 'WC-1'); c.drawString(360, 450, '06/01/2026'); c.drawString(415, 450, '06/01/2027')
    c.drawString(475, 450, 'X PER STATUTE   OTH-ER')
    c.drawString(70, 440, "AND EMPLOYERS' LIABILITY   Y / N")
    c.drawString(70, 430, 'ANY PROPRIETOR/PARTNER/EXECUTIVE OFFICER/MEMBER EXCLUDED?'); c.drawString(250, 430, 'N')
    c.drawString(70, 420, '(Mandatory in NH)')
    c.drawString(70, 410, 'If yes, describe under DESCRIPTION OF OPERATIONS below'); c.drawString(475, 410, 'E.L. EACH ACCIDENT'); c.drawString(545, 410, '$ 1,000,000')
    c.drawString(475, 398, 'E.L. DISEASE - EA EMPLOYEE'); c.drawString(545, 398, '$ 1,000,000')
    c.drawString(40, 370, 'DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES')
    c.drawString(40, 330, 'CERTIFICATE HOLDER'); c.drawString(40, 320, 'Rivera Builders Inc')
    c.save()

def variant_full_form(path):
    """Everything at once, laid out like a full liability certificate (our own drawing, not the
    ACORD form): header disclaimers, producer contact block, NAIC column, every coverage row with
    its checkbox and sub-limit lines, an OTHER row, holder and cancellation boxes."""
    c = canvas.Canvas(path, pagesize=letter)
    def t(x, y, s, size=6.5): c.setFont('Helvetica', size); c.drawString(x, y, s)
    t(40, 770, 'CERTIFICATE OF LIABILITY INSURANCE', 11); t(480, 772, 'DATE (MM/DD/YYYY)'); t(480, 763, '12/01/2026')
    t(40, 752, 'THIS CERTIFICATE IS ISSUED AS A MATTER OF INFORMATION ONLY AND CONFERS NO RIGHTS UPON THE CERTIFICATE HOLDER. THIS')
    t(40, 744, 'CERTIFICATE DOES NOT AFFIRMATIVELY OR NEGATIVELY AMEND, EXTEND OR ALTER THE COVERAGE AFFORDED BY THE POLICIES BELOW.')
    t(40, 736, 'IMPORTANT: If the certificate holder is an ADDITIONAL INSURED, the policy(ies) must have ADDITIONAL INSURED provisions or be endorsed.')
    t(40, 726, 'PRODUCER'); t(320, 726, 'CONTACT NAME:'); t(380, 726, 'Dana Ortiz')
    t(40, 717, 'Summit Insurance Services'); t(320, 717, 'PHONE (A/C, No, Ext): 555-010-2000'); t(470, 717, 'FAX (A/C, No): 555-010-2001')
    t(40, 708, '400 Main St Suite 2'); t(320, 708, 'E-MAIL ADDRESS: certs@summit.example')
    t(40, 699, 'Springfield, ST 00000'); t(320, 699, 'INSURER(S) AFFORDING COVERAGE'); t(540, 699, 'NAIC #')
    t(320, 690, 'INSURER A : Example Mutual Insurance Co'); t(540, 690, '12345')
    t(40, 681, 'INSURED'); t(320, 681, 'INSURER B : Sample Casualty Co'); t(540, 681, '67890')
    t(40, 672, 'Harbor Masonry & Stone, Inc.'); t(320, 672, 'INSURER C :')
    t(40, 663, '12 Quarry Rd'); t(320, 663, 'INSURER D :')
    t(40, 645, 'COVERAGES'); t(200, 645, 'CERTIFICATE NUMBER: 2026-117'); t(420, 645, 'REVISION NUMBER: 1')
    t(40, 636, 'THIS IS TO CERTIFY THAT THE POLICIES OF INSURANCE LISTED BELOW HAVE BEEN ISSUED TO THE INSURED NAMED ABOVE FOR THE POLICY PERIOD')
    t(40, 628, 'INDICATED. LIMITS SHOWN MAY HAVE BEEN REDUCED BY PAID CLAIMS.')
    t(230, 616, 'ADDL'); t(256, 616, 'SUBR'); t(360, 616, 'POLICY EFF'); t(412, 616, 'POLICY EXP')
    t(40, 608, 'INSR LTR'); t(70, 608, 'TYPE OF INSURANCE'); t(230, 608, 'INSD'); t(256, 608, 'WVD'); t(290, 608, 'POLICY NUMBER'); t(360, 608, '(MM/DD/YYYY)'); t(412, 608, '(MM/DD/YYYY)'); t(475, 608, 'LIMITS')
    y = 596
    t(40, y, 'A'); t(70, y, 'X COMMERCIAL GENERAL LIABILITY'); t(234, y, 'Y'); t(260, y, 'Y'); t(290, y, 'CGL 0042871'); t(360, y, '10/01/2026'); t(412, y, '10/01/2027'); t(475, y, 'EACH OCCURRENCE'); t(548, y, '$ 1,000,000')
    t(75, y-9, 'CLAIMS-MADE   X OCCUR'); t(475, y-9, 'DAMAGE TO RENTED PREMISES (Ea occurrence)'); t(548, y-9, '$ 300,000')
    t(475, y-18, 'MED EXP (Any one person)'); t(548, y-18, '$ 10,000')
    t(475, y-27, 'PERSONAL & ADV INJURY'); t(548, y-27, '$ 1,000,000')
    t(70, y-36, "GEN'L AGGREGATE LIMIT APPLIES PER:"); t(475, y-36, 'GENERAL AGGREGATE'); t(548, y-36, '$ 2,000,000')
    t(75, y-45, 'X POLICY   PRO-JECT   LOC'); t(475, y-45, 'PRODUCTS - COMP/OP AGG'); t(548, y-45, '$ 2,000,000')
    t(75, y-54, 'OTHER:')
    y = 532
    t(40, y, 'B'); t(70, y, 'AUTOMOBILE LIABILITY'); t(234, y, 'Y'); t(290, y, 'BA 5512090'); t(360, y, '10/01/2026'); t(412, y, '10/01/2027'); t(475, y, 'COMBINED SINGLE LIMIT (Ea accident)'); t(548, y, '$ 1,000,000')
    t(75, y-9, 'X ANY AUTO'); t(475, y-9, 'BODILY INJURY (Per person)'); t(548, y-9, '$')
    t(75, y-18, 'OWNED AUTOS ONLY   SCHEDULED AUTOS'); t(475, y-18, 'BODILY INJURY (Per accident)'); t(548, y-18, '$')
    t(75, y-27, 'HIRED AUTOS ONLY   NON-OWNED AUTOS ONLY'); t(475, y-27, 'PROPERTY DAMAGE (Per accident)'); t(548, y-27, '$')
    y = 490
    t(40, y, 'A'); t(70, y, 'X UMBRELLA LIAB   X OCCUR'); t(290, y, 'UMB 77120'); t(360, y, '10/01/2026'); t(412, y, '10/01/2027'); t(475, y, 'EACH OCCURRENCE'); t(548, y, '$ 4,000,000')
    t(75, y-9, 'EXCESS LIAB   CLAIMS-MADE'); t(475, y-9, 'AGGREGATE'); t(548, y-9, '$ 4,000,000')
    t(75, y-18, 'DED   X RETENTION $ 10,000'); t(548, y-18, '$')
    y = 455
    t(40, y, 'B'); t(70, y, 'WORKERS COMPENSATION'); t(260, y, 'Y'); t(290, y, 'WC 300921'); t(360, y, '10/01/2026'); t(412, y, '10/01/2027'); t(475, y, 'X PER STATUTE   OTH-ER')
    t(70, y-9, "AND EMPLOYERS' LIABILITY   Y / N"); t(475, y-9, 'E.L. EACH ACCIDENT'); t(548, y-9, '$ 1,000,000')
    t(70, y-18, 'ANY PROPRIETOR/PARTNER/EXECUTIVE'); t(200, y-18, 'N'); t(475, y-18, 'E.L. DISEASE - EA EMPLOYEE'); t(548, y-18, '$ 1,000,000')
    t(70, y-27, 'OFFICER/MEMBER EXCLUDED? (Mandatory in NH)'); t(475, y-27, 'E.L. DISEASE - POLICY LIMIT'); t(548, y-27, '$ 1,000,000')
    t(70, y-36, 'If yes, describe under DESCRIPTION OF OPERATIONS below')
    y = 408
    t(40, y, 'A'); t(70, y, 'Contractors Equipment'); t(290, y, 'IM 4410'); t(360, y, '01/01/2026'); t(412, y, '01/01/2027'); t(475, y, 'Leased/Rented Equip'); t(548, y, '$ 250,000')
    t(40, 390, 'DESCRIPTION OF OPERATIONS / LOCATIONS / VEHICLES (ACORD 101, Additional Remarks Schedule, may be attached if more space is required)')
    t(40, 381, 'Re: Oak St Medical Office. Certificate holder is additional insured on general liability and auto per written contract.')
    t(40, 350, 'CERTIFICATE HOLDER'); t(320, 350, 'CANCELLATION')
    t(40, 340, 'Rivera Builders Inc'); t(320, 340, 'SHOULD ANY OF THE ABOVE DESCRIBED POLICIES BE CANCELLED BEFORE THE EXPIRATION')
    t(40, 331, '10 Main St'); t(320, 331, 'DATE THEREOF, NOTICE WILL BE DELIVERED IN ACCORDANCE WITH THE POLICY PROVISIONS.')
    t(320, 315, 'AUTHORIZED REPRESENTATIVE')
    c.save()

if __name__ == '__main__':
    variant_full_form(os.path.join(OUT, 'variant-full-form.pdf'))
    variant_wc_retention(os.path.join(OUT, 'variant-wc-retention.pdf'))
    variant_other_rows(os.path.join(OUT, 'variant-other-rows.pdf'))
    variant_dash_dates(os.path.join(OUT, 'variant-dash-dates.pdf'))
    variant_shuffled_remarks(os.path.join(OUT, 'variant-shuffled-remarks.pdf'))
    variant_stacked(os.path.join(OUT, 'variant-stacked.pdf'))
    variant_two_page(os.path.join(OUT, 'variant-two-page.pdf'))
    print('ok')
