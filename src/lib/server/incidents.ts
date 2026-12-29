import fs from 'node:fs';
import path from 'node:path';
import { all, get, INCIDENT_DIR, run } from './db.ts';
import { plain } from './players.ts';

export interface Incident {
  id: string;
  player_id: string;
  text: string;
  media: string | null;
  media_type: string | null;
  ts: number;
}

export const MAX_MEDIA = 100 * 1024 ** 2;
/** What a phone may send. Bigger or unusual videos are compressed before they are published. */
export const MAX_UPLOAD = 500 * 1024 ** 2;
/** The disk is shared with other services, so incidents may never fill it. */
export const MAX_TOTAL = 10 * 1024 ** 3;

export const incidents_of_room = (room_id: string, limit: number) =>
  plain(
    all<Incident>(
      `SELECT id, player_id, text, media, media_type, ts FROM incidents
       WHERE room_id = ? AND deleted = 0 AND ts > 0 ORDER BY ts DESC LIMIT ?`,
      room_id,
      limit
    )
  );

/** Videos that are still being compressed. */
export const processing_in_room = (room_id: string) =>
  plain(
    all<Pick<Incident, 'id' | 'player_id'>>(
      'SELECT id, player_id FROM incidents WHERE room_id = ? AND raw IS NOT NULL AND ts = 0 AND deleted = 0 ORDER BY rowid',
      room_id
    )
  );

export const used_space = () => get<{ total: number }>('SELECT COALESCE(SUM(size), 0) AS total FROM incidents')!.total;

/** Returns false when it was already published, so a repeated request does not announce it twice. */
export const publish = (id: string, player_id: string) =>
  run('UPDATE incidents SET ts = ? WHERE id = ? AND player_id = ? AND ts = 0', Date.now(), id, player_id).changes > 0;

export const remove_media = (name: string | null) => {
  if (name) fs.rmSync(path.join(INCIDENT_DIR, name), { force: true });
};

/** The type comes from the content, never from what the phone claims. */
export function media_type_of(head: Buffer): { type: string; extension: string } | null {
  if (head.subarray(0, 3).toString('hex') === 'ffd8ff') return { type: 'image/jpeg', extension: 'jpg' };
  // Browsers play an iPhone .mov only when it is served as MP4, which has the same structure.
  if (head.subarray(4, 8).toString('latin1') === 'ftyp') return { type: 'video/mp4', extension: 'mp4' };
  if (head.subarray(0, 4).toString('hex') === '1a45dfa3') return { type: 'video/webm', extension: 'webm' };
  return null;
}

/**
 * Phones write the location into the udta and meta boxes of an MP4. Renaming them to "free" makes
 * players skip them, and since no size changes, the rest of the file stays valid.
 */
export function drop_location(file: string) {
  const fd = fs.openSync(file, 'r+');
  const header = Buffer.alloc(16);
  const walk = (from: number, to: number) => {
    for (let at = from; at + 8 <= to; ) {
      header.fill(0);
      fs.readSync(fd, header, 0, 16, at);
      const type = header.toString('latin1', 4, 8);
      const short = header.readUInt32BE(0);
      const size = short === 1 ? Number(header.readBigUInt64BE(8)) : short === 0 ? to - at : short;
      if (size < 8) return;
      const end = Math.min(at + size, to);
      if (type === 'moov' || type === 'trak') walk(at + (short === 1 ? 16 : 8), end);
      if (type === 'udta' || type === 'meta') {
        fs.writeSync(fd, Buffer.from('free'), 0, 4, at + 4);
        fs.writeSync(fd, Buffer.alloc(end - at - 8), 0, end - at - 8, at + 8);
      }
      at += size;
    }
  };
  walk(0, fs.fstatSync(fd).size);
  fs.closeSync(fd);
}
