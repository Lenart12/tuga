import { redirect } from '@sveltejs/kit';
import { player_card } from '#lib/server/players.ts';
import { night_of } from '#lib/xp.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ locals }: PageServerLoadEvent) {
  if (!locals.player) redirect(303, '/');
  const { by_drink: _, ...me } = player_card(locals.player);
  return { me, email: locals.player.email, year: Number(night_of(Date.now()).slice(0, 4)) };
}
