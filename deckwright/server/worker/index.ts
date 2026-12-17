// Cloudflare Worker in front of Deckwright. Static files (site, city pages, the tools) come from
// Cloudflare's edge; checkout, orders, the builder plan and the legal pages go to the server.
const DYNAMIC = /^\/(api\/|order\/|pro(\/|$)|terms$|refunds$|plan-disclaimer$|privacy$|healthz$)/;

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetsBinding;
  ORIGIN: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (!DYNAMIC.test(url.pathname)) return env.ASSETS.fetch(request);
    const origin = new URL(env.ORIGIN);
    const target = new URL(url.pathname + url.search, origin);
    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', 'https');
    const res = await fetch(target, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
      redirect: 'manual',
    });
    return new Response(res.body, res);
  },
};
