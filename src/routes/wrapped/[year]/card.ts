import { count_drinks, fmt, plural } from '#lib/drinks.ts';
import type { Wrapped } from '#lib/wrapped.ts';

const W = 1080;
const H = 1920;

/** Draws the summary as a phone-sized picture for stories and group chats. */
export async function draw_card(w: Wrapped, me: { name: string; emoji: string; level: number; title: string }): Promise<File> {
  await Promise.all([document.fonts.load('80px Bungee', 'Čšž'), document.fonts.load('700 50px "Atkinson Hyperlegible Next Variable"', 'Čšž')]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const text = (value: string, x: number, y: number, size: number, color: string, display = false) => {
    c.fillStyle = color;
    do c.font = display ? `${size}px Bungee` : `700 ${size}px "Atkinson Hyperlegible Next Variable"`;
    while (c.measureText(value).width > W - x - 80 && (size -= 4) > 20);
    c.fillText(value, x, y);
  };

  c.fillStyle = '#ffb000';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#17100c';
  c.fillRect(0, 620, W, H - 620);
  text('Tuga Wrapped', 80, 170, 100, '#17100c', true);
  text(String(w.year), 80, 280, 100, '#17100c', true);
  text(`${me.emoji} ${me.name}`, 80, 420, 76, '#17100c');
  text(`${w.persona.emoji} ${w.persona.name}`, 80, 540, 76, '#17100c');

  const rows: [string, string][] = [
    [count_drinks(w.count), `število žurk: ${w.parties}`],
    [`${w.top[0].emoji} ${w.top[0].name}`, `najljubša pijača, ${w.top[0].count}×`],
    [`${fmt(w.litres)} l`, `in ${fmt(w.units)} ${plural(Math.round(w.units * 10) / 10, 'enota', 'enoti', 'enote', 'enot')} alkohola`],
    [`Level ${me.level}`, me.title],
  ];
  rows.forEach(([value, label], i) => {
    text(value, 80, 790 + i * 265, 96, '#fff1d0', true);
    text(label, 80, 860 + i * 265, 50, '#cdb594');
  });
  text('Tuga counter of doom', 80, H - 70, 46, '#ff5a3c', true);

  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
  return new File([blob], `tuga-wrapped-${w.year}.png`, { type: 'image/png' });
}
