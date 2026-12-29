import { error } from '@sveltejs/kit';
import { mixed_abv } from '#lib/drinks.ts';
import { get, run } from '#lib/server/db.ts';
import { mixes_of, player_xp } from '#lib/server/players.ts';
import { announce, find_type, need_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const room = need_room(params.id);
  need_member(room.id, player.id);
  const { id, player_id, type_id, ml, mix, ts } = await request.json();
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) error(400, 'Neveljaven zapis.');
  need_member(room.id, player_id);

  // A phone that lost signal repeats the request, so a known id is a success.
  if (get('SELECT 1 FROM drinks WHERE id = ?', id)) return Response.json({ xp: 0 });

  const type = find_type(room.id, type_id);
  if (ml !== undefined && !(Number.isFinite(ml) && ml >= 5 && ml <= 2000)) error(400, 'Neveljavna količina.');
  const ratio = type.mix ? (mix ?? mixes_of(player_id)[type.id] ?? type.mix.usual) : null;
  if (type.mix && !type.mix.ratios.includes(ratio)) error(400, 'Tega razmerja ne poznam.');
  const abv = type.mix ? mixed_abv(type.mix, ratio) : type.abv;
  const now = Date.now();
  const when = Number.isFinite(ts) ? Math.min(now, Math.max(room.created, now - 86_400_000, ts)) : now;
  const before = player_xp(player.id).total;
  run(
    `INSERT INTO drinks (id, room_id, player_id, logged_by, name, emoji, category, ml, abv, mix, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, room.id, player_id, player.id, type.name, type.emoji, type.category, ml ?? type.ml, abv, ratio, Math.round(when)
  );
  announce(room, { kind: 'drink', drink_id: id, player_id, logged_by: player.id });
  return Response.json({ xp: player_xp(player.id).total - before });
}
