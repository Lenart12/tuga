import { guests_of, is_member, need_room, room_state } from '#lib/server/rooms.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ params, locals }: PageServerLoadEvent) {
  const room = need_room(params.id);
  const me = locals.player && { id: locals.player.id, name: locals.player.name };
  if (!me || !is_member(room.id, me.id))
    return { title: room.title, me: me ?? null, guests: guests_of(room.id), state: null };
  return { title: room.title, me, guests: [], state: room_state(room) };
}
