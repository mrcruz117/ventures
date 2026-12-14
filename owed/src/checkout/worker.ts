import { handle, type Env } from './server.ts';

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env);
  }
};
