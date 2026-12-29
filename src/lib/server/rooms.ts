import crypto from 'node:crypto';
import { error } from '@sveltejs/kit';
import { DEFAULT_TYPES, merge_types, units_of, type Drink, type DrinkType } from '../drinks.ts';
import { all, get, run } from './db.ts';
import { incidents_of_room, processing_in_room } from './incidents.ts';
import { drinks_of_room, is_on_shift, mixes_of, plain, player_card, type Player } from './players.ts';

export interface Room {
  id: string;
  title: string;
  host_id: string;
  tv_code: string;
  tv_photos: number;
  created: number;
}

const ADJECTIVES = [
  'zejen', 'razigran', 'glasen', 'zaspan', 'zavaljen', 'vesel', 'zmeden', 'pogumen', 'razposajen', 'nagajiv', 'sumljiv',
  'neustrasen', 'lacen', 'plesoc', 'pojoc', 'romanticen', 'filozofski', 'zamisljen', 'divji', 'puhast', 'penec', 'kisel',
];
const ANIMALS = [
  'medved', 'jez', 'krokodil', 'morskiprasicek', 'svizec', 'lenivec', 'pelikan', 'nosorog', 'volkodlak', 'netopir',
  'rakun', 'jelen', 'polh', 'golob', 'pingvin', 'kenguru', 'bober', 'ligenj', 'merjasec', 'petelin', 'osel', 'kozel',
];
const pick = <T>(list: T[]) => list[crypto.randomInt(list.length)];
const TV_ALPHABET = [...'ABCDEFGHJKMNPQRSTUVWXYZ23456789'];

export const get_room = (id: string) => get<Room>('SELECT * FROM rooms WHERE id = ?', id);
export const get_room_by_tv = (code: string) => get<Room>('SELECT * FROM rooms WHERE tv_code = ?', code.toUpperCase());

export function need_room(id: string): Room {
  const room = get_room(id);
  if (room === undefined) error(404, 'Te žurke ni.');
  return room;
}

export const is_member = (room_id: string, player_id: string) =>
  get('SELECT 1 FROM members WHERE room_id = ? AND player_id = ?', room_id, player_id) !== undefined;

export function need_member(room_id: string, player_id: string) {
  if (!is_member(room_id, player_id)) error(403, 'Nisi na tej žurki.');
}

/** Pictures and videos are for room members, and for the projector while the host allows it. */
export function need_media_access(room_id: string, player: Player | null | undefined, url: URL) {
  const room = need_room(room_id);
  const from_tv = room.tv_photos === 1 && url.searchParams.get('tv') === room.tv_code;
  if (!from_tv && !(player && is_member(room.id, player.id))) error(403, 'Ni dostopa.');
}

export function join_room(room_id: string, player_id: string) {
  run('INSERT OR IGNORE INTO members (room_id, player_id, joined) VALUES (?, ?, ?)', room_id, player_id, Date.now());
}

export function create_room(title: string, host_id: string): Room {
  let id: string;
  do id = `${pick(ADJECTIVES)}-${pick(ANIMALS)}-${crypto.randomInt(100000, 1000000)}`;
  while (get_room(id));
  let tv_code: string;
  do tv_code = Array.from({ length: 6 }, () => pick(TV_ALPHABET)).join('');
  while (get_room_by_tv(tv_code));
  run('INSERT INTO rooms (id, title, host_id, tv_code, created) VALUES (?, ?, ?, ?, ?)', id, title, host_id, tv_code, Date.now());
  join_room(id, host_id);
  return get_room(id)!;
}

const members_of = (room_id: string) =>
  all<Player>(
    'SELECT p.* FROM members m JOIN players p ON p.id = m.player_id WHERE m.room_id = ? ORDER BY m.joined',
    room_id
  );

export const guests_of = (room_id: string) =>
  members_of(room_id)
    .filter((p) => p.is_guest)
    .map(({ id, name, emoji }) => ({ id, name, emoji }));

function room_types(room_id: string): DrinkType[] {
  return merge_types(
    plain(
      all<DrinkType & { owner_id: string }>(
        `SELECT t.id, t.name, t.emoji, t.category, t.ml, t.abv, t.owner_id
         FROM drink_types t JOIN members m ON m.player_id = t.owner_id
         WHERE m.room_id = ? AND t.deleted = 0 ORDER BY t.rowid`,
        room_id
      )
    )
  );
}

/** Deleted types still resolve, because a phone without signal may send them late. */
export function find_type(room_id: string, type_id: string): DrinkType {
  const type =
    DEFAULT_TYPES.find((t) => t.id === type_id) ??
    get<DrinkType>(
      `SELECT t.* FROM drink_types t JOIN members m ON m.player_id = t.owner_id WHERE m.room_id = ? AND t.id = ?`,
      room_id,
      type_id
    );
  if (type === undefined) error(404, 'Te pijače ni na seznamu.');
  return type;
}

function room_players(room_id: string, drinks: Drink[]) {
  return members_of(room_id).map((member) => {
    const { by_drink, ...card } = player_card(member);
    const own = drinks.filter((d) => d.player_id === member.id);
    return {
      ...card,
      is_guest: member.is_guest === 1,
      units: own.reduce((sum, d) => sum + units_of(d), 0),
      drinks: own.length,
      // Own drinks, and for a driver also the assists for the drinks of others.
      room_xp: drinks.reduce((sum, d) => sum + (by_drink[d.id] ?? 0), 0),
      is_driver: is_on_shift(room_id, member.id),
      mixes: mixes_of(member.id),
      last_ts: own[0]?.ts ?? 0,
    };
  });
}

export function room_state(room: Room) {
  const drinks = drinks_of_room(room.id);
  return {
    room: { ...room, tv_photos: room.tv_photos === 1 },
    players: room_players(room.id, drinks),
    drinks: drinks.slice(0, 200),
    incidents: incidents_of_room(room.id, 100),
    processing: processing_in_room(room.id),
    types: room_types(room.id),
  };
}

export function tv_state(room: Room) {
  const drinks = drinks_of_room(room.id);
  const incidents = incidents_of_room(room.id, 1000);
  return {
    room: { id: room.id, title: room.title, tv_code: room.tv_code },
    players: room_players(room.id, drinks),
    drinks: drinks.slice(0, 12).map((d) => (room.tv_photos ? d : { ...d, photo: null })),
    incidents: incidents.slice(0, 5).map((i) => (room.tv_photos ? i : { ...i, media: null })),
    totals: {
      units: drinks.reduce((sum, d) => sum + units_of(d), 0),
      drinks: drinks.length,
      incidents: incidents.length,
      litres: drinks.reduce((sum, d) => sum + d.ml, 0) / 1000,
    },
  };
}

export type RoomState = ReturnType<typeof room_state>;
export type TvState = ReturnType<typeof tv_state>;
export type RoomPlayer = RoomState['players'][number];

export interface LiveEvent {
  kind: 'drink' | 'incident' | 'change';
  drink_id?: string;
  player_id?: string;
  logged_by?: string;
}

/** Carries ids only. Phones and the projector fetch the state they are allowed to see. */
export function announce(room: Pick<Room, 'id' | 'tv_code'>, event: LiveEvent) {
  globalThis.tuga_io?.to(room.id).to(`tv:${room.tv_code}`).emit('live', event);
}

export function announce_player(player_id: string) {
  for (const room of all<Room>(
    'SELECT r.* FROM rooms r JOIN members m ON m.room_id = r.id WHERE m.player_id = ? AND r.created > ?',
    player_id,
    Date.now() - 7 * 86_400_000
  ))
    announce(room, { kind: 'change' });
}

export function rooms_of(player_id: string) {
  return plain(
    all<{ id: string; title: string; created: number; people: number; drinks: number }>(
      `SELECT r.id, r.title, r.created,
         (SELECT COUNT(*) FROM members WHERE room_id = r.id) AS people,
         (SELECT COUNT(*) FROM drinks WHERE room_id = r.id AND deleted = 0) AS drinks
       FROM rooms r JOIN members m ON m.room_id = r.id WHERE m.player_id = ? ORDER BY r.created DESC`,
      player_id
    )
  );
}

export function friends_of(player_id: string) {
  return plain(
    all<Pick<Player, 'id' | 'name' | 'emoji'> & { rooms: number }>(
      `SELECT p.id, p.name, p.emoji, COUNT(*) AS rooms
       FROM members mine JOIN members theirs ON theirs.room_id = mine.room_id
       JOIN players p ON p.id = theirs.player_id
       WHERE mine.player_id = ? GROUP BY p.id ORDER BY rooms DESC, p.name`,
      player_id
    )
  );
}
