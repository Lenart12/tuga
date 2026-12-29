import { clean_email, send_pin } from '#lib/server/pins.ts';
import type { RequestEvent } from './$types';

export async function POST({ request }: RequestEvent) {
  await send_pin(clean_email((await request.json()).email));
  return Response.json({ ok: true });
}
