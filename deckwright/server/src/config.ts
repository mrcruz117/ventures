import path from 'node:path';

export interface BusinessConfig {
  name: string;
  fictitiousNameReg: string;
  address: string;
  state: string;
  launchDate: string;
}

export interface PriceConfig {
  deck: number;
  shed: number;
  pro: number;
}

export interface Config {
  port: number;
  publicUrl: string;
  dataDir: string;
  publicDir: string;
  srcDir: string;
  legalDir: string;
  stripeKey: string;
  stripeWebhookSecret: string;
  stripeApiBase: string;
  resendKey: string;
  mailFrom: string;
  supportEmail: string;
  ownerEmail: string;
  legalFinal: boolean;
  permitChecks: boolean;
  business: BusinessConfig;
  prices: PriceConfig;
  editDays: number;
}

const root = path.join(import.meta.dirname, '..');

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: +(env.PORT || 8080),
    publicUrl: (env.PUBLIC_URL || `http://localhost:${env.PORT || 8080}`).replace(/\/$/, ''),
    dataDir: env.DATA_DIR || path.join(root, 'data'),
    publicDir: env.PUBLIC_DIR || path.join(root, 'public'),
    srcDir: env.DECKWRIGHT_SRC || path.join(root, '..'),
    legalDir: env.LEGAL_DIR || path.join(root, 'legal'),
    stripeKey: env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    stripeApiBase: env.STRIPE_API_BASE || '',
    resendKey: env.RESEND_API_KEY || '',
    mailFrom: env.MAIL_FROM || 'Deckwright <plans@localhost>',
    supportEmail: env.SUPPORT_EMAIL || 'help@localhost',
    ownerEmail: env.OWNER_EMAIL || '',
    legalFinal: env.LEGAL_FINAL === '1',
    permitChecks: env.PERMIT_CHECKS !== '0',
    business: {
      name: (env.BUSINESS_NAME ?? '').trim(),
      fictitiousNameReg: (env.BUSINESS_FICTITIOUS_NAME_REG ?? '').trim(),
      address: (env.BUSINESS_ADDRESS ?? '').trim(),
      state: (env.BUSINESS_STATE ?? '').trim(),
      launchDate: (env.BUSINESS_LAUNCH_DATE ?? '').trim(),
    },
    prices: { deck: 7900, shed: 4900, pro: 14900 },
    editDays: 30,
  };
}

export const config: Config = readConfig();
