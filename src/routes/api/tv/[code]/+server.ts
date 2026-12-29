import { error } from '@sveltejs/kit';
import { get_room_by_tv, tv_state } from '#lib/server/rooms.ts';
import type { RequestEvent } from './$types';

export function GET({ params }: RequestEvent) {
  const room = get_room_by_tv(params.code);
  if (room === undefined) error(404, 'Žurke s to kodo ni.');
  return Response.json(tv_state(room));
}
