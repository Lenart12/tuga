import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { error } from '@sveltejs/kit';
import { get, INCIDENT_DIR } from '#lib/server/db.ts';
import { need_media_access } from '#lib/server/rooms.ts';
import type { RequestEvent } from './$types';

/** An iPhone plays a video only from a server that can send parts of it. */
export function GET({ params, locals, url, request }: RequestEvent) {
  const incident = get<{ room_id: string; media_type: string }>(
    'SELECT room_id, media_type FROM incidents WHERE media = ? AND deleted = 0',
    params.name
  );
  if (incident === undefined) error(404, 'Tega posnetka ni.');
  need_media_access(incident.room_id, locals.player, url);

  const file = path.join(INCIDENT_DIR, params.name);
  const { size } = fs.statSync(file);
  const headers: Record<string, string> = {
    'content-type': incident.media_type,
    'cache-control': 'private, max-age=86400',
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
  };
  let start = 0;
  let end = size - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  const partial = range !== null && (range[1] !== '' || range[2] !== '');
  if (partial) {
    if (range[1] === '') start = Math.max(0, size - Number(range[2]));
    else {
      start = Number(range[1]);
      if (range[2] !== '') end = Math.min(end, Number(range[2]));
    }
    if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    headers['content-range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['content-length'] = String(end - start + 1);
  const body = Readable.toWeb(fs.createReadStream(file, { start, end })) as unknown as BodyInit;
  return new Response(body, { status: partial ? 206 : 200, headers });
}
