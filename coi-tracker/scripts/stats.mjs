// Business stats for the operator. Run on the server: node scripts/stats.mjs [db path]
import { DatabaseSync } from 'node:sqlite';

export function stats(db) {
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  return {
    accounts: one('SELECT COUNT(*) n FROM accounts WHERE is_demo = 0').n,
    demoAccountsLive: one('SELECT COUNT(*) n FROM accounts WHERE is_demo = 1').n,
    pro: one("SELECT COUNT(*) n FROM accounts WHERE plan = 'pro'").n,
    users: one('SELECT COUNT(*) n FROM users u JOIN accounts a ON a.id = u.account_id WHERE a.is_demo = 0').n,
    activeAccounts30d: one("SELECT COUNT(DISTINCT account_id) n FROM certs WHERE uploaded >= datetime('now', '-30 days') AND method != 'sample' AND account_id NOT IN (SELECT id FROM accounts WHERE is_demo = 1)").n,
    vendors: one('SELECT COUNT(*) n FROM vendors WHERE is_sample = 0 AND account_id NOT IN (SELECT id FROM accounts WHERE is_demo = 1)').n,
    certificates: one("SELECT COUNT(*) n FROM certs WHERE method != 'sample' AND account_id NOT IN (SELECT id FROM accounts WHERE is_demo = 1)").n,
    vendorLinkUploads: one("SELECT COUNT(*) n FROM certs WHERE source = 'vendor' AND account_id NOT IN (SELECT id FROM accounts WHERE is_demo = 1)").n,
    signupsByWeek: all("SELECT strftime('%Y-W%W', created) week, COUNT(*) n FROM accounts WHERE is_demo = 0 GROUP BY week ORDER BY week DESC LIMIT 8"),
    last28Days: Object.fromEntries(all("SELECT key, SUM(n) n FROM metrics WHERE day >= date('now', '-28 days') GROUP BY key").map(r => [r.key, r.n])),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = new DatabaseSync(process.argv[2] || process.env.DB_PATH || 'data/coi.db', { readOnly: true });
  console.log(JSON.stringify(stats(db), null, 2));
}
