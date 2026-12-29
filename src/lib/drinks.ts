export type Category = 'pivo' | 'vino' | 'kratko' | 'mesano' | 'brez';

export interface Mix {
  /** What the two numbers stand for, for example "Vino : radenska". */
  parts: string;
  /** Strength of the first part before mixing. */
  abv: number;
  usual: string;
  ratios: string[];
}

export interface DrinkType {
  id: string;
  name: string;
  emoji: string;
  category: Category;
  ml: number;
  abv: number;
  owners?: string[];
  /** Amounts to choose from, when the usual ones of the category do not fit. */
  sizes?: Size[];
  /** On the first screen this drink is logged at once in its usual amount, under this name. */
  direct?: string;
  mix?: Mix;
}

export interface Drink {
  id: string;
  room_id: string;
  player_id: string;
  logged_by: string;
  name: string;
  emoji: string;
  category: Category;
  ml: number;
  abv: number;
  photo: string | null;
  /** The ratio of a mixed drink, for example "2:1". */
  mix: string | null;
  ts: number;
}

export const CATEGORIES: Record<Category, { label: string; emoji: string }> = {
  pivo: { label: 'Pivo', emoji: '🍺' },
  vino: { label: 'Vino', emoji: '🍷' },
  kratko: { label: 'Kratko', emoji: '🥃' },
  mesano: { label: 'Mešano', emoji: '🍹' },
  brez: { label: 'Brez alkohola', emoji: '💧' },
};

export interface Size {
  label: string;
  ml: number;
}

const SIZES: Record<Category, Size[]> = {
  pivo: [{ label: 'Veliko', ml: 500 }, { label: 'Malo', ml: 330 }],
  vino: [{ label: 'En deci', ml: 100 }, { label: 'Dva deci', ml: 200 }],
  kratko: [{ label: 'Štamprle', ml: 30 }, { label: 'Dvojni', ml: 60 }],
  mesano: [{ label: 'Kozarec', ml: 250 }, { label: 'Velik kozarec', ml: 500 }],
  brez: [],
};
const SPRITZ: Size[] = [{ label: 'Mali', ml: 200 }, { label: 'Srednji', ml: 300 }, { label: 'Veliki', ml: 500 }];

const t = (id: string, emoji: string, name: string, category: Category, ml: number, abv: number, extra: Partial<DrinkType> = {}): DrinkType => ({
  id: `d:${id}`,
  emoji,
  name,
  category,
  ml,
  abv,
  ...extra,
});

export function mixed_abv(mix: Mix, ratio: string) {
  const [strong, soft] = ratio.split(':').map(Number);
  return Math.round(((mix.abv * strong) / (strong + soft)) * 10) / 10;
}

const mixed = (id: string, emoji: string, name: string, category: Category, ml: number, mix: Mix, extra: Partial<DrinkType> = {}) =>
  t(id, emoji, name, category, ml, mixed_abv(mix, mix.usual), { mix, ...extra });
const wine = (parts: string): Mix => ({ parts, abv: 12, usual: '1:1', ratios: ['1:2', '1:1', '2:1', '3:1'] });
const spirit = (parts: string, abv: number): Mix => ({ parts, abv, usual: '1:5', ratios: ['1:5', '1:3', '1:2', '1:1'] });

/** Our usual drinks. They are what a player with no history sees, and other people's orders never push them off the first screen. */
const MAIN = [
  t('pivo05', '🍺', 'Pivo', 'pivo', 500, 4.9, { direct: 'Veliko pivo' }),
  mixed('stokkola', '🥤', 'Štok kola', 'mesano', 250, spirit('Štok : kola', 38)),
  mixed('vodkajuice', '🧃', 'Juice vodka', 'mesano', 250, spirit('Vodka : juice', 40)),
  mixed('spricer', '🥂', 'Špricer', 'vino', 200, wine('Vino : radenska'), { sizes: SPRITZ }),
  t('smrekovec', '🌲', 'Smrekovec', 'kratko', 30, 30),
  t('limonce', '🍋', 'Limonce', 'kratko', 30, 25),
  mixed('jegerkola', '🦌', 'Jeger kola', 'mesano', 250, spirit('Jeger : kola', 35)),
];

export const MAIN_IDS = new Set(MAIN.map((t) => t.id));

export const DEFAULT_TYPES: DrinkType[] = [
  ...MAIN,
  t('zganje', '🥃', 'Šnops', 'kratko', 30, 40),
  mixed('gintonik', '🍸', 'Gin tonik', 'mesano', 250, spirit('Gin : tonik', 40)),
  t('belo', '🍾', 'Belo vino', 'vino', 100, 12),
  t('rdece', '🍷', 'Rdeče vino', 'vino', 100, 12.5),
  t('radler', '🚴', 'Radler', 'pivo', 500, 2),
  t('penina', '🎉', 'Penina', 'vino', 100, 11.5),
  mixed('bambus', '🐼', 'Bambus', 'vino', 200, wine('Vino : kola'), { sizes: SPRITZ }),
  t('kuhano', '🔥', 'Kuhano vino', 'vino', 200, 9),
  t('cider', '🍏', 'Cider', 'pivo', 330, 4.5),
  t('vodka', '🧊', 'Vodka', 'kratko', 30, 40),
  t('tekila', '🌵', 'Tekila', 'kratko', 30, 38),
  t('jager', '🏹', 'Jägermeister', 'kratko', 30, 35),
  t('borovnicke', '🫐', 'Borovničke', 'kratko', 30, 25),
  t('pelinkovec', '🌿', 'Pelinkovec', 'kratko', 30, 28),
  t('aperol', '🍊', 'Aperol spritz', 'mesano', 200, 8, { sizes: SPRITZ }),
  mixed('cubalibre', '🏝️', 'Cuba libre', 'mesano', 250, spirit('Rum : kola', 40)),
  t('koktajl', '🍹', 'Koktajl', 'mesano', 250, 10),
  t('voda', '💧', 'Voda', 'brez', 250, 0),
  t('sok', '🍎', 'Sok ali gazirano', 'brez', 300, 0),
  t('kava', '☕', 'Kava', 'brez', 50, 0),
  t('pivo00', '🌾', 'Pivo brez', 'brez', 500, 0),
];

/** The usual amount first. One entry means there is nothing to ask. */
export function sizes_of(type: DrinkType): Size[] {
  const options = type.sizes ?? SIZES[type.category];
  const usual = options.find((s) => s.ml === type.ml) ?? { label: 'Običajno', ml: type.ml };
  return [usual, ...options.filter((s) => s !== usual)];
}

/** NIJZ: one unit is 10 g of pure alcohol. */
export const units_of = (d: { ml: number; abv: number }) => (d.ml * (d.abv / 100) * 0.789) / 10;

export const normalize = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Defaults plus everyone's personal list. The same drink on several lists shows up once. */
export function merge_types(personal: (DrinkType & { owner_id: string })[]): DrinkType[] {
  const key = (d: DrinkType) => `${normalize(d.name)}|${d.ml}|${d.abv}`;
  const merged = new Map<string, DrinkType>(DEFAULT_TYPES.map((d) => [key(d), d]));
  for (const { owner_id, ...type } of personal) {
    const existing = merged.get(key(type));
    if (existing === undefined) merged.set(key(type), { ...type, owners: [owner_id] });
    else if (existing.owners) existing.owners.push(owner_id);
  }
  return [...merged.values()];
}

const number_format = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 1 });
const litre_format = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 2 });
export const fmt = (n: number) => number_format.format(n);

export const fmt_volume = (ml: number) =>
  ml >= 330 ? `${litre_format.format(ml / 1000)} l` : ml >= 100 ? `${fmt(ml / 100)} dl` : `${fmt(ml / 10)} cl`;

/** Slovenian plural: 1 pijača, 2 pijači, 3 pijače, 5 pijač. */
export function plural(n: number, one: string, two: string, few: string, many: string) {
  if (!Number.isInteger(n)) return few;
  const r = Math.abs(n) % 100;
  return r === 1 ? one : r === 2 ? two : r === 3 || r === 4 ? few : many;
}
export const count_drinks = (n: number) => `${n} ${plural(n, 'pijača', 'pijači', 'pijače', 'pijač')}`;
