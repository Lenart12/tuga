import { run } from '#lib/server/db.ts';
import { is_on_shift } from '#lib/server/players.ts';
import { announce, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function PUT({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const driver = (await request.json()).driver === true;
  if (driver && !is_on_shift(room.id, player.id))
    run('INSERT INTO drivers (room_id, player_id, since) VALUES (?, ?, ?)', room.id, player.id, Date.now());
  if (!driver) run('UPDATE drivers SET until = ? WHERE room_id = ? AND player_id = ? AND until IS NULL', Date.now(), room.id, player.id);
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
