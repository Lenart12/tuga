import { error } from '@sveltejs/kit';
import { clean_ratio, is_glass, mixed_abv } from '#lib/drinks.ts';
import { get, run } from '#lib/server/db.ts';
import { need_drink } from '#lib/server/menu.ts';
import { player_xp } from '#lib/server/players.ts';
import { announce, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const { id, player_id, menu_id, ml, mix, ts } = await request.json();
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) error(400, 'Neveljaven zapis.');
  need_member(room.id, player_id);

  // A phone that lost signal repeats the request, so a known id is a success.
  if (get('SELECT 1 FROM drinks WHERE id = ?', id)) return Response.json({ xp: 0 });

  const drink = need_drink(room.id, menu_id);
  if (!is_glass(ml)) error(400, 'Količina naj bo med 10 in 2000 ml.');
  if (mix !== null && clean_ratio(mix) !== mix) error(400, 'Neveljavno razmerje.');
  if (!Number.isFinite(ts)) error(400, 'Neveljaven čas.');
  const now = Date.now();
  const when = Math.min(now, Math.max(room.created, now - 86_400_000, ts));
  const before = player_xp(player.id).total;
  run(
    `INSERT INTO drinks (id, room_id, player_id, logged_by, name, emoji, ml, abv, mix, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, room.id, player_id, player.id, drink.name, drink.emoji, ml, mixed_abv(drink.abv, mix), mix, Math.round(when)
  );
  announce(room, { kind: 'drink', drink_id: id, player_id, logged_by: player.id });
  return Response.json({ xp: player_xp(player.id).total - before });
}
