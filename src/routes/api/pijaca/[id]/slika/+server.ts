import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { error } from '@sveltejs/kit';
import type { Drink } from '#lib/drinks.ts';
import { get, PHOTO_DIR, run } from '#lib/server/db.ts';
import { announce, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const drink = get<Drink>('SELECT * FROM drinks WHERE id = ? AND deleted = 0', params.id);
  if (drink === undefined) error(404, 'Te pijače ni več.');
  if (drink.player_id !== player.id && drink.logged_by !== player.id) error(403, 'To ni tvoja pijača.');

  const image = Buffer.from(await request.arrayBuffer());
  if (image.subarray(0, 3).toString('hex') !== 'ffd8ff') error(400, 'To ni slika JPEG.');
  const name = `${crypto.randomUUID()}.jpg`;
  fs.writeFileSync(path.join(PHOTO_DIR, name), image);
  run('UPDATE drinks SET photo = ?, photo_by = ? WHERE id = ?', name, player.id, drink.id);
  if (drink.photo) fs.rmSync(path.join(PHOTO_DIR, drink.photo), { force: true });
  announce(need_room(drink.room_id), { kind: 'change' });
  return Response.json({ photo: name });
}
