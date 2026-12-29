import { redirect } from '@sveltejs/kit';
import { mixes_of, personal_types } from '#lib/server/players.ts';
import type { PageServerLoadEvent } from './$types';

export function load({ locals, url }: PageServerLoadEvent) {
  if (!locals.player) redirect(303, '/');
  const back = url.searchParams.get('nazaj') ?? '/';
  return { types: personal_types(locals.player.id), mixes: mixes_of(locals.player.id), back: /^\/soba\/[a-z0-9-]+$/.test(back) ? back : '/' };
}
