import crypto from 'node:crypto';
import { run } from '#lib/server/db.ts';
import { announce_player } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import { clean_type } from '#lib/server/types.ts';
import type { RequestEvent } from './$types';

export async function POST({ request, locals }: RequestEvent) {
  const player = need_player(locals);
  const type = clean_type(await request.json());
  const id = crypto.randomUUID();
  run(
    'INSERT INTO drink_types (id, owner_id, name, emoji, category, ml, abv) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id, player.id, type.name, type.emoji, type.category, type.ml, type.abv
  );
  announce_player(player.id);
  return Response.json({ id });
}
