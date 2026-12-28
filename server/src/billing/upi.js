// UPI payment details (set by the Super Admin, shown to customers) and payment screenshots.
// Images arrive as data URLs inside the JSON body. Screenshots live in their own collection so lists stay small.
import { db } from '../db/index.js';

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
const MAX_IMAGE_CHARS = 950_000; // must fit the 1 MB JSON body limit; the web app shrinks images before sending
const MAGIC = {
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
};

// Accepts only real PNG / JPEG / WebP data (checked by content, not just the declared type).
export function cleanImage(v) {
  if (typeof v !== 'string') throw bad('Upload an image');
  if (v.length > MAX_IMAGE_CHARS) throw bad('Image is too large - use one under 700 KB');
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  if (!m || !MAGIC[m[1]](Buffer.from(m[2], 'base64'))) throw bad('Upload a PNG, JPG or WebP image');
  return v;
}

export async function getUpi() {
  const s = await db.settings.findOne({ kind: 'upi' });
  return { upiId: s?.upiId || '', payeeName: s?.payeeName || '', instructions: s?.instructions || '', qrImage: s?.qrImage || null };
}

export async function saveUpi(b = {}) {
  const out = {};
  if (b.upiId !== undefined) {
    out.upiId = String(b.upiId).trim();
    if (out.upiId && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(out.upiId)) throw bad('That UPI ID is not valid - it looks like name@bank');
  }
  if (b.payeeName !== undefined) out.payeeName = String(b.payeeName).trim().slice(0, 60);
  if (b.instructions !== undefined) out.instructions = String(b.instructions).trim().slice(0, 500);
  if (b.qrImage !== undefined) out.qrImage = b.qrImage ? cleanImage(b.qrImage) : null;
  const s = await db.settings.findOne({ kind: 'upi' });
  if (s) await db.settings.update(s._id, out);
  else await db.settings.insert({ kind: 'upi', ...out });
  return getUpi();
}

// UPI only moves rupees, so plans in other currencies keep the plain "request" flow.
export const needsUpiPayment = (plan, upi) => Boolean((upi.upiId || upi.qrImage) && plan.price > 0 && plan.currency === 'INR');

export function cleanUtr(v) {
  const utr = String(v || '').replace(/\s/g, '').slice(0, 40);
  if (utr && !/^[A-Za-z0-9]+$/.test(utr)) throw bad('Transaction ID can only have letters and numbers');
  return utr;
}
