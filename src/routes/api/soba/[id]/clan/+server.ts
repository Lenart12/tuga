import { error } from '@sveltejs/kit';
import { get, run } from '#lib/server/db.ts';
import { clean_text, create_player, merge_players } from '#lib/server/players.ts';
import { announce, guests_of, join_room, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Joins the room, optionally taking over a guest a friend was logging for. */
export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  const body = await request.json();

  if (body.guest_name !== undefined) {
    need_member(room.id, player.id);
    const guest = create_player(clean_text(body.guest_name, 20, 'Ime'), '👻', true);
    join_room(room.id, guest.id);
    announce(room, { kind: 'change' });
    return Response.json({ id: guest.id });
  }

  join_room(room.id, player.id);
  if (body.claim !== undefined) {
    if (!guests_of(room.id).some((g) => g.id === body.claim)) error(404, 'Tega gosta ni več.');
    merge_players(body.claim, player.id);
  }
  announce(room, { kind: 'change' });
  return Response.json({ id: player.id });
}

/** Removes a guest added by mistake. */
export async function DELETE({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const { player_id } = await request.json();
  if (!guests_of(room.id).some((g) => g.id === player_id)) error(404, 'Tega gosta ni več.');
  if (get('SELECT 1 FROM drinks WHERE player_id = ? AND deleted = 0', player_id)) error(409, 'Gost že ima pijače.');
  run('UPDATE drinks SET barman = NULL WHERE barman = ?', player_id);
  run('DELETE FROM members WHERE player_id = ?', player_id);
  run('DELETE FROM players WHERE id = ?', player_id);
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
