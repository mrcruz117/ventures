from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import Color, black
import sys
out=sys.argv[1]
c=canvas.Canvas(out,pagesize=letter); W,H=letter
def stamp():
    c.saveState(); c.setFillColor(Color(.9,.9,.9)); c.rect(0,0,W,40,fill=1,stroke=0); c.setFillColor(Color(.3,.3,.3)); c.setFont('Helvetica-Bold',12)
    c.drawCentredString(W/2,15,'SAMPLE FOR TESTING - MADE-UP PERSON - NOT FROM THE IRS'); c.restoreState()
def head(pg):
    stamp(); c.setFillColor(black); c.setFont('Helvetica-Bold',16); c.drawString(54,H-60,'Sample tax agency notice (test fixture)')
    c.setFont('Helvetica',10)
    y=H-60
    for t in ['Notice  CP2000','Tax year  2024','Notice date  November 30, 2026','Social Security number  XXX-XX-4471','Page %d of 3'%pg]:
        c.drawRightString(W-54,y,t); y-=14
def lines(x,y,rows,size=10,gap=15,font='Helvetica'):
    for r in rows:
        if isinstance(r,tuple):
            c.setFont(font,size); c.drawString(x,y,r[0]); c.drawRightString(W-54,y,r[1])
        else:
            c.setFont('Helvetica-Bold' if r.startswith('#') else font,size+ (2 if r.startswith('#') else 0)); c.drawString(x,y,r.lstrip('#'))
        y-=gap
    return y
head(1)
y=lines(54,H-150,['JORDAN REYES','1450 SAMPLE STREET','ANYTOWN, ST 00000','',
 '#Proposed changes to your 2024 Form 1040','',
 'We received information from third parties that doesn\'t match your return.','If the information is correct, you will owe additional tax, penalty and interest.',''])
y=lines(54,y,['#Summary of proposed changes',('Increase in tax','$11,528.00'),('Accuracy-related penalty (IRC 6662)','$2,306.00'),('Interest charges','$1,719.66'),('Amount due by December 30, 2026','$15,553.66'),'',
 'Respond by December 30, 2026. Complete the response form and send it with any documents.'])
c.showPage()
head(2)
y=lines(54,H-150,['#Information reported to the IRS that doesn\'t match your return',''])
blocks=[
 ['Form 1099-B   HARBOR BROKERAGE LLC   Payer ID XX-XXX4410',('Gross proceeds  Long-term  Cost basis not reported to IRS','$38,250.00'),('Shown on your return','$0.00'),('Difference','$38,250.00')],
 ['Form 1099-K   PAYLINK PAYMENTS INC   Payer ID XX-XXX9921',('Gross amount of payment card/third party network transactions','$9,840.00'),('Shown on your return','$0.00'),('Difference','$9,840.00')],
 ['Form 1099-B   HARBOR BROKERAGE LLC   Payer ID XX-XXX4410',('Gross proceeds  Short-term  Cost basis not reported to IRS','$6,480.00'),('Shown on your return','$0.00'),('Difference','$6,480.00')],
 ['Form 1099-NEC   LAKESIDE DESIGN CO   Payer ID XX-XXX0287',('Nonemployee compensation','$4,200.00'),('Shown on your return','$0.00'),('Difference','$4,200.00')],
 ['Form 1099-INT   NORTH SHORE SAVINGS BANK   Payer ID XX-XXX3350',('Interest income','$418.00'),('Federal income tax withheld','$0.00'),('Shown on your return','$0.00')],
]
for b in blocks:
    c.setFont('Helvetica-Bold',10); c.drawString(54,y,b[0]); y-=15
    y=lines(70,y,b[1:]); y-=8
c.showPage()
head(3)
lines(54,H-150,['#Tax computation','Filing status  Single',('Adjusted gross income  shown on return $72,040.00  corrected','$130,236.00'),('Taxable income  shown on return $57,440.00  corrected','$113,026.00'),('Tax  shown on return $7,651.00  corrected','$17,195.00'),('Self-employment tax  corrected','$1,984.00'),('Total tax  corrected','$19,179.00'),'',
 '#What you need to do','If you agree, sign the response form and pay the amount due.','If you don\'t agree, check the box, explain why, and send supporting documents.'])
c.save()
