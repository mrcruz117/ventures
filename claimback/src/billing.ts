const TOKEN_KEY = 'claimback.token';
const LOCAL_KEY = 'claimback.unlocked';

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, v: string | null): void {
  try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* storage blocked */ }
}

interface Json { [k: string]: unknown }

export class Billing {
  readonly live: boolean;
  private api: string;
  private active: boolean;

  constructor(api: string) {
    const v = api.trim();
    this.live = v !== '' && !v.startsWith('%');
    this.api = v === 'self' ? '' : v.replace(/\/$/, '');
    this.active = this.live ? false : read(LOCAL_KEY) === '1';
  }

  unlocked(): boolean { return this.active; }
  canManage(): boolean { return this.live && read(TOKEN_KEY) !== null; }

  private async post(path: string, body?: Json, token?: string): Promise<Json> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(this.api + path, { method: 'POST', headers, body: JSON.stringify(body ?? {}) });
    const j = (await r.json()) as Json;
    if (!r.ok) throw new Error(typeof j.error === 'string' ? j.error : 'Something went wrong');
    return j;
  }

  async init(): Promise<void> {
    if (!this.live) return;
    const params = new URLSearchParams(location.search);
    const session = params.get('session_id');
    if (session) {
      try {
        const j = await this.post('/api/claim', { sessionId: session });
        if (typeof j.token === 'string') write(TOKEN_KEY, j.token);
      } catch { /* shown as locked */ }
      params.delete('session_id');
      const q = params.toString();
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    }
    const token = read(TOKEN_KEY);
    if (!token) return;
    try {
      const r = await fetch(this.api + '/api/me', { headers: { Authorization: 'Bearer ' + token } });
      if (r.status === 401) { write(TOKEN_KEY, null); return; }
      const j = (await r.json()) as Json;
      this.active = j.active === true;
    } catch { this.active = false; }
  }

  async unlock(): Promise<'done' | 'redirect'> {
    if (!this.live) {
      write(LOCAL_KEY, '1');
      this.active = true;
      return 'done';
    }
    const j = await this.post('/api/checkout');
    if (typeof j.url !== 'string') throw new Error('Checkout is unavailable right now');
    location.href = j.url;
    return 'redirect';
  }

  async manage(): Promise<void> {
    const token = read(TOKEN_KEY);
    if (!token) return;
    const j = await this.post('/api/portal', {}, token);
    if (typeof j.url === 'string') location.href = j.url;
  }
}
