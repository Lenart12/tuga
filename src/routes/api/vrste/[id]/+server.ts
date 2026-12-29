import { run } from '#lib/server/db.ts';
import { announce_player } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import { clean_type } from '#lib/server/types.ts';
import type { RequestEvent } from './$types';

export async function PUT({ params, request, locals }: RequestEvent) {
  const player = need_player(locals);
  const type = clean_type(await request.json());
  run(
    'UPDATE drink_types SET name = ?, emoji = ?, category = ?, ml = ?, abv = ? WHERE id = ? AND owner_id = ?',
    type.name, type.emoji, type.category, type.ml, type.abv, params.id, player.id
  );
  announce_player(player.id);
  return Response.json({ ok: true });
}

export function DELETE({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  run('UPDATE drink_types SET deleted = 1 WHERE id = ? AND owner_id = ?', params.id, player.id);
  announce_player(player.id);
  return Response.json({ ok: true });
}
