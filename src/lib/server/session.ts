import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { error, type Cookies } from '@sveltejs/kit';
import { DATA_DIR } from './db.ts';
import { get_player, type Player } from './players.ts';

const COOKIE = 'tuga';
const MAX_AGE = 60 * 60 * 24 * 400;

function load_secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(DATA_DIR, 'session-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf-8');
}
const secret = load_secret();

const sign = (value: string) => crypto.createHmac('sha256', secret).update(value).digest('base64url');

export function player_from_cookies(cookies: Cookies): Player | undefined {
  const [id, signature] = (cookies.get(COOKIE) ?? '').split('.');
  if (!id || !signature) return undefined;
  const expected = sign(id);
  if (signature.length !== expected.length) return undefined;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return undefined;
  return get_player(id);
}

export function start_session(cookies: Cookies, url: URL, player_id: string) {
  cookies.set(COOKIE, `${player_id}.${sign(player_id)}`, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    maxAge: MAX_AGE,
  });
}

export function end_session(cookies: Cookies) {
  cookies.delete(COOKIE, { path: '/' });
}

export function need_player(locals: App.Locals): Player {
  if (locals.player === undefined) error(401, 'Najprej povej, kako ti je ime.');
  return locals.player;
}
