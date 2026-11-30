// The auction itself: hear(state, text, now) returns the new state and what to say.
// It has no screen, network or storage code, so the server, the voice check and the tests all use it.
import { LANGUAGES, toEnglish } from './languages.js';
import { reply } from './replies.js';
import { COMMON, LOOSE_LOT, LOT, UNITS, nameAt, readNames, tokenize } from './words.js';

const isNum = (t) => typeof t === 'number';
export const MAX_PRICE = 1_000_000;
export const MAX_QTY = 100_000;
const CALL_LASTS = 8000; // a price on its own waits this long for a buyer's name
const BIG_JUMP = 2.5;

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const plural = (unit, n) => (unit === 'kg' || n === 1 ? unit : /(x|ch)$/.test(unit) ? `${unit}es` : `${unit}s`);

export const DEFAULTS = {
  // Made-up people. These names were among those Chrome heard best in our tests.
  buyers: 'Kumar\nPriya\nDavid\nVikram',
  farmers: 'Lakshmi, laxmi\nJoseph',
  products: 'Tomatoes, tomato\nOnions, onion\nPotatoes, potato',
  commission: 4,
  handling: 2,
};

export const freshState = (settings = DEFAULTS) => ({ settings: { ...settings }, lot: null, sales: [], plan: [] });

/** Returns clean settings, or null if something is not valid. */
export function checkSettings(s) {
  if (!s || typeof s !== 'object') return null;
  const out = {};
  for (const key of ['buyers', 'farmers', 'products']) {
    if (typeof s[key] !== 'string' || s[key].length > 5000 || !readNames(s[key]).length) return null;
    out[key] = s[key].trim();
  }
  out.commission = round2(Number(s.commission));
  out.handling = round2(Number(s.handling));
  if (!(out.commission >= 0 && out.commission <= 50 && out.handling >= 0 && out.handling <= 1000)) return null;
  return out;
}

export function highest(lot) {
  return lot?.bids.filter((b) => !b.withdrawn).at(-1) ?? null;
}

// ---- Understanding one piece of speech ----

const SOLD = new Set(['sold', 'solid', 'soled', 'soul', 'soil', 'winner', 'winners']);
const CLOSING = [['final', 'price'], ['final', 'prize'], ['sale', 'closed'], ['sale', 'close'], ['auction', 'closed']];

/** Where a sale is announced: { at, after }, or null. */
function saleAt(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    if (SOLD.has(tokens[i])) return { at: i, after: i + 1 };
    if (CLOSING.some(([a, b]) => tokens[i] === a && tokens[i + 1] === b)) return { at: i, after: i + 2 };
  }
  return null;
}
const YES = new Set(['yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'save', 'confirm']);
const NO = new Set(['no', 'nope', 'wrong', 'incorrect']);
const REPLY_FILLER = new Set(['it', 'that', 'is', 'this', 'please', 'sir', 'the', 'sale']);

export function replyKind(text) {
  const t = tokenize(text);
  const all = (set) => t.some((w) => set.has(w)) && t.every((w) => set.has(w) || REPLY_FILLER.has(w));
  return all(YES) ? 'yes' : all(NO) ? 'no' : null;
}

/** True when "sold" was said but the buyer or price may still be coming. */
export function saleMayContinue(text, settings, lang = 'en') {
  const tokens = tokenize(toEnglish(text, lang));
  const sale = saleAt(tokens);
  if (!sale) return false;
  const tail = scan(tokens.slice(sale.after), readNames(settings.buyers));
  return !(tail.some((x) => x.type === 'number') && tail.some((x) => x.type === 'buyer' || x.type === 'unclear'));
}

/** Reduces words to prices, buyers and unknown names, in the order they were said. */
function scan(tokens, buyers) {
  const out = [];
  for (let i = 0; i < tokens.length;) {
    if (isNum(tokens[i])) {
      if (UNITS[tokens[i + 1]] && tokens[i - 1] !== 'at') { // "40 crates" is a quantity
        i += 2;
        continue;
      }
      out.push({ type: 'number', value: tokens[i] });
      i++;
      continue;
    }
    const found = nameAt(tokens, i, buyers);
    if (found) {
      out.push(found.name ? { type: 'buyer', value: found.name } : { type: 'unclear', value: found.unclear });
      i += found.length;
      continue;
    }
    if (!COMMON.has(tokens[i])) out.push({ type: 'word', value: tokens[i] });
    i++;
  }
  return out;
}

const ASKING = /\b(?:do i hear|can i (?:get|have|hear)|who(?: will|'ll)? (?:give|gives|say|says|bid)|looking for|will (?:anyone|you) (?:give|say))(?: me)?\s+(?:rs\.?|rupees|₹)?\s*[\d:,. ]*\d/gi;
const GOING = /\bgoing\s+(?:once|ones|one|1|twice|two|2|three times|3 times|thrice)\b/gi;

/** Finds lot details anywhere in the sentence. */
function details(tokens, settings, loose = false) {
  const out = {};
  const used = new Set();
  const take = (from, count) => { for (let k = 0; k < count; k++) used.add(from + k); };

  tokens.forEach((t, i) => {
    if ((LOT.has(t) || (loose && LOOSE_LOT.has(t))) && out.number === undefined) {
      let j = i + 1;
      if (tokens[j] === 'number' || tokens[j] === 'no') j++;
      const homophone = { to: 2, too: 2, for: 4, won: 1 }[tokens[j]];
      const n = isNum(tokens[j]) ? tokens[j] : homophone;
      if (Number.isInteger(n) && n > 0 && n < 10000) {
        out.number = n;
        take(i, j - i + 1);
      }
    }
  });
  tokens.forEach((t, i) => {
    if (['starting', 'start', 'opening', 'base', 'begin', 'beginning'].includes(t)) {
      let j = i + 1;
      while (['at', 'from', 'price', 'bid', 'with', 'is', 'rs', 'rupees', 'the'].includes(tokens[j])) j++;
      if (isNum(tokens[j]) && !used.has(j)) {
        out.start = tokens[j];
        take(i, j - i + 1);
      }
    }
  });
  tokens.forEach((t, i) => {
    if (isNum(t) && !used.has(i) && UNITS[tokens[i + 1]] && out.qty === undefined) {
      out.qty = t;
      out.unit = UNITS[tokens[i + 1]];
      take(i, 2);
    }
  });
  for (const [key, names] of [['product', settings.products], ['farmer', settings.farmers]]) {
    const known = readNames(names);
    for (let i = 0; i < tokens.length && !out[key]; i++) {
      if (used.has(i)) continue;
      const found = nameAt(tokens, i, known);
      if (found?.name) {
        out[key] = found.name;
        take(i, found.length);
      }
    }
  }
  return { found: out, rest: tokens.filter((_, i) => !used.has(i)) };
}

// ---- Choosing between the recogniser's guesses ----

/**
 * Picks the best guess. Chrome's first guess wins unless another one only adds something missing:
 * it must have the same numbers and keep every name already heard. While a sale is being checked,
 * only the first guess is used, so a less likely guess can never become a "yes" or change a sale.
 */
export function chooseGuess(guesses, state, lang = 'en') {
  const first = guesses[0] ?? '';
  if (state.lot && state.lot.phase !== 'open') return first;
  const { settings } = state;
  const read = (text) => {
    const tokens = tokenize(toEnglish(text, lang).replace(ASKING, ' ').replace(GOING, ' '));
    const { found } = details(tokens, settings, !state.lot);
    const buyers = scan(tokens, readNames(settings.buyers)).filter((x) => x.type === 'buyer').map((x) => x.value);
    // Before a lot opens, names belong to the farmer. After that, they are buyers.
    const names = state.lot?.bids.length ? buyers : [...buyers, ...(found.farmer ? [`farmer ${found.farmer}`] : [])];
    const extra = [!state.lot?.bids.length && found.product, !state.lot?.bids.length && found.qty, saleAt(tokens)].filter(Boolean).length;
    return { text, names, numbers: tokens.filter(isNum).join(), score: names.length + extra };
  };
  const options = guesses.map(read);
  const [top] = options;
  const keeps = (names) => {
    let i = 0;
    for (const n of names) if (n === top.names[i]) i++;
    return i === top.names.length;
  };
  const better = options.filter((o) => o.score > top.score && o.numbers === top.numbers && keeps(o.names));
  const best = Math.max(0, ...better.map((o) => o.score));
  const winners = better.filter((o) => o.score === best);
  // If the best guesses name different people, do not choose between them.
  return winners.length && new Set(winners.map((w) => w.names.join())).size === 1 ? winners[0].text : first;
}

/** What a name was heard as, from "300 rupees, Selvi". Returns spellings that are safe to learn. */
export function learnSpellings(name, guesses, settings, key, lang = 'en') {
  const others = ['buyers', 'farmers', 'products'].flatMap((k) =>
    readNames(settings[k]).filter((n) => !(k === key && n.name === name)));
  const blocked = new Set([...SOLD, ...YES, ...NO, ...LOT, ...LOOSE_LOT, ...Object.keys(UNITS)]);
  const learned = new Set();
  for (const guess of guesses) {
    const words = tokenize(toEnglish(guess, lang));
    const last = words.findLastIndex((w) => isNum(w) || ['rupees', 'rupee', 'rs'].includes(w));
    const part = words.slice(last + 1);
    const text = part.join(' ');
    const usable = last !== -1 && part.length >= 1 && part.length <= 3 && text.length >= 3 && text.length <= 40
      && !part.some((w) => blocked.has(w)) && !part.every((w) => COMMON.has(w));
    if (usable && text !== name.toLowerCase() && !nameAt(part, 0, others)) learned.add(text);
  }
  return [...learned];
}

// ---- The auction ----

const copy = (x) => JSON.parse(JSON.stringify(x));
export const note = (lot, now, kind, text) => {
  lot.log.push({ at: now, kind, text });
  if (lot.log.length > 400) lot.log.splice(1, 1);
};

export const newLot = (number, now) => ({
  number, farmer: null, product: null, qty: null, unit: null, start: null,
  bids: [], log: [], call: null, jump: null, warning: null, phase: 'open', sale: null, openedAt: now,
});

/**
 * Returns { state, say, saved, hint }. The old state is never changed.
 * lang: the language being spoken. first: Chrome's first guess, if a different one was used.
 */
export function hear(old, text, now = Date.now(), { lang = 'en', first = '' } = {}) {
  const state = copy(old);
  state.lang = Object.hasOwn(LANGUAGES, lang) ? lang : 'en';
  const original = String(text).trim().slice(0, 600);
  const said = toEnglish(original, state.lang);
  const shown = first && first !== original ? `${original} (Chrome’s first guess: “${String(first).slice(0, 600)}”)` : original;
  const r = (key, data) => reply(state.lang, key, data);
  const done = (say = null, extra = {}) => ({ state, say, ...extra });
  if (!said) return done();
  const { lot, settings } = state;
  if (lot?.phase === 'check') return check(state, said, now, shown);
  if (lot?.phase === 'nosale') return confirmNoSale(state, said, now);

  const spoken = said.replace(ASKING, ' ').replace(GOING, ' ');
  const tokens = tokenize(spoken);
  const joined = ` ${tokens.join(' ')} `;
  if (lot) lot.warning = null;

  const opens = tokens.some((t, i) => LOT.has(t) && (isNum(tokens[i + 1]) || ['number', 'no', 'to', 'too', 'for', 'won'].includes(tokens[i + 1])))
    || / (next|new) (lot|lots|item|items|auction|action|option) /.test(joined);
  if (opens) return openLot(state, tokens, shown, now);
  if (!lot) {
    // The lot's details are enough to open it, even if "lot" was misheard.
    const { found } = details(tokens, settings, true);
    const asking = / how much | what (is|was|are|were) /.test(joined);
    if (found.start || found.qty || (!asking && found.farmer && found.product)) return openLot(state, tokens, shown, now);
    if (!asking && found.number && tokens.length <= 4) return openLot(state, tokens, shown, now);
    if (asking) return answer(state, joined, tokens);
    return done(null, { hint: r('hint') });
  }

  if (/ (no sale|unsold|not sold|pass this lot|cancel (this |the )?lot) /.test(joined)) {
    lot.phase = 'nosale';
    return done(r('noSale', { lot: lot.number }));
  }
  if (/ (undo|(cancel|remove) (the |that )?(last )?bid) /.test(joined)) {
    const last = highest(lot);
    if (!last) return done('There is no bid to remove.');
    last.withdrawn = true;
    lot.call = null;
    note(lot, now, 'correction', `Removed ${last.buyer}, ${money(last.price)}`);
    const high = highest(lot);
    return done(`Removed ${last.buyer}, ${money(last.price)}. ${high ? `The highest bid is now ${money(high.price)}, ${high.buyer}.` : 'There are no bids now.'}`);
  }

  const sale = saleAt(tokens);
  takeBids(state, sale ? tokens.slice(0, sale.at) : tokens, shown, now, Boolean(sale));
  if (!sale) return done();

  // Anything after "sold" can only describe this sale. A "yes" here comes before the read-back, so it never counts.
  return startSale(state, tokens.slice(sale.after), shown, now);
}

function openLot(state, tokens, said, now) {
  const { lot, settings } = state;
  const { found, rest } = details(tokens, settings, !lot);
  const same = lot && found.number === lot.number;
  if (lot && !same && lot.bids.length) {
    return { state, say: `Lot ${lot.number} is still open. Say sold, or no sale, first.` };
  }
  const number = found.number ?? Math.max(0, ...state.sales.map((s) => s.lot)) + 1;
  if (state.sales.some((s) => s.lot === number)) return { state, say: `Lot ${number} is already closed. Please use another number.` };
  // "Lot 12" on its own corrects the number of a lot that has no bids yet.
  const onlyNumber = found.number && !['farmer', 'product', 'qty', 'start'].some((k) => found[k]);
  if (lot && onlyNumber) lot.number = number;
  else if (!same) state.lot = newLot(number, now);
  note(state.lot, now, 'heard', said);
  applyDetails(state.lot, found);
  // Bids can follow in the same breath: "... starting at 300. 320, Kumar".
  const starts = scan(rest, readNames(settings.buyers));
  if (starts.some((x) => x.type === 'number')) takeBids(state, rest, null, now, false);
  return { state, say: null };
}

function applyDetails(lot, found) {
  if (found.farmer) lot.farmer = found.farmer;
  if (found.product) lot.product = found.product;
  if (found.qty > 0 && found.qty <= MAX_QTY) {
    lot.qty = found.qty;
    lot.unit = found.unit;
  }
  if (found.start > 0 && found.start <= MAX_PRICE) lot.start = found.start;
}

function takeBids(state, tokens, said, now, selling) {
  const { lot, settings } = state;
  if (said) note(lot, now, 'heard', said);
  let rest = tokens;
  if (!lot.bids.length) {
    const d = details(tokens, settings);
    // A buyer may share a farmer's name. With a price beside it, it is a bid.
    if (d.found.farmer && !d.found.product && !d.found.qty && !d.found.start && scan(tokens, readNames(settings.buyers)).some((x) => x.type === 'buyer')) {
      delete d.found.farmer;
    } else rest = d.rest;
    applyDetails(lot, d.found);
  }

  const items = scan(rest, readNames(settings.buyers));
  if (!items.length) return;
  if (lot.call && now - lot.call.at <= CALL_LASTS && items[0].type !== 'number') items.unshift({ type: 'number', value: lot.call.price });
  lot.call = null;

  // "320 Kumar, 350 Selvi" or "Kumar 320, Selvi 350": the first thing said shows the order.
  const priceFirst = items[0].type === 'number';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const next = items[i + 1];
    if (priceFirst && item.type === 'number') {
      if (next && next.type !== 'number') {
        bid(lot, next, item.value, now);
        i++;
      } else if (!next && !selling) {
        lot.call = { price: item.value, at: now };
        if (!lot.warning) lot.warning = `${money(item.value)}: waiting for the buyer’s name`;
      }
    } else if (!priceFirst && item.type !== 'number' && next?.type === 'number') {
      bid(lot, item, next.value, now);
      i++;
    }
  }
}

function bid(lot, who, price, now) {
  const warn = (text) => {
    lot.warning = text;
    note(lot, now, 'not counted', text);
  };
  if (who.type === 'unclear' || who.type === 'word') {
    // Keep the price for a few seconds, so only the name has to be said again.
    lot.call = { price, at: now };
    return warn(who.type === 'unclear' ? `${money(price)}: was that ${who.value.join(' or ')}? Say the name again`
      : `${money(price)}: “${who.value}” is not on the buyer list. Say the name again`);
  }
  lot.call = null;
  const buyer = who.value;
  const high = highest(lot);
  if (!(price > 0 && price <= MAX_PRICE)) return warn(`${buyer}: that price is not valid`);
  if (high && high.buyer === buyer && high.price === price) return undefined; // the auctioneer repeated the bid
  if (high && price <= high.price) return warn(`${buyer}, ${money(price)} is not higher than ${money(high.price)}`);
  if (!high && lot.start && price < lot.start) return warn(`${buyer}, ${money(price)} is below the starting price`);

  // A huge jump is often a misheard number. It counts only if it is said again.
  const base = high?.price ?? lot.start;
  const repeated = lot.jump && lot.jump.buyer === buyer && lot.jump.price === price;
  if (base && price > base * BIG_JUMP && !repeated) {
    lot.jump = { buyer, price };
    return warn(`${buyer}, ${money(price)} is a big jump. Say it again if it is right`);
  }
  lot.jump = null;
  lot.bids.push({ buyer, price, at: now });
  note(lot, now, 'bid', `${buyer}, ${money(price)}`);
  return undefined;
}

// ---- Checking a sale ----

function startSale(state, tail, said, now) {
  const { lot, settings } = state;
  const r = (key, data) => reply(state.lang, key, data);
  const items = scan(tail, readNames(settings.buyers));
  const prices = [...new Set(items.filter((x) => x.type === 'number').map((x) => x.value))];
  const buyers = [...new Set(items.filter((x) => x.type === 'buyer').map((x) => x.value))];
  const oddName = items.find((x) => x.type === 'unclear' || x.type === 'word');
  const high = highest(lot);

  lot.phase = 'check';
  lot.call = null;
  lot.sale = {
    buyer: buyers.length === 1 ? buyers[0] : high?.buyer ?? null,
    price: prices.length === 1 ? prices[0] : high?.price ?? null,
    issue: null,
  };
  note(lot, now, 'sold', said);

  let issue = null;
  if (prices.length > 1 || buyers.length > 1) issue = r('several');
  else if (oddName && !buyers.length) issue = r('unknownBuyer');
  else if (!high) issue = r('noBids');
  else if (prices.length && prices[0] !== high.price) issue = r('checkPrice', { high: money(high.price), said: money(prices[0]) });
  else if (buyers.length && buyers[0] !== high.buyer) issue = r('checkBuyer', { high: high.buyer, said: buyers[0] });
  // Both can be wrong at once. Each must be answered before anything can be saved.
  const needs = new Set();
  if (issue) {
    if (!high || prices.length > 1 || (prices.length && prices[0] !== high.price)) needs.add('price');
    if (!high || buyers.length > 1 || (oddName && !buyers.length) || (buyers.length && high && buyers[0] !== high.buyer)) needs.add('buyer');
    if (needs.has('price') && needs.has('buyer') && high) {
      issue = r('checkSale', { price: money(high.price), buyer: high.buyer });
    }
    note(lot, now, 'check', issue);
  }
  lot.sale.issue = issue;
  lot.sale.needs = [...needs];
  lot.sale.first = { buyer: lot.sale.buyer, price: lot.sale.price, issue: Boolean(issue) };
  return ask(state);
}

function ask(state) {
  const { lot } = state;
  const r = (key, data) => reply(state.lang, key, data);
  const { sale } = lot;
  const say = (text) => {
    lot.question = text;
    return { state, say: text };
  };
  if (sale.needs.length) {
    if (sale.issue) return say(sale.issue);
    return say(r(sale.needs.includes('price') ? 'askPrice' : 'askBuyer'));
  }
  if (!sale.buyer) return say(r('needBuyer'));
  if (!sale.price) return say(r('needPrice'));
  if (!lot.farmer) return say(r('needFarmer'));
  if (!lot.product) return say(r('needProduct'));
  if (!lot.qty) return say(r('needQty'));
  const high = highest(lot);
  const differs = !high || high.price !== sale.price || high.buyer !== sale.buyer;
  const total = round2(lot.qty * sale.price);
  return say(r('readBack', {
    lot: lot.number, farmer: lot.farmer, product: lot.product, qty: lot.qty, unit: lot.unit, units: plural(lot.unit, lot.qty),
    buyer: sale.buyer, price: money(sale.price), total: money(total), differs,
  }));
}

const readyToSave = (lot) => !lot.sale.needs.length && lot.sale.buyer && lot.sale.price && lot.farmer && lot.product && lot.qty;

function check(state, said, now, shown) {
  const { lot, settings } = state;
  const r = (key, data) => reply(state.lang, key, data);
  const answered = replyKind(said);
  const tokens = tokenize(said);
  const joined = ` ${tokens.join(' ')} `;
  note(lot, now, 'heard', shown);

  if (/ (cancel (the |this )?sale|reopen|re open|not sold|keep bidding|continue bidding) /.test(joined)) {
    lot.phase = 'open';
    lot.sale = null;
    lot.question = null;
    note(lot, now, 'correction', 'Sale cancelled. Bidding open again');
    return { state, say: r('reopened', { lot: lot.number }) };
  }
  if (answered === 'yes') return readyToSave(lot) ? save(state, now) : ask(state);
  if (answered === 'no') {
    lot.question = r('change');
    return { state, say: lot.question };
  }

  const { found, rest } = details(tokens, settings);
  const items = scan(rest, readNames(settings.buyers));
  const prices = [...new Set(items.filter((x) => x.type === 'number').map((x) => x.value))];
  const buyers = [...new Set(items.filter((x) => x.type === 'buyer').map((x) => x.value))];
  // "Not Kumar, Selvi" names two people, so ask again instead of guessing.
  if (prices.length > 1 || buyers.length > 1) {
    lot.question = r('onlyOne');
    return { state, say: lot.question };
  }
  // A name on both lists is the buyer, unless "farmer" is said or only the farmer is missing.
  const farmerOnly = joined.includes(' farmer ') || (!lot.farmer && !lot.sale.needs.length && lot.sale.buyer && lot.sale.price);
  const twoLists = found.farmer && !farmerOnly ? scan([...tokenize(found.farmer)], readNames(settings.buyers)).find((x) => x.type === 'buyer') : null;
  if (twoLists) {
    delete found.farmer;
    if (!buyers.length) buyers.push(twoLists.value);
  }

  const changes = [];
  const { sale } = lot;
  if (prices.length && prices[0] > 0 && prices[0] <= MAX_PRICE) {
    sale.price = prices[0];
    sale.needs = sale.needs.filter((x) => x !== 'price');
    changes.push(`price ${money(prices[0])}`);
  }
  if (buyers.length && !(farmerOnly && found.farmer)) {
    [sale.buyer] = buyers;
    sale.needs = sale.needs.filter((x) => x !== 'buyer');
    changes.push(`buyer ${buyers[0]}`);
  }
  for (const key of ['farmer', 'product']) {
    if (found[key]) {
      lot[key] = found[key];
      changes.push(`${key} ${found[key]}`);
    }
  }
  if (found.qty > 0 && found.qty <= MAX_QTY) {
    lot.qty = found.qty;
    lot.unit = found.unit;
    changes.push(`quantity ${found.qty} ${plural(found.unit, found.qty)}`);
  }
  if (!changes.length) {
    const again = ask(state);
    return { state: again.state, say: readyToSave(lot) ? r('sayYes') : again.say };
  }
  sale.issue = null;
  note(lot, now, 'correction', changes.join(', '));
  return ask(state);
}

/** The farmer's statement and buyer's bill. All totals are worked out here, never by AI. */
export function bill({ qty, price, commission, handling }) {
  const total = round2(qty * price);
  const commissionAmount = round2((total * commission) / 100);
  const handlingAmount = round2(qty * handling);
  return { total, commissionAmount, handlingAmount, farmerGets: round2(total - commissionAmount - handlingAmount), buyerPays: total };
}

function save(state, now) {
  const { lot, settings } = state;
  const { sale } = lot;
  const high = highest(lot);
  note(lot, now, 'saved', `${sale.buyer}, ${money(sale.price)} per ${lot.unit}`);
  const rates = { commission: settings.commission, handling: settings.handling };
  const record = {
    lot: lot.number, sold: true, farmer: lot.farmer, product: lot.product, qty: lot.qty, unit: lot.unit, start: lot.start,
    buyer: sale.buyer, price: sale.price, ...rates, ...bill({ qty: lot.qty, price: sale.price, ...rates }),
    highest: high ? { buyer: high.buyer, price: high.price } : null,
    differs: !high || high.price !== sale.price || high.buyer !== sale.buyer,
    bids: lot.bids, log: lot.log, at: now,
  };
  state.sales.push(record);
  state.lot = null;
  return { state, say: reply(state.lang, 'saved', { lot: record.lot, total: money(record.total), farmerGets: money(record.farmerGets) }), saved: record };
}

function confirmNoSale(state, said, now) {
  const { lot } = state;
  const r = (key) => reply(state.lang, key, { lot: lot.number });
  const answered = replyKind(said);
  if (answered === 'yes') {
    note(lot, now, 'saved', 'Closed without a sale');
    state.sales.push({
      lot: lot.number, sold: false, farmer: lot.farmer, product: lot.product, qty: lot.qty, unit: lot.unit, start: lot.start,
      bids: lot.bids, log: lot.log, at: now,
    });
    state.lot = null;
    return { state, say: r('closed') };
  }
  if (answered === 'no') {
    lot.phase = 'open';
    return { state, say: r('stillOpen') };
  }
  return { state, say: `Say yes to close lot ${lot.number} without a sale, or no to continue.` };
}

// ---- Questions between lots ----

function answer(state, joined, tokens) {
  const sold = state.sales.filter((s) => s.sold);
  if (!sold.length) return { state, say: 'There are no saved sales yet.' };

  const find = (text) => {
    for (let i = 0; i < tokens.length; i++) {
      const hit = nameAt(tokens, i, readNames(text));
      if (hit?.name) return hit.name;
    }
    return null;
  };
  const { found } = details(tokens, state.settings);
  const buyer = find(state.settings.buyers);
  const count = (n) => `${n} ${n === 1 ? 'lot' : 'lots'}`;

  if (buyer && / (buy|bought|owe|owes|pay) /.test(joined)) {
    const mine = sold.filter((s) => s.buyer === buyer);
    const sum = round2(mine.reduce((t, s) => t + s.buyerPays, 0));
    return { state, say: mine.length ? `${buyer} bought ${count(mine.length)} for ${money(sum)}.` : `${buyer} has not bought anything.` };
  }
  let matches = sold;
  if (found.farmer) matches = matches.filter((s) => s.farmer === found.farmer);
  if (found.product) matches = matches.filter((s) => s.product === found.product);
  if (found.farmer || found.product) {
    if (!matches.length) return { state, say: 'I could not find a matching sale.' };
    const s = matches.at(-1);
    const more = matches.length > 1 ? ` There are ${matches.length} matching sales. This is the latest.` : '';
    return { state, say: `${s.farmer}'s ${s.product.toLowerCase()} sold to ${s.buyer} for ${money(s.price)} per ${s.unit}. Total ${money(s.total)}.${more}` };
  }
  if (/ total /.test(joined)) {
    return { state, say: `${count(sold.length)} sold for ${money(round2(sold.reduce((t, s) => t + s.total, 0)))}.` };
  }
  return { state, say: null };
}
