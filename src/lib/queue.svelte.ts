import { api, ApiError } from './api.ts';
import { toast } from './toast.svelte.ts';

export interface Pending {
  id: string;
  room_id: string;
  player_id: string;
  menu_id: string;
  ml: number;
  mix: string | null;
  name: string;
  emoji: string;
  ts: number;
  photo?: string;
  /** Who went to get the drink, named after it was logged. Null takes the name back. */
  barman?: string | null;
  /** The drink is on the server, only the photo or the barman is still waiting. */
  sent?: boolean;
}

const KEY = 'tuga-vrsta';
const RETRY = 5_000;

let items = $state.raw<Pending[]>([]);
let busy = false;
let retry: ReturnType<typeof setTimeout> | undefined;
let on_xp: ((xp: number) => void) | undefined;

function store(next: Pending[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Photos can fill the storage. The drinks themselves matter more.
    localStorage.setItem(KEY, JSON.stringify(next.map(({ photo: _, ...item }) => item)));
  }
}
const patch = (id: string, change: Partial<Pending>) => store(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
const remove = (id: string) => store(items.filter((i) => i.id !== id));

const to_blob = async (data_url: string) => (await fetch(data_url)).blob();

/** One request at a time: first the drink, then its barman and its photo, then the item is done. */
async function step(item: Pending) {
  if (!item.sent) {
    const { room_id, id, player_id, menu_id, ml, mix, ts } = item;
    const { xp } = await api<{ xp: number }>('POST', `/api/soba/${room_id}/pijaca`, { id, player_id, menu_id, ml, mix, ts });
    on_xp?.(xp);
    const undone_meanwhile = !items.some((i) => i.id === id);
    if (undone_meanwhile) await api('DELETE', `/api/pijaca/${id}`);
    else patch(id, { sent: true });
  } else if (item.barman !== undefined) {
    const { xp } = await api<{ xp: number }>('PUT', `/api/pijaca/${item.id}/barman`, { barman: item.barman });
    on_xp?.(xp);
    if (items.find((i) => i.id === item.id)?.barman === item.barman) patch(item.id, { barman: undefined });
  } else if (item.photo) {
    await api('POST', `/api/pijaca/${item.id}/slika`, await to_blob(item.photo));
    if (items.find((i) => i.id === item.id)?.photo === item.photo) patch(item.id, { photo: undefined });
  } else {
    remove(item.id);
  }
}

async function flush() {
  if (busy) return;
  busy = true;
  clearTimeout(retry);
  while (items.length > 0) {
    const item = items[0];
    try {
      await step(item);
    } catch (error) {
      const refused = error instanceof ApiError && error.status < 500 && error.status !== 429;
      if (!refused) {
        retry = setTimeout(flush, RETRY);
        break;
      }
      toast.show(error.message);
      remove(item.id);
    }
  }
  busy = false;
}

export const queue = {
  get items() {
    return items;
  },
  start(xp_listener: (xp: number) => void) {
    on_xp = xp_listener;
    items = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    flush();
    window.addEventListener('online', flush);
    return () => {
      on_xp = undefined;
      window.removeEventListener('online', flush);
    };
  },
  add(drinks: Pending[]) {
    store([...items, ...drinks]);
    flush();
  },
  add_photo(drinks: Pending[], photo: string) {
    const waiting = new Set(items.map((i) => i.id));
    store([
      ...items.map((i) => (drinks.some((d) => d.id === i.id) ? { ...i, photo } : i)),
      ...drinks.filter((d) => !waiting.has(d.id)).map((d) => ({ ...d, photo, sent: true })),
    ]);
    flush();
  },
  /** Nobody is the barman of their own drink, so in a round the barman's own glass gets no name. */
  credit(drinks: Pending[], barman: string | null) {
    const named = (d: Pending) => (d.player_id === barman ? null : barman);
    const waiting = new Set(items.map((i) => i.id));
    store([
      ...items.map((i) => (drinks.some((d) => d.id === i.id) ? { ...i, barman: named(i) } : i)),
      // Whatever has left the queue already has its photo on the server.
      ...drinks.filter((d) => !waiting.has(d.id)).map((d) => ({ ...d, photo: undefined, barman: named(d), sent: true })),
    ]);
    flush();
  },
  async undo(ids: string[]) {
    const unsent = new Set(items.filter((i) => !i.sent).map((i) => i.id));
    store(items.filter((i) => !ids.includes(i.id)));
    for (const id of ids) if (!unsent.has(id)) await api('DELETE', `/api/pijaca/${id}`);
  },
};
