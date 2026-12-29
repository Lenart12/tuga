import { error } from '@sveltejs/kit';
import { get, run } from '#lib/server/db.ts';
import { remove_media, type Incident } from '#lib/server/incidents.ts';
import { announce, need_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

/** The reporter or the host. */
export function DELETE({ params, locals }: RequestEvent) {
  const player = need_player(locals);
  const incident = get<Incident & { room_id: string; raw: string | null }>('SELECT * FROM incidents WHERE id = ? AND deleted = 0', params.id);
  if (incident === undefined) return Response.json({ ok: true });
  const room = need_room(incident.room_id);
  if (![incident.player_id, room.host_id].includes(player.id)) error(403, 'To ni tvoj incident.');
  run("UPDATE incidents SET deleted = 1, text = '', media = NULL, raw = NULL, size = 0 WHERE id = ?", incident.id);
  remove_media(incident.media);
  remove_media(incident.raw);
  announce(room, { kind: 'change' });
  return Response.json({ ok: true });
}
