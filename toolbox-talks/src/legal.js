// DRAFT terms and privacy text. Written as a starting point for a lawyer, not legal advice.
// Every page renders a visible DRAFT banner until LEGAL_FINAL=1 is set after review.
export const TERMS = {
  title: 'Terms of use',
  sections: [
    ['What CrewTalk is', 'CrewTalk provides safety talk content and a tool to record who attended a meeting. The talks are written from OSHA standards and publications and cite their sources. They are general information, not legal advice, and they supplement, not replace, the training your employer must provide, your site-specific safety plan, and the direction of your competent person.'],
    ['Your responsibility', 'You (the employer) are responsible for your safety program, for choosing talks that fit your work, for following the rules that apply in your state, and for the accuracy of what you record (dates, sites, who led the meeting). Check your state plan for rules stricter than federal OSHA.'],
    ['Signatures', 'A worker\'s typed name and finger-drawn signature, with the time it was submitted, are a record of attendance at a meeting. They are not intended as an electronic signature on a contract.'],
    ['Accounts and links', 'Your login link and foreman links work like passwords. Keep them private. You can turn off a foreman link at any time.'],
    ['Payment', 'The Crew plan is billed monthly through Stripe until you cancel. You can cancel at any time from Account → Manage billing; the plan stays active until the end of the paid period. Prices may change with notice.'],
    ['Your records', 'You own the records you create. You can export them (CSV and printable records) and delete your account at any time; deletion is permanent.'],
    ['Availability and liability', 'We work to keep the service available and the content accurate, but provide it "as is". To the extent the law allows, our liability is limited to the amount you paid in the 12 months before a claim.'],
  ],
};

export const PRIVACY = {
  title: 'Privacy',
  sections: [
    ['What we store', 'For the employer account: company name, optional email, trade, and plan. For each meeting: date, site, leader, the talk shown, and any photos of paper sign-in sheets. For each worker who signs: the name they type, their signature image, the language they read the talk in, and the time.'],
    ['Why', 'To give the employer a record of their safety meetings, and to send the optional weekly reminder email. We do not sell personal information and do not use it for advertising.'],
    ['Workers', 'Workers do not create accounts. Their name and signature are stored for their employer\'s records and are visible to the employer and the foreman who ran the meeting. The worker\'s phone may remember their name and language for next time; this stays on the phone.'],
    ['Service providers', 'Payment is handled by Stripe; we do not see or store card numbers. If reminder emails are on, they are sent through an email provider. If talk tailoring is on, the talk text, trade and the foreman\'s notes (not worker names or signatures) are sent to an AI provider to draft the intro.'],
    ['Retention and deletion', 'Records are kept while the account exists, so the employer can meet record-keeping rules (for example, Washington requires safety meeting minutes to be kept for one year). Deleting the account permanently deletes all of its meetings, signatures and photos. Sample (demo) accounts are deleted after 24 hours.'],
    ['Contact', 'Questions or requests about personal data: [contact email — to be added].'],
  ],
};
