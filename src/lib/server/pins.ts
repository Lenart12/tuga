import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { error } from '@sveltejs/kit';
import { get, run } from './db.ts';

const TTL = 15 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_PER_HOUR = 60;
let sent_times: number[] = [];

const hash = (email: string, pin: string) => crypto.createHash('sha256').update(`${email}:${pin}`).digest('hex');

export function clean_email(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error(400, 'To ni e-poštni naslov.');
  return email;
}

export async function send_pin(email: string) {
  const now = Date.now();
  const previous = get<{ sent: number }>('SELECT sent FROM pins WHERE email = ?', email);
  if (previous && previous.sent > now - 60_000) error(429, 'Koda je že na poti. Poskusi čez minuto.');
  sent_times = sent_times.filter((t) => t > now - 3_600_000);
  if (sent_times.length >= MAX_PER_HOUR) error(429, 'Preveč prijav naenkrat. Poskusi kasneje.');
  sent_times.push(now);

  const pin = String(crypto.randomInt(1_000_000)).padStart(6, '0');
  run('INSERT OR REPLACE INTO pins (email, hash, expires, attempts, sent) VALUES (?, ?, ?, 0, ?)', email, hash(email, pin), now + TTL, now);

  if (!process.env.SMTP_HOST) {
    console.log(`Koda za ${email}: ${pin} (SMTP_HOST ni nastavljen)`);
    return;
  }
  await nodemailer
    .createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
    .sendMail({
      from: process.env.EMAIL_FROM || 'Tuga <no-reply@localhost>',
      to: email,
      subject: `${pin} je tvoja koda za Tugo`,
      text: `Tvoja koda: ${pin}\n\nVelja 15 minut. Če je nisi zahteval/a, sporočilo prezri.`,
    });
}

export function check_pin(email: string, pin: unknown) {
  const entry = get<{ hash: string; expires: number; attempts: number }>('SELECT * FROM pins WHERE email = ?', email);
  if (!entry || entry.expires < Date.now() || entry.attempts >= MAX_ATTEMPTS) error(400, 'Koda ne velja več. Pošlji novo.');
  if (typeof pin !== 'string' || hash(email, pin.trim()) !== entry.hash) {
    run('UPDATE pins SET attempts = attempts + 1 WHERE email = ?', email);
    error(400, 'Koda ni prava.');
  }
  run('DELETE FROM pins WHERE email = ?', email);
}
