import { error } from '@sveltejs/kit';
import { run } from '#lib/server/db.ts';
import { publish } from '#lib/server/incidents.ts';
import { clean_text } from '#lib/server/players.ts';
import { announce, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Without media it is published at once, otherwise when the file arrives. Safe to repeat. */
export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const body = await request.json();
  if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) error(400, 'Neveljaven zapis.');
  const has_text = typeof body.text === 'string' && body.text.trim() !== '';
  if (!has_text && !body.has_media) error(400, 'Dodaj sliko, video ali opis.');

  run(
    `INSERT INTO incidents (id, room_id, player_id, text) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET text = excluded.text
     WHERE incidents.player_id = excluded.player_id AND incidents.ts = 0`,
    body.id, room.id, player.id, has_text ? clean_text(body.text, 280, 'Opis') : ''
  );
  if (!body.has_media && publish(body.id, player.id)) announce(room, { kind: 'incident', player_id: player.id });
  return Response.json({ ok: true });
}
