import { run } from '#lib/server/db.ts';
import { clean_text, create_player } from '#lib/server/players.ts';
import { announce_player } from '#lib/server/rooms.ts';
import { start_session } from '#lib/server/session.ts';
import type { RequestEvent } from './$types';

export async function POST({ request, locals, cookies, url }: RequestEvent) {
  const body = await request.json();
  const name = clean_text(body.name, 20, 'Ime');
  const emoji = clean_text(body.emoji, 4, 'Obraz');
  if (locals.player) {
    run('UPDATE players SET name = ?, emoji = ? WHERE id = ?', name, emoji, locals.player.id);
    announce_player(locals.player.id);
    return Response.json({ id: locals.player.id });
  }
  const player = create_player(name, emoji);
  start_session(cookies, url, player.id);
  return Response.json({ id: player.id });
}
