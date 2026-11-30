import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, hear } from '../public/auction.js';
import { LANGUAGES, LINES, localWord } from '../public/languages.js';
import { checkItem, PRODUCTS, removeItem, saveItem, startItem } from '../public/plan.js';
import { readNames } from '../public/words.js';

const MANGO = { farmer: 'Ravi', product: 'mango', qty: '30', unit: 'basket', start: '500', also: '' };
const names = (text) => readNames(text).map((n) => n.name);

test('a prepared auction starts with its details, then runs by voice to a saved sale', () => {
  const first = freshState();
  let { state } = saveItem(first, MANGO, 'a');
  assert.equal(first.plan.length, 0, 'the old state is unchanged');
  assert.deepEqual(state.plan, [{ id: 'a', farmer: 'Ravi', product: 'Mangoes', qty: 30, unit: 'basket', start: 500 }]);
  ({ state } = startItem(state, 'a', 1000));
  assert.deepEqual([state.lot.number, state.lot.farmer, state.lot.product, state.lot.start, state.plan.length], [1, 'Ravi', 'Mangoes', 500, 0]);

  const say = (text) => {
    const r = hear(state, text, 2000);
    state = r.state;
    return r;
  };
  say('450 Kumar');
  assert.equal(state.lot.bids.length, 0, 'below the starting price');
  say('520 Kumar');
  say('550 Priya');
  assert.match(say('winner is Priya 520').say, /Check the price/);
  assert.match(say('the price is 550').say, /Ravi, 30 baskets of mangoes. Sold to Priya for ₹550 per basket. Total ₹16,500/);
  const { saved } = say('yes');
  assert.deepEqual([saved.product, saved.total], ['Mangoes', 16500]);
  assert.equal(saved.log[0].kind, 'opened');
});

test('a new product can be opened by voice too, in every language', () => {
  for (const lang of Object.keys(LANGUAGES)) {
    for (const product of Object.keys(PRODUCTS)) {
      let { state } = saveItem(freshState(), { ...MANGO, farmer: 'Lakshmi', product }, 'a');
      const line = LINES[lang].open(localWord('Lakshmi', lang), localWord(product, lang), 30, 500);
      ({ state } = hear(state, line, 1000, { lang }));
      assert.deepEqual([state.lot?.farmer, state.lot?.product, state.lot?.qty, state.lot?.start], ['Lakshmi', product, 30, 500], `${lang}: ${line}`);
      assert.equal(state.plan.length, 1, 'speaking does not use up a prepared auction');
    }
  }
});

test('works with any product, including its name in another language', () => {
  let { state } = saveItem(freshState(), { ...MANGO, product: 'Dragon fruit', also: 'pitaya, டிராகன் பழம்' }, 'a');
  assert.ok(names(state.settings.products).includes('Dragon fruit'));
  ({ state } = hear(state, 'அடுத்த பொருள் லட்சுமி டிராகன் பழம் 20 பெட்டி ஆரம்ப விலை 800 ரூபாய்', 1000, { lang: 'ta' }));
  assert.deepEqual([state.lot.product, state.lot.start], ['Dragon fruit', 800]);
});

test('names are added once, and one spelling never means two products', () => {
  let { state } = saveItem(freshState(), MANGO, 'a');
  ({ state } = saveItem(state, { ...MANGO, farmer: 'RAVI', product: 'Mangos', also: 'tomato, aam' }, 'b'));
  assert.deepEqual(names(state.settings.farmers).filter((n) => /ravi/i.test(n)), ['Ravi']);
  assert.deepEqual(state.plan.map((p) => [p.farmer, p.product]), [['Ravi', 'Mangoes'], ['Ravi', 'Mangoes']]);
  const mango = readNames(state.settings.products).find((n) => n.name === 'Mangoes');
  assert.ok(mango.also.includes('aam') && !mango.also.includes('tomato'));
});

test('edits and deletes one auction, and starts only when no lot is open', () => {
  let { state } = saveItem(freshState(), MANGO, 'a');
  ({ state } = saveItem(state, { ...MANGO, product: 'Fish', unit: 'kg' }, 'b'));
  ({ state } = saveItem(state, { ...MANGO, start: 650 }, 'a'));
  assert.deepEqual(state.plan.map((p) => [p.id, p.start]), [['a', 650], ['b', 500]]);
  ({ state } = startItem(state, 'b'));
  assert.match(startItem(state, 'a').error, /Finish lot 1/);
  ({ state } = removeItem(state, 'a'));
  assert.equal(state.plan.length, 0);
  assert.ok(removeItem(state, 'a').error);
  assert.ok(startItem(freshState(), 'missing').error);
});

test('checks every detail', () => {
  const bad = [
    { farmer: '' }, { farmer: 'A, B' }, { farmer: '123' }, { product: ' ' }, { product: 'x'.repeat(41) }, { qty: 0 }, { qty: 'many' },
    { qty: 100001 }, { unit: 'ton' }, { start: 0 }, { start: -5 }, { start: 1000001 }, { start: '' },
  ];
  for (const change of bad) assert.ok(checkItem({ ...MANGO, ...change }).error, JSON.stringify(change));
  assert.ok(checkItem(null).error);
  assert.equal(checkItem({ ...MANGO, start: '499.999' }).item.start, 500);

  let state = freshState();
  for (let i = 0; i < 100; i++) ({ state } = saveItem(state, MANGO, `id${i}`));
  assert.match(saveItem(state, MANGO, 'extra').error, /up to 100/);
  assert.ok(saveItem(state, { ...MANGO, qty: 5 }, 'id3').state, 'editing still works when the list is full');
  const full = freshState();
  full.settings.products = Array.from({ length: 60 }, (_, i) => `Item ${String.fromCharCode(97 + (i % 26))}${i}`).join('\n');
  assert.match(saveItem(full, MANGO, 'a').error, /list in Setup is full/);
});
