import { redirect } from '@sveltejs/kit';
import { units_of } from '#lib/drinks.ts';
import { drinks_of_player, player_card } from '#lib/server/players.ts';
import { friends_of } from '#lib/server/rooms.ts';
import { night_of } from '#lib/xp.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ locals }: PageServerLoadEvent) {
  if (!locals.player) redirect(303, '/');
  const year = Number(night_of(Date.now()).slice(0, 4));
  const { player } = locals;
  const friends = friends_of(player.id);
  const people = friends.length ? friends : [player];
  return {
    year,
    me_id: player.id,
    people: people.map((person) => {
      const { by_drink: _, ...card } = player_card(person);
      const drinks = drinks_of_player(person.id).filter((d) => night_of(d.ts).startsWith(`${year}-`));
      return {
        ...card,
        units: drinks.reduce((sum, d) => sum + units_of(d), 0),
        soft: drinks.filter((d) => d.abv === 0).length,
        parties: new Set(drinks.map((d) => d.room_id)).size,
      };
    }),
  };
}
