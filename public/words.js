import { normalize } from './languages.js';

// Turns recognised speech into numbers and known names. Built for how speech recognition really
// writes auctions: "3:20" for 320, "3 20", "three twenty", "Kumar's", "selfie" for Selvi.

const list = (s) => s.split(' ');
const SMALL = Object.fromEntries(list(
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
).map((w, i) => [w, i]));
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

export const UNITS = {
  crate: 'crate', crates: 'crate', great: 'crate', greats: 'crate',
  creates: 'crate', create: 'crate', grades: 'crate', grade: 'crate', grapes: 'crate', grace: 'crate', box: 'box', boxes: 'box', bag: 'bag', bags: 'bag', backs: 'bag',
  basket: 'basket', baskets: 'basket', bunch: 'bunch', bunches: 'bunch',
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
};

const isNum = (t) => typeof t === 'number';

/** Lower-case words and numbers. Spoken numbers become digits. */
export function tokenize(text) {
  const clean = normalize(text).toLowerCase()
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/\b(\d{1,2}):(\d{2})\b/g, '$1$2') // "3:20" is 320
    .replace(/['’]s\b/g, '')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2');
  const words = clean.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
  return joinSplit(foldWords(words));
}

function foldWords(words) {
  const out = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    if (/^\d/.test(w)) {
      let n = Number(w);
      if (words[i + 1] === 'hundred') { n *= 100; i++; } else if (words[i + 1] === 'thousand') { n *= 1000; i++; }
      // Chrome often writes 320 as "300 and 20".
      const small = Number(words[i + 2]);
      if (words[i + 1] === 'and' && n >= 100 && n % 100 === 0 && /^\d+$/.test(words[i + 2] ?? '') && small > 0 && small < 100 && !UNITS[words[i + 3]]) {
        n += small;
        i += 2;
      }
      out.push(n);
      i++;
    } else if (w in SMALL || w in TENS || w === 'hundred' || w === 'thousand') {
      const [n, next] = readNumber(words, i);
      out.push(n);
      i = next;
    } else {
      out.push(w);
      i++;
    }
  }
  return out;
}

function readNumber(words, start) {
  let total = 0;
  let current = 0;
  let last = null;
  let i = start;
  for (; i < words.length; i++) {
    const w = words[i];
    if (w === 'hundred' && last !== 'hundred') {
      current = (current || 1) * 100;
      last = 'hundred';
    } else if (w === 'thousand' && last !== 'thousand') {
      total += (current || 1) * 1000;
      current = 0;
      last = 'thousand';
    } else if (w in TENS) {
      if (last === 'unit' && current < 10 && !total) current = current * 100 + TENS[w]; // "three twenty"
      else if (last === null || last === 'hundred' || last === 'thousand') current += TENS[w];
      else break;
      last = 'tens';
    } else if (w in SMALL) {
      if (last === 'unit' || last === 'teen' || (last === 'tens' && SMALL[w] > 9)) break;
      current += SMALL[w];
      last = SMALL[w] > 9 ? 'teen' : 'unit';
    } else if (w === 'and' && (last === 'hundred' || last === 'thousand') && (words[i + 1] in SMALL || words[i + 1] in TENS)) {
      continue;
    } else break;
  }
  return [total + current, i];
}

/** "3 20" is 320, but "lot 3 20 crates" is lot 3 and 20 crates. */
function joinSplit(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const [a, b] = [tokens[i], tokens[i + 1]];
    const split = isNum(a) && isNum(b) && a >= 1 && a <= 9 && b >= 10 && b <= 99 && Number.isInteger(a) && Number.isInteger(b);
    if (split && !LOT.has(out.at(-1)) && out.at(-1) !== 'number' && !UNITS[tokens[i + 2]]) {
      out.push(a * 100 + b);
      i++;
    } else out.push(a);
  }
  return out;
}

export const LOT = new Set(['lot', 'lots', 'lott', 'lord', 'lart']);
// Other ways "lot" and "auction" are heard. Used only while no lot is open: "last 380" can be a bid.
export const LOOSE_LOT = new Set(['last', 'lat', 'lock', 'item', 'auction', 'option', 'action', 'number']);

// ---- Names ----

/** A rough sound of a word, so spelling differences matter less. */
export function sound(word) {
  return word.toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f').replace(/[fw]/g, 'v').replace(/(ck|c|q|g)/g, 'k').replace(/[zx]/g, 's')
    .replace(/th/g, 't').replace(/d/g, 't').replace(/b/g, 'p').replace(/sh/g, 's').replace(/h/g, '')
    .replace(/(ee|ea|ie|y|i|e)+/g, 'i').replace(/(oo|ou|u|o)+/g, 'u').replace(/a+/g, 'a')
    .replace(/(.)\1+/g, '$1');
}

function edits(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** Reads one entry per line: "Selvi, selfie, sell me". The first is the name, the rest are other ways it may be heard. */
export function readNames(text) {
  const names = [];
  for (const line of String(text).split('\n')) {
    const [name, ...also] = line.split(',').map((s) => s.trim().slice(0, 40)).filter(Boolean);
    if (name && !names.some((n) => n.name.toLowerCase() === name.toLowerCase())) names.push({ name, also: also.slice(0, 10) });
  }
  return names.slice(0, 60);
}

/** Two names that sound too alike to tell apart by voice. */
export function soundAlikes(names) {
  const pairs = [];
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
    const [x, y] = [sound(a.name), sound(b.name)];
    if (x === y || (Math.min(x.length, y.length) >= 4 && edits(x, y) <= 1)) pairs.push([a.name, b.name]);
  }));
  return pairs;
}

/**
 * Finds a known name starting at position i.
 * Returns { name, length }, { unclear: [names], length } when two fit equally well, or null.
 */
export function nameAt(tokens, i, names) {
  for (const exact of [true, false]) {
    for (let length = Math.min(3, tokens.length - i); length >= 1; length--) {
      const part = tokens.slice(i, i + length);
      if (part.some(isNum)) continue;
      const said = part.join(' ');
      const hits = [];
      for (const n of names) {
        const forms = [n.name, ...n.also].map((f) => normalize(f).toLowerCase().replace(/['’]s\b/g, ''));
        if (exact) {
          if (forms.includes(said)) hits.push(n.name);
        } else if (!COMMON.has(said) && forms[0].split(' ').length === length && alike(said, forms[0])) hits.push(n.name);
      }
      if (hits.length === 1) return { name: hits[0], length };
      if (hits.length > 1) return { unclear: hits, length };
    }
  }
  return null;
}

function alike(said, form) {
  const [x, y] = [sound(said), sound(form)];
  if (x.length < 3 || y.length < 3) return false;
  // Only the same sound counts: "Coomar" is Kumar, but "comma" is not.
  return x === y;
}

// Words an auctioneer says often. They are never guessed to be someone's name.
export const COMMON = new Set(list(
  'a an and any anyone at again all are back be bid bidder bids buyer by can come correct correction do each else final for from get give go going gone ' +
  'good have hear here high higher highest i in is it last last lot lots me more my new next no not now of offer on once one opening or our per please price ' +
  'rate right rupee rupees rs sale same selling sell sir madam sold so starting start start started still take thank thanks that the then there this to today total ' +
  'twice two up us very want we what who will with yes you your farmer number crate crates box boxes bag bags basket baskets bunch bunches kg kgs kilo kilos change ' +
  'cancel undo save ok okay sorry make should was how much did has bought ones time times base begin beginning final fair warning bits bidding item items auction action option closed close done deal winner save it',
));
