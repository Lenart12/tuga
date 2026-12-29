import { end_session } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export function POST({ cookies }: RequestEvent) {
  end_session(cookies);
  return Response.json({ ok: true });
}
