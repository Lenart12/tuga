import type { Recipe } from './drinks.ts';

const drink = (emoji: string, name: string, abv: number, ml: number, extra: Partial<Recipe> = {}): Recipe => ({
  name, emoji, abv, ml, mixer: null, ratio: null, at_once: false, ...extra,
});

/** The menu of the very first party. Every later one starts from the party before it. */
export const STARTER: Recipe[] = [
  drink('🍺', 'Pivo', 4.9, 500, { at_once: true }),
  drink('🥤', 'Štok kola', 38, 250, { mixer: 'kola', ratio: '1:5' }),
  drink('🧃', 'Juice vodka', 40, 250, { mixer: 'juice', ratio: '1:5' }),
  drink('🥂', 'Špricer', 12, 200, { mixer: 'radenska', ratio: '1:1' }),
  drink('🌲', 'Smrekovec', 30, 30),
  drink('🍋', 'Limonce', 25, 30),
  drink('🦌', 'Jeger kola', 35, 250, { mixer: 'kola', ratio: '1:5' }),
  drink('🥃', 'Šnops', 40, 30),
  drink('🍸', 'Gin tonik', 40, 250, { mixer: 'tonik', ratio: '1:5' }),
  drink('🍾', 'Belo vino', 12, 100),
  drink('🍷', 'Rdeče vino', 12.5, 100),
  drink('🚴', 'Radler', 2, 500),
  drink('💧', 'Voda', 0, 250),
  drink('🍎', 'Sok', 0, 250),
];
