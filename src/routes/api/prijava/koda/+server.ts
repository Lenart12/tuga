import { error } from '@sveltejs/kit';
import { get, run } from '#lib/server/db.ts';
import { check_pin, clean_email } from '#lib/server/pins.ts';
import { merge_players, type Player } from '#lib/server/players.ts';
import { start_session } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ request, locals, cookies, url }: RequestEvent) {
  const body = await request.json();
  const email = clean_email(body.email);
  check_pin(email, body.pin);

  const current = locals.player;
  const existing = get<Player>('SELECT * FROM players WHERE email = ?', email);
  if (existing) {
    // Whatever this phone logged before signing in joins the existing profile.
    if (current && current.email === null) merge_players(current.id, existing.id);
    start_session(cookies, url, existing.id);
    return Response.json({ id: existing.id });
  }
  if (!current) error(404, 'S tem naslovom še ni profila. Najprej vpiši ime.');
  run('UPDATE players SET email = ? WHERE id = ?', email, current.id);
  return Response.json({ id: current.id });
}
