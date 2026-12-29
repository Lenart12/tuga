import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { all, get, INCIDENT_DIR, run } from './db.ts';
import { drop_location, MAX_MEDIA, publish, remove_media, type Incident } from './incidents.ts';
import { announce, need_room } from './rooms.ts';

const exec = promisify(execFile);
const MAX_SIDE = 720;
const MAX_BITRATE = 4_500_000;
const TIME_LIMIT = 30 * 60_000;
/** After this many starts that never finished, the file itself is probably what kills the server. */
const MAX_TRIES = 3;

interface Raw extends Incident {
  room_id: string;
  raw: string;
  raw_tries: number;
  size: number;
}
interface Stream {
  codec_type: string;
  codec_name: string;
  width: number;
  height: number;
  pix_fmt: string;
  color_transfer?: string;
}

// Files come from strangers' phones: the format is fixed and nothing but this file may be opened.
const input = (file: string, type: string) => ['-protocol_whitelist', 'file', '-f', type === 'video/mp4' ? 'mov' : 'matroska', '-i', file];

async function probe(file: string, type: string) {
  const args = ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,pix_fmt,color_transfer', '-of', 'json'];
  const { stdout } = await exec('ffprobe', [...args, ...input(file, type)], { timeout: 30_000 });
  const { streams = [], format } = JSON.parse(stdout) as { streams?: Stream[]; format?: { duration?: string } };
  const video = streams.find((s) => s.codec_type === 'video');
  if (!video) throw new Error('no video');
  return { video, audio: streams.find((s) => s.codec_type === 'audio'), duration: Number(format?.duration) || 0 };
}
const is_hdr = (video: Stream) => ['smpte2084', 'arib-std-b67'].includes(video.color_transfer ?? '');

/** "ready" plays everywhere as it is, "convert" needs work first, "broken" cannot be read. */
export async function check_video(file: string, type: string): Promise<'ready' | 'convert' | 'broken'> {
  try {
    const { video, audio, duration } = await probe(file, type);
    const small = Math.min(video.width, video.height) <= MAX_SIDE && (fs.statSync(file).size * 8) / duration <= MAX_BITRATE;
    const common = type === 'video/mp4' && video.codec_name === 'h264' && video.pix_fmt === 'yuv420p' && !is_hdr(video);
    return small && common && (!audio || audio.codec_name === 'aac') ? 'ready' : 'convert';
  } catch (error) {
    // Without ffmpeg, as on a developer's computer, videos stay as they are.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 'ready';
    return 'broken';
  }
}

async function convert(file: string, type: string, output: string) {
  const { video } = await probe(file, type);
  const side = (own: string, landscape: boolean) => `'if(${landscape ? 'gt(iw,ih)' : 'gte(ih,iw)'},-2,trunc(min(${MAX_SIDE},${own})/2)*2)'`;
  const filters = [`scale=w=${side('iw', true)}:h=${side('ih', false)}`];
  // iPhones record HDR, which looks grey on other screens unless its brightness is mapped.
  if (is_hdr(video))
    filters.push('zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0:peak=5,zscale=t=bt709:m=bt709:r=tv');
  filters.push('format=yuv420p');
  await exec(
    'nice',
    [
      ...['-n', '19', 'ffmpeg', '-nostdin', '-v', 'error', '-y', '-threads', '4', ...input(file, type)],
      ...['-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1', '-vf', filters.join(','), '-fpsmax', '30'],
      ...['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-maxrate', '3M', '-bufsize', '6M', '-threads', '4'],
      ...['-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', '-f', 'mp4', output],
    ],
    { timeout: TIME_LIMIT }
  );
}

async function work(id: string) {
  const waiting = () => get<Raw>('SELECT * FROM incidents WHERE id = ? AND raw IS NOT NULL AND deleted = 0', id);
  const incident = waiting();
  if (incident === undefined) return;
  const raw = path.join(INCIDENT_DIR, incident.raw);
  const converted = path.join(INCIDENT_DIR, `${crypto.randomUUID()}.del`);
  run('UPDATE incidents SET raw_tries = raw_tries + 1 WHERE id = ?', id);
  let done = false;
  try {
    if (incident.raw_tries >= MAX_TRIES) throw new Error('too many tries');
    await convert(raw, incident.media_type!, converted);
    done = fs.statSync(converted).size <= MAX_MEDIA;
  } catch (error) {
    if (waiting()) console.error(`Video ${id}: ${String((error as Error).message).slice(-500)}`);
  }

  // Deleted or replaced in the meantime.
  if (waiting()?.raw !== incident.raw) return fs.rmSync(converted, { force: true });

  let { media_type: type, text } = incident;
  let media: string | null = null;
  if (done) {
    type = 'video/mp4';
    media = `${crypto.randomUUID()}.mp4`;
    fs.renameSync(converted, path.join(INCIDENT_DIR, media));
  } else if (incident.size <= MAX_MEDIA) {
    if (type === 'video/mp4') drop_location(raw);
    media = `${crypto.randomUUID()}.${type === 'video/mp4' ? 'mp4' : 'webm'}`;
    fs.renameSync(raw, path.join(INCIDENT_DIR, media));
  } else {
    type = null;
    text ||= 'Videa ni bilo mogoče obdelati.';
  }
  const size = media ? fs.statSync(path.join(INCIDENT_DIR, media)).size : 0;
  run('UPDATE incidents SET media = ?, media_type = ?, size = ?, text = ?, raw = NULL WHERE id = ?', media, type, size, text, id);
  fs.rmSync(raw, { force: true });
  fs.rmSync(converted, { force: true });
  remove_media(incident.media);
  announce(need_room(incident.room_id), publish(id, incident.player_id) ? { kind: 'incident', player_id: incident.player_id } : { kind: 'change' });
}

let line = Promise.resolve();
/** One at a time, because the computer also runs other services. */
export function enqueue(id: string) {
  line = line.then(() => work(id)).catch((error) => console.error(`Video ${id}:`, error));
}

/** Picks up what a restart interrupted. No upload can be running yet, so temporary files are leftovers. */
export function resume() {
  for (const file of fs.readdirSync(INCIDENT_DIR)) if (file.endsWith('.del')) fs.rmSync(path.join(INCIDENT_DIR, file), { force: true });
  for (const { id } of all<{ id: string }>('SELECT id FROM incidents WHERE raw IS NOT NULL AND deleted = 0 ORDER BY rowid')) enqueue(id);
}
