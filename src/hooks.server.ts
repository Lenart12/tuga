import type { Handle } from '@sveltejs/kit/hooks';
import { player_from_cookies } from '#lib/server/session.ts';

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.player = player_from_cookies(event.cookies);
  return resolve(event);
};
