import { error, redirect } from '@sveltejs/kit';
import { all } from '#lib/server/db.ts';
import { drinks_of_player, plain, player_card } from '#lib/server/players.ts';
import { friends_of, rooms_of } from '#lib/server/rooms.ts';
import { build_wrapped } from '#lib/wrapped.ts';
import { night_of } from '#lib/xp.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ locals, params }: PageServerLoadEvent) {
  const { player } = locals;
  if (!player) redirect(303, '/');
  if (!/^20\d\d$/.test(params.year)) error(404, 'Takega leta ni.');
  const year = Number(params.year);

  const drinks = drinks_of_player(player.id);
  const in_year = drinks.filter((d) => night_of(d.ts).startsWith(`${year}-`));
  const party_ids = [...new Set(in_year.map((d) => d.room_id))];
  const shared = new Map<string, number>();
  for (const room_id of party_ids)
    for (const { player_id } of all<{ player_id: string }>('SELECT player_id FROM members WHERE room_id = ?', room_id))
      shared.set(player_id, (shared.get(player_id) ?? 0) + 1);

  const people = plain(friends_of(player.id));
  const friends = people
    .filter((p) => p.id !== player.id && shared.has(p.id))
    .map(({ id, name, emoji }) => ({ name, emoji, rooms: shared.get(id)! }))
    .sort((a, b) => b.rooms - a.rooms);
  const scribes = people
    .filter((p) => p.id !== player.id)
    .map(({ id, name, emoji }) => ({ name, emoji, count: in_year.filter((d) => d.logged_by === id).length }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const { by_drink: _, ...me } = player_card(player);
  const rooms = Object.fromEntries(rooms_of(player.id).map((r) => [r.id, r.title]));
  return { year, me, wrapped: build_wrapped(year, { drinks, rooms, friends, scribes }) };
}
