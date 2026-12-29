import { error } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { player_from_cookies } from '#lib/server/session.ts';

const VIDEO_ROUTE = '/api/incident/[id]/posnetek';
const MAX_BODY = 4 * 1024 ** 2;

export const handle: Handle = async ({ event, resolve }) => {
  // The server accepts 100 MB for videos, which other routes would read into memory.
  const { headers } = event.request;
  const too_big = Number(headers.get('content-length')) > MAX_BODY || headers.has('transfer-encoding');
  if (too_big && event.route.id !== VIDEO_ROUTE) error(413, 'To je preveliko.');

  event.locals.player = player_from_cookies(event.cookies);
  return resolve(event);
};
