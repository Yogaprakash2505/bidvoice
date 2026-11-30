// Auctions prepared in advance. Like auction.js, this has no screen, network or storage code.
// Each function returns { state } or { error }, and never changes the state it was given.
import { MAX_PRICE, MAX_QTY, money, newLot, note, plural, round2 } from './auction.js';
import { normalize } from './languages.js';
import { readNames } from './words.js';

export const UNIT_CHOICES = ['box', 'crate', 'bag', 'basket', 'bunch', 'kg'];
const MAX_PLANNED = 100;
const MAX_NAMES = 60;
const MAX_LIST = 5000;

/** Common products, with other English names for each. They have pictures and built-in translations. */
export const PRODUCTS = {
  Tomatoes: ['tomato'], Onions: ['onion'], Potatoes: ['potato'], Mangoes: ['mango', 'mangos'], Bananas: ['banana'],
  Apples: ['apple'], Carrots: ['carrot'], Coconuts: ['coconut'], Chillies: ['chilli', 'chili', 'chilies'],
  Flowers: ['flower'], Fish: [], Rice: [],
};

const clean = (text) => (typeof text === 'string' ? normalize(text).replace(/\s+/g, ' ').trim() : '');
const same = (a, b) => normalize(a).toLowerCase() === normalize(b).toLowerCase();

/** "mango" becomes "Mangoes". Other products keep the name that was typed. */
export function knownProduct(name) {
  const found = Object.entries(PRODUCTS).find(([product, also]) => [product, ...also].some((n) => same(n, name)));
  return found ? { name: found[0], also: found[1] } : { name, also: [] };
}

/** Returns { item } or { error }. */
export function checkItem(input) {
  const farmer = clean(input?.farmer);
  const typed = clean(input?.product);
  const named = (text) => /\p{L}/u.test(text) && text.length <= 40 && !/[,\n]/.test(text);
  if (!named(farmer)) return { error: 'Enter the farmer’s name, using up to 40 characters and no commas.' };
  if (!named(typed)) return { error: 'Enter the product name, using up to 40 characters and no commas.' };
  const qty = round2(Number(input.qty));
  if (!(qty > 0 && qty <= MAX_QTY)) return { error: `Enter a quantity from 0.01 to ${MAX_QTY.toLocaleString('en-IN')}.` };
  if (!UNIT_CHOICES.includes(input.unit)) return { error: 'Choose a unit.' };
  const start = round2(Number(input.start));
  if (!(start > 0 && start <= MAX_PRICE)) return { error: `Enter a starting price from ₹0.01 to ${money(MAX_PRICE)}.` };
  const { name, also } = knownProduct(typed);
  const extra = clean(input.also).split(',').map(clean).filter((n) => n && n.length <= 40 && !same(n, name));
  return { item: { farmer, product: name, qty, unit: input.unit, start, also: [...new Set([...extra, ...also])].slice(0, 10) } };
}

/** Adds a name to a voice list, or adds new spellings to a name already there. */
function addName(text, name, also = []) {
  const names = readNames(text);
  const taken = (n) => names.some((x) => !same(x.name, name) && [x.name, ...x.also].some((y) => same(y, n)));
  const spellings = also.filter((n) => !taken(n)); // one spelling must never mean two different names
  const found = names.find((x) => same(x.name, name));
  if (found) {
    for (const n of spellings) if (found.also.length < 10 && !found.also.some((x) => same(x, n))) found.also.push(n);
  } else {
    if (names.length >= MAX_NAMES) return null;
    names.push({ name, also: spellings });
  }
  const list = names.map((x) => [x.name, ...x.also].join(', ')).join('\n');
  return list.length <= MAX_LIST ? list : null;
}

/** Saves a new auction, or replaces the one with the same id. */
export function saveItem(state, input, id) {
  const { item, error } = checkItem(input);
  if (error) return { error };
  const plan = [...(state.plan ?? [])];
  const at = plan.findIndex((p) => p.id === id);
  if (at === -1 && plan.length >= MAX_PLANNED) return { error: `You can prepare up to ${MAX_PLANNED} auctions. Start or delete one first.` };

  const { also, ...details } = item;
  // A name heard in a different way keeps the spelling already used in the list.
  const listed = (text, name) => readNames(text).find((n) => [n.name, ...n.also].some((x) => same(x, name)))?.name ?? name;
  details.farmer = listed(state.settings.farmers, details.farmer);
  details.product = listed(state.settings.products, details.product);
  const farmers = addName(state.settings.farmers, details.farmer);
  const products = addName(state.settings.products, details.product, also);
  if (!farmers || !products) return { error: 'The farmer or product list in Setup is full. Remove a name you don’t need, then try again.' };

  const saved = { id, ...details };
  if (at === -1) plan.push(saved);
  else plan[at] = saved;
  return { state: { ...state, plan, settings: { ...state.settings, farmers, products } }, item: saved };
}

export function removeItem(state, id) {
  const plan = (state.plan ?? []).filter((p) => p.id !== id);
  if (plan.length === (state.plan ?? []).length) return { error: 'That auction is no longer in the list.' };
  return { state: { ...state, plan } };
}

/** Opens a prepared auction as the live lot. */
export function startItem(state, id, now = Date.now()) {
  if (state.lot) return { error: `Finish lot ${state.lot.number} before starting another auction.` };
  const item = (state.plan ?? []).find((p) => p.id === id);
  if (!item) return { error: 'That auction is no longer in the list.' };
  const lot = newLot(Math.max(0, ...state.sales.map((s) => s.lot)) + 1, now);
  const { farmer, product, qty, unit, start } = item;
  Object.assign(lot, { farmer, product, qty, unit, start });
  note(lot, now, 'opened', `From the prepared list: ${farmer}, ${qty} ${plural(unit, qty)} of ${product}, starting at ${money(start)}`);
  return { state: { ...state, lot, plan: state.plan.filter((p) => p.id !== id) } };
}
