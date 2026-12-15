// Auto profit lock: closes a trade in profit without a user target when the price gives back part of the best profit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionPatch, exitDue } from '../src/bot/engine.js';

const bot = (position, o = {}) => ({ _id: 'b1', exchange: 'binance', symbol: 'BTCUSDT', strategy: 'ema_trend', mode: 'paper', trailingStop: true, trailAtr: 2.5, autoProfitLock: true, position, ...o });
const longPos = (o = {}) => ({ side: 'long', qty: 1, entry: 100, cost: 100.1, stopLoss: 98, initialStop: 98, takeProfit: 104, highest: 100, lowest: 100, openedAt: Date.now(), ...o });
const shortPos = (o = {}) => ({ side: 'short', qty: 1, entry: 100, cost: 99.9, stopLoss: 102, initialStop: 102, takeProfit: 96, highest: 100, lowest: 100, openedAt: Date.now(), ...o });
// Runs guard passes over a price path; returns the first exit reason and the price it fired at.
function run(b, path, atr = 0.6) {
  for (const px of path) {
    const patch = positionPatch(b, px, atr);
    if (patch) b = { ...b, position: { ...b.position, ...patch } };
    const exit = exitDue(b, px);
    if (exit) return { exit, px };
  }
  return { exit: null };
}

test('11th-minute profit is locked before the candle-close drop (long)', () => {
  // up to 101 (~+0.7% net), then back down toward entry
  const r = run(bot(longPos()), [100.2, 100.5, 100.8, 101, 100.9, 100.7, 100.6, 100.4, 100.1, 99.8]);
  assert.match(r.exit, /Auto profit lock/);
  assert.ok(r.px >= 100.6, `closed in profit at ${r.px}`);
});

test('Short trades are locked too', () => {
  const r = run(bot(shortPos()), [99.8, 99.4, 99, 99.1, 99.3, 99.5, 99.9]);
  assert.match(r.exit, /Auto profit lock/);
  assert.ok(r.px <= 99.5);
});

test('Price that never clears the fees does not close the trade', () => {
  assert.equal(run(bot(longPos()), [100.1, 100.15, 100.12, 100.05, 100.1]).exit, null);
});

test('A small profit is locked too - no setting needed', () => {
  // best ~+0.2% net after fees, then back toward entry
  const r = run(bot(longPos()), [100.2, 100.4, 100.3, 100.25, 100.1]);
  assert.match(r.exit, /Auto profit lock/);
  assert.ok(r.px >= 100.25, `closed in profit at ${r.px}`);
});

test('Off by default: nothing changes when the setting is off', () => {
  assert.equal(run(bot(longPos(), { autoProfitLock: false }), [100.5, 101, 100.6, 100.4]).exit, null);
});

test('Close only in profit: a gap into a loss keeps holding', () => {
  const r = run(bot(longPos(), { onlyProfitExit: true }), [101, 99.9]);
  assert.equal(r.exit, null);
});
