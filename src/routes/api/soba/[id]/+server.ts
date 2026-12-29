import { error } from '@sveltejs/kit';
import { get, run, transaction } from '#lib/server/db.ts';
import { announce, need_member, need_room, room_state } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export function GET({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  return Response.json(room_state(room));
}

export async function PATCH({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  if (room.host_id !== player.id) error(403, 'To lahko spremeni samo gostitelj.');
  run('UPDATE rooms SET tv_photos = ? WHERE id = ?', Number((await request.json()).tv_photos === true), room.id);
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}

/** Closes a party where nothing was logged. Deleting entries first is up to people, so nothing disappears by accident. */
export function DELETE({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  if (room.host_id !== player.id) error(403, 'Žurko lahko zapre samo gostitelj.');
  transaction(() => {
    const used = get(
      `SELECT 1 FROM drinks WHERE room_id = ? AND deleted = 0
       UNION ALL SELECT 1 FROM incidents WHERE room_id = ? AND deleted = 0 AND (ts > 0 OR raw IS NOT NULL)`,
      room.id,
      room.id
    );
    if (used) error(409, 'Žurka ni prazna.');
    run('DELETE FROM players WHERE is_guest = 1 AND id IN (SELECT player_id FROM members WHERE room_id = ?)', room.id);
    for (const table of ['drinks', 'incidents', 'menu', 'drivers', 'members']) run(`DELETE FROM ${table} WHERE room_id = ?`, room.id);
    run('DELETE FROM rooms WHERE id = ?', room.id);
  });
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
