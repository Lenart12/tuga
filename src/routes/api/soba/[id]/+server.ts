import { error } from '@sveltejs/kit';
import { run } from '#lib/server/db.ts';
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
