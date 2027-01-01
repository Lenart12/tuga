import crypto from 'node:crypto';
import { error } from '@sveltejs/kit';
import { clean_ratio, is_glass, normalize, type MenuDrink, type Recipe } from '../drinks.ts';
import { STARTER } from '../starter.ts';
import { all, get, run } from './db.ts';
import { clean_text } from './players.ts';

type Row = Omit<MenuDrink, 'at_once'> & { at_once: number; added_by: string | null; removed: number; changed: number };

const COLUMNS = 'id, name, emoji, abv, mixer, ratio, ml, at_once';
const from_row = ({ at_once, ...row }: Row): MenuDrink => ({ ...row, at_once: at_once === 1 });
const rows_of = (room_id: string) => all<Row>('SELECT * FROM menu WHERE room_id = ? ORDER BY rowid', room_id);

export const menu_of = (room_id: string) =>
  all<Row>(`SELECT ${COLUMNS} FROM menu WHERE room_id = ? AND removed = 0 ORDER BY rowid`, room_id).map(from_row);

/** Removed drinks still resolve, because a phone without signal may send them late. */
export function need_drink(room_id: string, id: unknown): MenuDrink {
  const row = typeof id === 'string' ? get<Row>(`SELECT ${COLUMNS} FROM menu WHERE room_id = ? AND id = ?`, room_id, id) : undefined;
  if (row === undefined) error(404, 'Te pijače ni na meniju.');
  return from_row(row);
}

/** A copy for another party keeps the time of the last change, so the newest version can be told apart. */
export function add_drink(room_id: string, d: Recipe, added_by: string | null, changed = Date.now()): string {
  const id = crypto.randomUUID();
  run(
    'INSERT INTO menu (id, room_id, added_by, name, emoji, abv, mixer, ratio, ml, at_once, changed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, room_id, added_by, d.name, d.emoji, d.abv, d.mixer, d.ratio, d.ml, Number(d.at_once), changed
  );
  return id;
}

/** Changing a removed drink puts it back on the menu. */
export function change_drink(id: string, d: Recipe) {
  run(
    'UPDATE menu SET name = ?, emoji = ?, abv = ?, mixer = ?, ratio = ?, ml = ?, at_once = ?, removed = 0, changed = ? WHERE id = ?',
    d.name, d.emoji, d.abv, d.mixer, d.ratio, d.ml, Number(d.at_once), Date.now(), id
  );
}

export const remove_drink = (id: string) => run('UPDATE menu SET removed = 1, changed = ? WHERE id = ?', Date.now(), id);

export function same_name(room_id: string, name: string, except?: string) {
  return rows_of(room_id).find((row) => row.id !== except && normalize(row.name) === normalize(name));
}

/** A new party gets the menu of the host's latest one, with what people drank there first. */
export function start_menu(room_id: string, host_id: string) {
  const last = get<{ id: string }>(
    `SELECT r.id FROM rooms r JOIN members m ON m.room_id = r.id
     WHERE m.player_id = ? AND r.id <> ? ORDER BY r.created DESC LIMIT 1`,
    host_id,
    room_id
  );
  if (last === undefined) {
    for (const d of STARTER) add_drink(room_id, d, null);
    return;
  }
  const counts = new Map<string, number>();
  for (const { name } of all<{ name: string }>('SELECT name FROM drinks WHERE room_id = ? AND deleted = 0', last.id))
    counts.set(normalize(name), (counts.get(normalize(name)) ?? 0) + 1);
  const count = (row: Row) => counts.get(normalize(row.name)) ?? 0;
  for (const row of rows_of(last.id).filter((r) => r.removed === 0).sort((a, b) => count(b) - count(a))) add_drink(room_id, from_row(row), row.added_by, row.changed);
}

/** What a player added at other parties comes along in its newest version, unless that was to remove it. */
export function bring_own(room_id: string, player_id: string) {
  const known = new Set(rows_of(room_id).map((row) => normalize(row.name)));
  for (const row of all<Row>('SELECT * FROM menu WHERE added_by = ? AND room_id <> ? ORDER BY changed DESC', player_id, room_id)) {
    if (known.has(normalize(row.name))) continue;
    known.add(normalize(row.name));
    if (row.removed === 0) add_drink(room_id, from_row(row), player_id, row.changed);
  }
}

export function clean_drink(body: Record<string, unknown>): Recipe {
  const abv = Number(body.abv);
  const ml = Number(body.ml);
  if (!(abv >= 0 && abv <= 96)) error(400, 'Alkohol naj bo med 0 in 96 %.');
  if (!is_glass(ml)) error(400, 'Količina naj bo med 10 in 2000 ml.');
  const mixer = abv > 0 && typeof body.mixer === 'string' && body.mixer.trim() ? clean_text(body.mixer, 16, 'Dodatek') : null;
  const ratio = mixer ? clean_ratio(body.ratio) : null;
  if (mixer && ratio === null) error(400, 'Neveljavno razmerje.');
  return {
    name: clean_text(body.name, 24, 'Ime pijače'),
    emoji: clean_text(body.emoji, 4, 'Sličica'),
    abv, mixer, ml,
    ratio,
    at_once: abv > 0 && body.at_once === true,
  };
}
