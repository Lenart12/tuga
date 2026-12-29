import fs from 'node:fs';
import path from 'node:path';
import { error } from '@sveltejs/kit';
import type { Drink } from '#lib/drinks.ts';
import { get, PHOTO_DIR, run } from '#lib/server/db.ts';
import { announce, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Undo: the drinker, whoever logged it, or the host. */
export function DELETE({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  const drink = get<Drink>('SELECT * FROM drinks WHERE id = ? AND deleted = 0', params.id);
  if (drink === undefined) return Response.json({ ok: true });
  const room = need_room(drink.room_id);
  if (![drink.player_id, drink.logged_by, room.host_id].includes(player.id)) error(403, 'To ni tvoja pijača.');
  run('UPDATE drinks SET deleted = 1, photo = NULL WHERE id = ?', drink.id);
  if (drink.photo) fs.rmSync(path.join(PHOTO_DIR, drink.photo), { force: true });
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
