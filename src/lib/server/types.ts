import { error } from '@sveltejs/kit';
import { CATEGORIES, type Category } from '../drinks.ts';
import { clean_text } from './players.ts';

export function clean_type(body: Record<string, unknown>) {
  const ml = Number(body.ml);
  const abv = Number(body.abv);
  const category = body.category as Category;
  if (!Object.hasOwn(CATEGORIES, category)) error(400, 'Izberi vrsto pijače.');
  if (!(ml >= 5 && ml <= 2000)) error(400, 'Količina naj bo med 5 in 2000 ml.');
  if (!(abv >= 0 && abv <= 96)) error(400, 'Alkohol naj bo med 0 in 96 %.');
  return { name: clean_text(body.name, 24, 'Ime pijače'), emoji: clean_text(body.emoji, 4, 'Sličica'), category, ml, abv };
}
