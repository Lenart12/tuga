import { error } from '@sveltejs/kit';
import { run } from '#lib/server/db.ts';
import { change_drink, clean_drink, need_drink, same_name } from '#lib/server/menu.ts';
import { announce, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

function need_access({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  return { room, id: need_drink(room.id, params.drink).id };
}

export async function PUT(event: RequestEvent) {
  const { room, id } = need_access(event);
  const drink = clean_drink(await event.request.json());
  if (same_name(room.id, drink.name, id)) error(409, 'Pijača s tem imenom že obstaja.');
  change_drink(id, drink);
  announce(room, { kind: 'change' });
  return Response.json(need_drink(room.id, id));
}

export function DELETE(event: RequestEvent) {
  const { room, id } = need_access(event);
  run('UPDATE menu SET removed = 1 WHERE id = ?', id);
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
