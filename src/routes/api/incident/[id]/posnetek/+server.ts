import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { error } from '@sveltejs/kit';
import { get, INCIDENT_DIR, run } from '#lib/server/db.ts';
import { drop_location, MAX_MEDIA, MAX_TOTAL, MAX_UPLOAD, media_type_of, publish, remove_media, used_space, type Incident } from '#lib/server/incidents.ts';
import { announce, need_room } from '#lib/server/rooms.ts';
import { check_video, enqueue } from '#lib/server/transcode.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** Goes straight to the disk, because a few videos at once would not fit in memory. */
export async function POST({ params, locals, request }: RequestEvent) {
  const player = need_player(locals);
  const incident = get<Incident & { room_id: string; raw: string | null }>('SELECT * FROM incidents WHERE id = ? AND deleted = 0', params.id);
  if (incident === undefined) error(404, 'Tega incidenta ni več.');
  if (incident.player_id !== player.id) error(403, 'To ni tvoj incident.');
  const size = Number(request.headers.get('content-length'));
  if (!request.body || !size) error(400, 'Posnetek manjka.');
  if (size > MAX_UPLOAD) error(413, 'Posnetek je prevelik. Največ 500 MB.');
  if (used_space() + size > MAX_TOTAL) error(507, 'Prostor za posnetke je poln. Objavi samo opis.');

  const upload = path.join(INCIDENT_DIR, `${crypto.randomUUID()}.del`);
  try {
    await pipeline(Readable.fromWeb(request.body as ReadableStream), fs.createWriteStream(upload));
    const head = Buffer.alloc(12);
    const fd = fs.openSync(upload, 'r');
    fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    const kind = media_type_of(head);
    if (kind === null) error(400, 'Te datoteke ne poznam. Dodaj sliko ali video.');
    if (kind.type.startsWith('video/')) {
      const state = await check_video(upload, kind.type);
      if (state === 'broken') error(400, 'Tega videa ne znam prebrati. Poskusi z drugim.');
      if (state === 'convert') {
        const raw = `${crypto.randomUUID()}.raw`;
        fs.renameSync(upload, path.join(INCIDENT_DIR, raw));
        run('UPDATE incidents SET raw = ?, raw_tries = 0, media_type = ?, size = ? WHERE id = ?', raw, kind.type, size, incident.id);
        remove_media(incident.raw);
        enqueue(incident.id);
        announce(need_room(incident.room_id), { kind: 'change' });
        return Response.json({ processing: true });
      }
    }
    if (size > MAX_MEDIA) error(413, 'Posnetek je prevelik. Največ 100 MB.');
    if (kind.type === 'video/mp4') drop_location(upload);
    const name = `${crypto.randomUUID()}.${kind.extension}`;
    fs.renameSync(upload, path.join(INCIDENT_DIR, name));
    run('UPDATE incidents SET media = ?, media_type = ?, size = ?, raw = NULL WHERE id = ?', name, kind.type, size, incident.id);
    remove_media(incident.media);
    remove_media(incident.raw);
  } finally {
    fs.rmSync(upload, { force: true });
  }

  const room = need_room(incident.room_id);
  announce(room, publish(incident.id, player.id) ? { kind: 'incident', player_id: player.id } : { kind: 'change' });
  return Response.json({ processing: false });
}
