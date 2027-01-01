import { player_card } from '#lib/server/players.ts';
import { rooms_of } from '#lib/server/rooms.ts';
import { start_session } from '#lib/server/session.ts';
import { wrapped_season } from '#lib/wrapped.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ locals, cookies, url }: PageServerLoadEvent) {
  if (!locals.player) return { me: null, rooms: [], season: null, has_email: false };
  // Keeps the profile alive on phones that visit at least once a year.
  start_session(cookies, url, locals.player.id);
  const { by_drink: _, ...me } = player_card(locals.player);
  return { me, rooms: rooms_of(locals.player.id), season: wrapped_season(new Date()), has_email: locals.player.email !== null };
}
