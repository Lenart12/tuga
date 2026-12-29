import crypto from 'node:crypto';
import { error } from '@sveltejs/kit';
import type { Drink, DrinkType } from '../drinks.ts';
import { compute_xp, level_progress, night_of, title_of, type Shift } from '../xp.ts';
import { all, get, run, transaction } from './db.ts';

export interface Player {
  id: string;
  name: string;
  emoji: string;
  email: string | null;
  is_guest: number;
  created: number;
}

export function clean_text(value: unknown, max: number, what: string): string {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (text.length === 0) error(400, `${what} manjka.`);
  return [...text].slice(0, max).join('');
}

export const get_player = (id: string) => get<Player>('SELECT * FROM players WHERE id = ?', id);

export function create_player(name: string, emoji: string, is_guest = false): Player {
  const id = crypto.randomUUID();
  run('INSERT INTO players (id, name, emoji, is_guest, created) VALUES (?, ?, ?, ?, ?)', id, name, emoji, Number(is_guest), Date.now());
  return get_player(id)!;
}

const DRINK_COLUMNS = 'id, room_id, player_id, logged_by, name, emoji, category, ml, abv, photo, mix, ts';
/** node:sqlite rows have no prototype, which SvelteKit refuses to serialize. */
export const plain = <T extends object>(rows: T[]): T[] => rows.map((row) => ({ ...row }));

export const drinks_of_room = (room_id: string) =>
  plain(all<Drink>(`SELECT ${DRINK_COLUMNS} FROM drinks WHERE room_id = ? AND deleted = 0 ORDER BY ts DESC`, room_id));

export const drinks_of_player = (player_id: string) =>
  plain(all<Drink>(`SELECT ${DRINK_COLUMNS} FROM drinks WHERE player_id = ? AND deleted = 0 ORDER BY ts`, player_id));

export function player_xp(player_id: string) {
  const drinks = all<Drink>(
    `SELECT ${DRINK_COLUMNS} FROM drinks WHERE (player_id = ? OR logged_by = ?) AND deleted = 0
     UNION SELECT ${DRINK_COLUMNS} FROM drinks
     WHERE room_id IN (SELECT room_id FROM drivers WHERE player_id = ?) AND deleted = 0`,
    player_id,
    player_id,
    player_id
  );
  return compute_xp(player_id, drinks, all<Shift>('SELECT room_id, since, until FROM drivers WHERE player_id = ?', player_id));
}

export function is_on_shift(room_id: string, player_id: string) {
  const open = all<Shift>('SELECT since FROM drivers WHERE room_id = ? AND player_id = ? AND until IS NULL', room_id, player_id);
  return open.some((s) => night_of(s.since) === night_of(Date.now()));
}

/** The player's own usual ratios, by drink type. */
export const mixes_of = (player_id: string): Record<string, string> =>
  Object.fromEntries(
    all<{ type_id: string; ratio: string }>('SELECT type_id, ratio FROM mixes WHERE player_id = ?', player_id).map((m) => [m.type_id, m.ratio])
  );

export function player_card(player: Pick<Player, 'id' | 'name' | 'emoji'>) {
  const xp = player_xp(player.id);
  const progress = level_progress(xp.total);
  return {
    id: player.id,
    name: player.name,
    emoji: player.emoji,
    xp: xp.total,
    ...progress,
    title: title_of(progress.level),
    by_drink: xp.by_drink,
  };
}

export const personal_types = (player_id: string) =>
  plain(
    all<DrinkType>(
      'SELECT id, name, emoji, category, ml, abv FROM drink_types WHERE owner_id = ? AND deleted = 0 ORDER BY rowid',
      player_id
    )
  );

/** Moves everything from one player to another: a guest who got a phone, or a second device after sign-in. */
export function merge_players(from: string, to: string) {
  if (from === to) return;
  transaction(() => {
    run('UPDATE drinks SET player_id = ? WHERE player_id = ?', to, from);
    run('UPDATE drinks SET logged_by = ? WHERE logged_by = ?', to, from);
    run('UPDATE incidents SET player_id = ? WHERE player_id = ?', to, from);
    run('UPDATE drink_types SET owner_id = ? WHERE owner_id = ?', to, from);
    run('UPDATE drivers SET player_id = ? WHERE player_id = ?', to, from);
    run('INSERT OR IGNORE INTO mixes SELECT ?, type_id, ratio FROM mixes WHERE player_id = ?', to, from);
    run('DELETE FROM mixes WHERE player_id = ?', from);
    run('UPDATE rooms SET host_id = ? WHERE host_id = ?', to, from);
    run('INSERT OR IGNORE INTO members SELECT room_id, ?, joined FROM members WHERE player_id = ?', to, from);
    run('DELETE FROM members WHERE player_id = ?', from);
    run('DELETE FROM players WHERE id = ?', from);
  });
}
