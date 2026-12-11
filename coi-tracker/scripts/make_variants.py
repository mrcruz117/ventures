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

if __name__ == '__main__':
    variant_stacked(os.path.join(OUT, 'variant-stacked.pdf'))
    variant_two_page(os.path.join(OUT, 'variant-two-page.pdf'))
    print('ok')
