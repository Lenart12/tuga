import { error } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { player_from_cookies } from '#lib/server/session.ts';
import { resume } from '#lib/server/transcode.ts';

const VIDEO_ROUTE = '/api/incident/[id]/posnetek';
const MAX_BODY = 4 * 1024 ** 2;

export const init: ServerInit = resume;

export const handle: Handle = async ({ event, resolve }) => {
  // The server accepts 500 MB for videos, which other routes would read into memory.
  const { headers } = event.request;
  const too_big = Number(headers.get('content-length')) > MAX_BODY || headers.has('transfer-encoding');
  if (too_big && event.route.id !== VIDEO_ROUTE) error(413, 'To je preveliko.');

  event.locals.player = player_from_cookies(event.cookies);
  return resolve(event);
};
