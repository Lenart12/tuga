import { clean_text } from '#lib/server/players.ts';
import { create_room } from '#lib/server/rooms.ts';
import { need_player } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ request, locals }: RequestEvent) {
  const player = need_player(locals);
  const room = create_room(clean_text((await request.json()).title, 40, 'Ime žurke'), player.id);
  return Response.json({ id: room.id });
}
