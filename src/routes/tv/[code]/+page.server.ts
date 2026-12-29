import { error } from '@sveltejs/kit';
import { get_room_by_tv, tv_state } from '#lib/server/rooms.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ params }: PageServerLoadEvent) {
  const room = get_room_by_tv(params.code);
  if (room === undefined) error(404, 'Ta koda ne kaže nobene žurke.');
  return { state: tv_state(room) };
}
