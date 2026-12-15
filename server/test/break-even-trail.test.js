// Break-even protection for every bot, and "Use my Trailing ATR".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionPatch, exitDue } from '../src/bot/engine.js';

const bot = (position, o = {}) => ({ _id: 'b1', exchange: 'binance', symbol: 'BTCUSDT', strategy: 'ema_trend', mode: 'paper', trailingStop: false, trailAtr: 2.5, breakEvenProtect: true, position, ...o });
// entry 100, first stop 98 -> 1R = 2
const longPos = (o = {}) => ({ side: 'long', qty: 1, entry: 100, cost: 100.1, stopLoss: 98, initialStop: 98, takeProfit: 110, highest: 100, lowest: 100, openedAt: Date.now(), ...o });
const shortPos = (o = {}) => ({ side: 'short', qty: 1, entry: 100, cost: 99.9, stopLoss: 102, initialStop: 102, takeProfit: 90, highest: 100, lowest: 100, openedAt: Date.now(), ...o });
function run(b, path, atr = 1) {
  for (const px of path) {
    const patch = positionPatch(b, px, atr);
    if (patch) b = { ...b, position: { ...b.position, ...patch } };
    const exit = exitDue(b, px);
    if (exit) return { b, exit, px };
  }
  return { b, exit: null };
}

test('Long: +1R moves the stop to entry + fees, then closes there instead of at the original stop', () => {
  const r = run(bot(longPos()), [101, 102, 101, 100.2]);
  assert.match(r.exit, /Break-even/);
  assert.ok(r.b.position.stopLoss > 100 && r.b.position.stopLoss < 100.5, `stop ${r.b.position.stopLoss}`);
});

test('Short: +1R moves the stop to entry - fees', () => {
  const r = run(bot(shortPos()), [99, 98, 99, 99.8]);
  assert.match(r.exit, /Break-even/);
  assert.ok(r.b.position.stopLoss < 100);
});

test('Below 1R nothing moves: the original stop still applies', () => {
  const r = run(bot(longPos()), [101.5, 100, 97.9]);
  assert.equal(r.exit, 'Stop-loss hit');
});

test('Off: break-even does not move the stop', () => {
  const r = run(bot(longPos(), { breakEvenProtect: false }), [102, 100.2, 99]);
  assert.equal(r.exit, null);
});

test('Never loosens a stop that already trailed higher', () => {
  const r = run(bot(longPos({ stopLoss: 101 })), [102.5]);
  assert.equal(r.b.position.stopLoss, 101);
});

test('Use my Trailing ATR: the bot setting wins over the strategy width (EMA Trend 3.5x)', () => {
  const o = { breakEvenProtect: false, trailingStop: true, trailAtr: 1.5 };
  assert.equal(positionPatch(bot(longPos(), o), 105, 1).stopLoss, 101.5); // off: strategy 3.5 x ATR
  assert.equal(positionPatch(bot(longPos(), { ...o, ownTrail: true }), 105, 1).stopLoss, 103.5); // on: 1.5 x ATR
});
