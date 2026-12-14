'use strict';
const path = require('path');
const env = process.env;
const root = path.join(__dirname, '..');
module.exports = {
  port: +(env.PORT || 8080),
  publicUrl: (env.PUBLIC_URL || `http://localhost:${env.PORT || 8080}`).replace(/\/$/, ''),
  dataDir: env.DATA_DIR || path.join(root, 'data'),
  publicDir: env.PUBLIC_DIR || path.join(root, 'public'),
  srcDir: env.DECKWRIGHT_SRC || env.PUBLIC_DIR || path.join(root, 'public'),
  stripeKey: env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
  stripeApiBase: env.STRIPE_API_BASE || '',
  resendKey: env.RESEND_API_KEY || '',
  mailFrom: env.MAIL_FROM || 'Deckwright <plans@localhost>',
  supportEmail: env.SUPPORT_EMAIL || 'help@localhost',
  ownerEmail: env.OWNER_EMAIL || '',
  sessionSecret: env.SESSION_SECRET || 'dev-only-secret',
  legalFinal: env.LEGAL_FINAL === '1',
  business: { name: env.BUSINESS_NAME || '[Company name, LLC]', state: env.BUSINESS_STATE || '[State]', address: env.BUSINESS_ADDRESS || '[Mailing address]' },
  prices: { deck: 7900, shed: 4900, pro: 14900 },
  editDays: 30,
};
