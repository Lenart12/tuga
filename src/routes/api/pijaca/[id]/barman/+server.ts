import { error } from '@sveltejs/kit';
import type { Drink } from '#lib/drinks.ts';
import { get, run } from '#lib/server/db.ts';
import { player_xp } from '#lib/server/players.ts';
import { announce, is_member, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Names who went to get the drink, or nobody. Like a photo, it comes from the drinker or from whoever logged the drink. */
export async function PUT({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const drink = get<Drink>('SELECT * FROM drinks WHERE id = ? AND deleted = 0', params.id);
  if (drink === undefined) error(404, 'Te pijače ni več.');
  if (drink.player_id !== player.id && drink.logged_by !== player.id) error(403, 'To ni tvoja pijača.');

  const { barman } = await request.json();
  if (barman !== null) {
    if (typeof barman !== 'string' || !is_member(drink.room_id, barman)) error(400, 'Barmana ni na tej žurki.');
    if (barman === drink.player_id) error(400, 'Po svojo pijačo gre vsak sam.');
  }
  const before = player_xp(player.id).total;
  run('UPDATE drinks SET barman = ? WHERE id = ?', barman, drink.id);
  // A phone that lost signal repeats the request, and the barman should hear about it once.
  const news = barman !== null && barman !== drink.barman;
  announce(need_room(drink.room_id), news ? { kind: 'barman', drink_id: drink.id, player_id: barman, logged_by: player.id } : { kind: 'change' });
  return Response.json({ xp: player_xp(player.id).total - before });
}
