import { error } from '@sveltejs/kit';
import { DEFAULT_TYPES } from '#lib/drinks.ts';
import { run } from '#lib/server/db.ts';
import { announce_player } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Saves the player's usual ratio for one mixed drink. */
export async function PUT({ locals, request }: RequestEvent) {
  const player = need_player(locals);
  const { type_id, ratio } = await request.json();
  if (!DEFAULT_TYPES.find((t) => t.id === type_id)?.mix?.ratios.includes(ratio)) error(400, 'Tega razmerja ne poznam.');
  run('INSERT OR REPLACE INTO mixes (player_id, type_id, ratio) VALUES (?, ?, ?)', player.id, type_id, ratio);
  announce_player(player.id);
  return Response.json({ ok: true });
}
