import { error } from '@sveltejs/kit';
import { add_drink, change_drink, clean_drink, need_drink, same_name } from '#lib/server/menu.ts';
import { announce, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const drink = clean_drink(await request.json());
  const existing = same_name(room.id, drink.name);
  if (existing?.removed === 0) error(409, 'Ta pijača je že na meniju.');
  if (existing) change_drink(existing.id, drink);
  const id = existing?.id ?? add_drink(room.id, drink, player.id);
  announce(room, { kind: 'change' });
  return Response.json(need_drink(room.id, id));
}
