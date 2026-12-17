import path from 'node:path';
import { resolveSite } from '../../domain.ts';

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

export interface OffsiteBackupConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  prefix: string;
}

export interface BackupConfig {
  enabled: boolean;
  dir: string;
  intervalMs: number;
  keepDaily: number;
  keepWeekly: number;
  offsite: OffsiteBackupConfig | null;
}

export interface Config {
  port: number;
  domain: string | null;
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
  backup: BackupConfig;
}

const root = path.join(import.meta.dirname, '..');
const HOUR = 3600000;

function positiveNumber(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number`);
  return n;
}

function nonNegativeInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${name} must be a non-negative integer`);
  return n;
}

function readOffsiteConfig(env: NodeJS.ProcessEnv): OffsiteBackupConfig | null {
  const endpoint = (env.BACKUP_OFFSITE_ENDPOINT || '').trim().replace(/\/+$/, '');
  const bucket = (env.BACKUP_OFFSITE_BUCKET || '').trim();
  const accessKeyId = (env.BACKUP_OFFSITE_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (env.BACKUP_OFFSITE_SECRET_ACCESS_KEY || '').trim();
  const anySet = Boolean(endpoint || bucket || accessKeyId || secretAccessKey);
  if (!anySet) return null;
  const missing: string[] = [];
  if (!endpoint) missing.push('BACKUP_OFFSITE_ENDPOINT');
  if (!bucket) missing.push('BACKUP_OFFSITE_BUCKET');
  if (!accessKeyId) missing.push('BACKUP_OFFSITE_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push('BACKUP_OFFSITE_SECRET_ACCESS_KEY');
  if (missing.length > 0) throw new Error(`Incomplete offsite backup config; missing: ${missing.join(', ')}`);
  new URL(endpoint);
  const region = (env.BACKUP_OFFSITE_REGION || 'auto').trim() || 'auto';
  const prefix = (env.BACKUP_OFFSITE_PREFIX ?? 'deckwright').trim().replace(/^\/+|\/+$/g, '');
  return { endpoint, bucket, region, accessKeyId, secretAccessKey, prefix };
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = +(env.PORT || 8080);
  const site = resolveSite({ env, port });
  const dataDir = env.DATA_DIR || path.join(root, 'data');
  const backupDir = env.BACKUP_DIR || (env.DATA_DIR ? `${path.resolve(env.DATA_DIR)}-backups` : path.join(root, 'backups'));
  const intervalHours = positiveNumber(env.BACKUP_INTERVAL_HOURS, 24, 'BACKUP_INTERVAL_HOURS');
  return {
    port,
    domain: site.domain,
    publicUrl: site.publicUrl,
    dataDir,
    publicDir: env.PUBLIC_DIR || path.join(root, 'public'),
    srcDir: env.DECKWRIGHT_SRC || path.join(root, '..'),
    legalDir: env.LEGAL_DIR || path.join(root, 'legal'),
    stripeKey: env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
    stripeApiBase: env.STRIPE_API_BASE || '',
    resendKey: env.RESEND_API_KEY || '',
    mailFrom: site.mailFrom,
    supportEmail: site.supportEmail,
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
    backup: {
      enabled: env.BACKUP_ENABLED !== '0',
      dir: backupDir,
      intervalMs: Math.round(intervalHours * HOUR),
      keepDaily: nonNegativeInt(env.BACKUP_KEEP_DAILY, 14, 'BACKUP_KEEP_DAILY'),
      keepWeekly: nonNegativeInt(env.BACKUP_KEEP_WEEKLY, 8, 'BACKUP_KEEP_WEEKLY'),
      offsite: readOffsiteConfig(env),
    },
  };
}

export const config: Config = readConfig();
