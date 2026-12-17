import path from 'node:path';
import { resolveSite } from '../../domain.ts';

export interface BusinessConfig {
  name: string;
  state: string;
  address: string;
}

export interface PriceConfig {
  deck: number;
  shed: number;
  pro: number;
}

export interface Config {
  port: number;
  domain: string | null;
  publicUrl: string;
  dataDir: string;
  publicDir: string;
  srcDir: string;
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
  const port = +(env.PORT || 8080);
  const site = resolveSite({ env, port });
  return {
    port,
    domain: site.domain,
    publicUrl: (env.PUBLIC_URL || site.publicUrl).replace(/\/$/, ''),
    dataDir: env.DATA_DIR || path.join(root, 'data'),
    publicDir: env.PUBLIC_DIR || path.join(root, 'public'),
    srcDir: env.DECKWRIGHT_SRC || path.join(root, '..'),
    stripeKey: env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    stripeApiBase: env.STRIPE_API_BASE || '',
    resendKey: env.RESEND_API_KEY || '',
    mailFrom: env.MAIL_FROM || site.mailFrom,
    supportEmail: env.SUPPORT_EMAIL || site.supportEmail,
    ownerEmail: env.OWNER_EMAIL || '',
    legalFinal: env.LEGAL_FINAL === '1',
    permitChecks: env.PERMIT_CHECKS !== '0',
    business: {
      name: env.BUSINESS_NAME || '[Squire Labs LLC]',
      state: env.BUSINESS_STATE || 'Florida',
      address: env.BUSINESS_ADDRESS || '[Mailing address]',
    },
    prices: { deck: 7900, shed: 4900, pro: 14900 },
    editDays: 30,
  };
}

export const config: Config = readConfig();
