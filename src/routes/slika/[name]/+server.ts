import fs from 'node:fs';
import path from 'node:path';
import { error } from '@sveltejs/kit';
import { get, PHOTO_DIR } from '#lib/server/db.ts';
import { is_member, need_room } from '#lib/server/rooms.ts';
import type { RequestEvent } from './$types';

/** Photos are for room members, and for the projector while the host allows it. */
export function GET({ params, locals, url }: RequestEvent) {
  const drink = get<{ room_id: string }>('SELECT room_id FROM drinks WHERE photo = ? AND deleted = 0', params.name);
  if (drink === undefined) error(404, 'Te slike ni.');
  const room = need_room(drink.room_id);
  const from_tv = room.tv_photos === 1 && url.searchParams.get('tv') === room.tv_code;
  if (!from_tv && !(locals.player && is_member(room.id, locals.player.id))) error(403, 'Ta slika ni zate.');
  return new Response(fs.readFileSync(path.join(PHOTO_DIR, params.name)), {
    headers: {
      'content-type': 'image/jpeg',
      'cache-control': 'private, max-age=86400',
      'x-content-type-options': 'nosniff',
    },
  });
}
