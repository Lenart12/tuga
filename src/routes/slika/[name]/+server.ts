import fs from 'node:fs';
import path from 'node:path';
import { error } from '@sveltejs/kit';
import { get, PHOTO_DIR } from '#lib/server/db.ts';
import { need_media_access } from '#lib/server/rooms.ts';
import type { RequestEvent } from './$types';

export function GET({ params, locals, url }: RequestEvent) {
  const drink = get<{ room_id: string }>('SELECT room_id FROM drinks WHERE photo = ? AND deleted = 0', params.name);
  if (drink === undefined) error(404, 'Te slike ni.');
  need_media_access(drink.room_id, locals.player, url);
  return new Response(fs.readFileSync(path.join(PHOTO_DIR, params.name)), {
    headers: {
      'content-type': 'image/jpeg',
      'cache-control': 'private, max-age=86400',
      'x-content-type-options': 'nosniff',
    },
  });
}
