import test from 'node:test';
import assert from 'node:assert/strict';
import { bill, checkSettings, chooseGuess, DEFAULTS, freshState, hear, highest, learnSpellings, replyKind, saleMayContinue } from '../public/auction.js';
import { LANGUAGES, LINES, localWord, toEnglish } from '../public/languages.js';
import { nameAt, readNames, soundAlikes, tokenize } from '../public/words.js';

// Names that are easy to mishear, to keep the tests difficult.
const HARD = {
  buyers: 'Kumar\nSelvi, selfie, sylvie, silvi\nArjun, arjuna\nPriya, prayer',
  farmers: 'Murugan, morgan, muruga\nLakshmi, laxmi\nJoseph',
  products: 'Tomatoes, tomato\nOnions, onion\nPotatoes, potato',
  commission: 4,
  handling: 2,
};

function auction(settings = HARD) {
  let state = freshState(settings);
  let now = 1_000_000;
  const say = (text, wait = 1000) => {
    now += wait;
    const result = hear(state, text, now);
    state = result.state;
    return result;
  };
  return {
    say,
    get lot() { return state.lot; },
    get sales() { return state.sales; },
    get high() { const h = highest(state.lot); return h && [h.buyer, h.price]; },
    get bids() { return state.lot.bids.map((b) => [b.buyer, b.price]); },
  };
}
const OPEN = "Lot 12 Murugan's tomatoes 40 crates starting at 300 per crate";

test('reads numbers the way speech recognition writes them', () => {
  assert.deepEqual(tokenize('3:20 Kumar'), [320, 'kumar']);
  assert.deepEqual(tokenize('3 20 Kumar'), [320, 'kumar']);
  assert.deepEqual(tokenize('three twenty Kumar'), [320, 'kumar']);
  assert.deepEqual(tokenize('₹1,250 Kumar'), [1250, 'kumar']);
  assert.deepEqual(tokenize('350Selvi'), [350, 'selvi']);
  assert.deepEqual(tokenize('three hundred and eighty'), [380]);
  assert.deepEqual(tokenize('lot 3 20 crates'), ['lot', 3, 20, 'crates']);
});

test('finds listed names despite spelling, but not in ordinary auction words', () => {
  const buyers = readNames(HARD.buyers);
  const name = (text) => nameAt(tokenize(text), 0, buyers)?.name;
  for (const [heard, expected] of [['selfie', 'Selvi'], ['Selvy', 'Selvi'], ['Kumaar', 'Kumar'], ['Coomar', 'Kumar'], ['Arjun', 'Arjun']]) {
    assert.equal(name(heard), expected, heard);
  }
  for (const word of ['going', 'rupees', 'sold', 'crates', 'table', 'computer', 'camera']) assert.equal(name(word), undefined, word);
  assert.deepEqual(soundAlikes(readNames('Kumar\nKumari\nSelvi')), [['Kumar', 'Kumari']]);
});

test('opens a lot from one sentence or several pieces', () => {
  const whole = auction();
  whole.say(OPEN);
  const pieces = auction();
  ['lot 12', "Murugan's tomatoes", '40 crates', 'starting at 300'].forEach((t) => pieces.say(t));
  for (const a of [whole, pieces]) {
    const { number, farmer, product, qty, unit, start, bids } = a.lot;
    assert.deepEqual([number, farmer, product, qty, unit, start, bids.length], [12, 'Murugan', 'Tomatoes', 40, 'crate', 300, 0]);
  }
});

test('hears bids in either order, in one breath, and across pauses', () => {
  const expected = [['Kumar', 320], ['Selvi', 350], ['Kumar', 380]];
  const ways = [
    ['320 Kumar 350 Selvi 380 Kumar'],
    ['Kumar 320 Selvi 350 Kumar 380'],
    ['3:20 Kumar', '3 50 selfie', 'three eighty Coomar'],
    ['320', 'Kumar', '350', 'Selvi', '380', 'Kumar'],
    ['320 rupees from Kumar, 350 Selvi going once', '380 to Kumar going twice'],
  ];
  for (const way of ways) {
    const a = auction();
    a.say(OPEN);
    way.forEach((t) => a.say(t));
    assert.deepEqual(a.bids, expected, way.join(' | '));
  }
});

test('asking for a price is not a bid, and old prices are forgotten', () => {
  const a = auction();
  a.say(OPEN);
  a.say('320 Kumar');
  a.say('do I hear 400');
  a.say('Selvi 350');
  assert.deepEqual(a.high, ['Selvi', 350]);
  a.say('380');
  a.say('Kumar', 9000);
  assert.deepEqual(a.high, ['Selvi', 350]);
});

test('does not count unknown buyers, low bids, or sudden huge bids', () => {
  const a = auction();
  a.say(OPEN);
  a.say('250 Kumar');
  assert.equal(a.high, null);
  assert.match(a.lot.warning, /below the starting price/);
  a.say('350 Ramesh');
  assert.equal(a.high, null);
  assert.match(a.lot.warning, /ramesh.*not on the buyer list/);
  a.say('350 Selvi');
  a.say('340 Kumar');
  assert.deepEqual(a.high, ['Selvi', 350]);
  a.say('3800 Kumar');
  assert.deepEqual(a.high, ['Selvi', 350]);
  assert.match(a.lot.warning, /big jump/);
  a.say('3800 Kumar');
  assert.deepEqual(a.high, ['Kumar', 3800]);
});

test('catches a wrong price and saves only the corrected, confirmed sale', () => {
  const a = auction();
  a.say(OPEN);
  a.say('320 Kumar 350 Selvi 380 Kumar');
  assert.match(a.say('sold to Kumar for 350').say, /Check the price. The highest bid was ₹380, but you said ₹350/);
  a.say('yes');
  assert.equal(a.sales.length, 0);
  assert.match(a.say('correct 380').say, /Sold to Kumar for ₹380 per crate. Total ₹15,200. Shall I save it/);
  assert.equal(a.sales.length, 0);
  const { saved } = a.say('Yes.');
  assert.deepEqual([saved.buyer, saved.price, saved.total, saved.differs], ['Kumar', 380, 15200, false]);
  assert.equal(a.lot, null);
  assert.ok(saved.log.some((l) => l.kind === 'check') && saved.log.some((l) => l.kind === 'correction'));
});

test('a wrong buyer, or both wrong, must each be fixed', () => {
  const a = auction();
  a.say(OPEN);
  a.say('320 Kumar 350 Selvi');
  assert.match(a.say('sold to Kumar for 350').say, /Check the buyer/);
  assert.match(a.say('Selvi').say, /Sold to Selvi for ₹350/);
  a.say('cancel sale');
  assert.equal(a.lot.phase, 'open');
  assert.match(a.say('sold to Arjun for 300').say, /Please say the correct buyer and price/);
  assert.match(a.say('350').say, /correct buyer/);
  a.say('yes');
  assert.equal(a.sales.length, 0);
  assert.match(a.say('Selvi').say, /Shall I save it/);
});

test('a "yes" said before the read-back never counts', () => {
  const a = auction();
  a.say(OPEN);
  a.say('320 Kumar sold to Kumar for 320 yes yes');
  assert.equal(a.sales.length, 0);
  assert.equal(a.lot.phase, 'check');
  assert.equal(replyKind('yes but 350'), null);
  assert.equal(replyKind('yes save it'), 'yes');
  assert.match(a.say('yes but 350').say, /₹350.*different from the highest bid/);
  assert.equal(a.sales.length, 0);
  assert.equal(a.say('yes').saved.differs, true);
});

test('asks for missing details before saving', () => {
  const a = auction();
  a.say('lot 7');
  a.say('320 Kumar');
  assert.match(a.say('sold').say, /Who is the farmer/);
  assert.match(a.say('Lakshmi').say, /What is being sold/);
  assert.match(a.say('onions').say, /How much/);
  a.say('yes');
  assert.equal(a.sales.length, 0);
  assert.match(a.say('25 bags').say, /Lakshmi, 25 bags of onions/);
  assert.equal(a.say('yes').saved.total, 8000);
});

test('a name on both lists can be corrected as the buyer or the farmer', () => {
  const a = auction({ ...HARD, farmers: 'Murugan\nKumar' });
  a.say(OPEN);
  a.say('320 Selvi');
  a.say('sold');
  assert.match(a.say('Kumar').say, /Murugan, 40.*Sold to Kumar/);
  assert.match(a.say('farmer is Kumar').say, /Kumar, 40/);
});

test('sold with no bids, an unknown buyer, or two prices needs an answer', () => {
  const none = auction();
  none.say(OPEN);
  assert.match(none.say('sold to Kumar for 320').say, /did not hear any bids/);
  assert.match(none.say('Kumar 320').say, /different from the highest bid/);

  const unknown = auction();
  unknown.say(OPEN);
  unknown.say('320 Kumar');
  assert.match(unknown.say('sold to Ramesh for 320').say, /did not recognise the buyer/);
  unknown.say('yes');
  assert.equal(unknown.sales.length, 0);

  const two = auction();
  two.say(OPEN);
  two.say('320 Kumar');
  assert.match(two.say('sold to Kumar for 320 350').say, /more than one/);
});

test('waits for the rest of a sale that arrives in pieces', () => {
  assert.equal(saleMayContinue('sold', DEFAULTS), true);
  assert.equal(saleMayContinue('380 Kumar sold to Kumar for', DEFAULTS), true);
  assert.equal(saleMayContinue('sold to Kumar for 380', DEFAULTS), false);
  assert.equal(saleMayContinue('380 Kumar', DEFAULTS), false);
});

test('undo, no sale, open lots and repeated lot numbers', () => {
  const a = auction();
  a.say(OPEN);
  a.say('320 Kumar 350 Selvi');
  assert.match(a.say('undo').say, /Removed Selvi, ₹350. The highest bid is now ₹320, Kumar/);
  assert.match(a.say('lot 13 onions').say, /Lot 12 is still open/);
  a.say('no sale');
  a.say('maybe');
  assert.equal(a.sales.length, 0);
  a.say('yes');
  assert.deepEqual([a.sales.length, a.sales[0].sold], [1, false]);
  assert.match(a.say('lot 12 onions').say, /already closed/);
  a.say('next lot onions');
  assert.equal(a.lot.number, 13);
});

test('answers questions from saved sales, but not while an auction is open', () => {
  const a = auction();
  assert.match(a.say('what is the total').say, /no saved sales/);
  a.say(OPEN);
  a.say('380 Kumar');
  assert.equal(a.say('how much will you give').say, null);
  a.say('sold');
  a.say('yes');
  assert.match(a.say("How much did Murugan's tomatoes sell for?").say, /sold to Kumar for ₹380 per crate. Total ₹15,200/);
  assert.match(a.say('How much did Kumar buy?').say, /1 lot for ₹15,200/);
  assert.match(a.say('What is the total?').say, /1 lot sold for ₹15,200/);
});

test('bills add up and settings are checked', () => {
  assert.deepEqual(bill({ qty: 40, price: 380, commission: 4, handling: 2 }), {
    total: 15200, commissionAmount: 608, handlingAmount: 80, farmerGets: 14512, buyerPays: 15200,
  });
  assert.equal(checkSettings({ ...DEFAULTS, commission: 'x' }), null);
  assert.equal(checkSettings({ ...DEFAULTS, buyers: ' ' }), null);
  assert.equal(checkSettings({ ...DEFAULTS, commission: -1 }), null);
  assert.equal(checkSettings({ ...DEFAULTS, commission: '5' }).commission, 5);
});

// The sentences below are what Chrome's speech recognition really wrote for our test recordings.

test('joins split prices, which Chrome writes very often', () => {
  assert.deepEqual(tokenize('300 and 20 Kumar'), [320, 'kumar']);
  assert.deepEqual(tokenize('the price is 300 and ₹80'), ['the', 'price', 'is', 380]);
  assert.deepEqual(tokenize('starting at 300 and 25 crates'), ['starting', 'at', 300, 'and', 25, 'crates']);
  const a = auction();
  a.say('next item Joseph potatoes 30 boxes starting price 200 rupees');
  a.say('300 and 20 Kumar 300 and 50 selfie 300 and 80 Kumar');
  assert.deepEqual(a.bids, [['Kumar', 320], ['Selvi', 350], ['Kumar', 380]]);
});

test('opens a lot when "lot" or "crates" is misheard', () => {
  const cases = [
    ['Lachu Lakshmi onions 25 creates starting at 450', ['Lakshmi', 'Onions', 25, 450]],
    ['what will Murugan stomatas 40 crates starting at 300', ['Murugan', null, 40, 300]],
    ['watch well me regins tomatoes 40 grades starting at 300', [null, 'Tomatoes', 40, 300]],
    ['new action Murugan tomatoes 40 boxes starting price 300 rupees', ['Murugan', 'Tomatoes', 40, 300]],
    ['start option number 12 Lakshmi onions 25 bags starting price 400 and 50 rupees', ['Lakshmi', 'Onions', 25, 450]],
  ];
  for (const [text, expected] of cases) {
    const a = auction();
    a.say(text);
    const { farmer, product, qty, start } = a.lot;
    assert.deepEqual([farmer, product, qty, start], expected, text);
  }
});

test('a misheard word gives a hint, not a wrong answer, and "last" never ends bidding', () => {
  const a = auction();
  for (const text of ['last', 'what', 'not well']) {
    const r = a.say(text);
    assert.equal(r.say, null, text);
    assert.match(r.hint, /Next item/);
    assert.equal(a.lot, null);
  }
  a.say('next item Joseph potatoes 30 boxes starting price 200');
  a.say('last 380 Kumar');
  assert.deepEqual([a.lot.number, ...a.high], [1, 'Kumar', 380]);
});

test('"Winner is" closes a sale, with the same checks as "sold"', () => {
  const a = auction();
  a.say(OPEN);
  a.say('300 and 80 Kumar');
  assert.match(a.say('winner is Kumar 300 and 50 rupees').say, /Check the price/);
  a.say('yes save it');
  assert.equal(a.sales.length, 0);
  assert.match(a.say('the prices 300 and 80 Rupees').say, /₹380 per crate/);
  assert.equal(a.say('yes save it').saved.price, 380);
});

test("another guess can add something missing, but never change what was heard", () => {
  const open = hear(freshState(HARD), OPEN).state;
  assert.equal(chooseGuess(['300 and 20 rupees', '300 and 20 Kumar'], open), '300 and 20 Kumar');
  assert.equal(chooseGuess(['500 and 10 origin', '110 Arjun'], open), '500 and 10 origin', 'different price');
  assert.equal(chooseGuess(['350 foo', '350 Kumar', '350 Priya'], open), '350 foo', 'guesses disagree');
  assert.equal(chooseGuess(['350 Kumar', '350 Priya sold'], open), '350 Kumar', 'different buyer');
  const checking = hear(hear(open, '320 Kumar').state, 'sold').state;
  assert.equal(chooseGuess(['years', 'yes'], checking), 'years', 'never becomes a yes');
});

test('learns safe spellings only', () => {
  const learn = (...guesses) => learnSpellings('Selvi', guesses, HARD, 'buyers');
  assert.deepEqual(learn('300 rupees Saudi', '300 survey'), ['saudi', 'survey']);
  assert.deepEqual(learn('300 rupees', 'Selvi', '300 rupees Selvi'), []);
  assert.deepEqual(learn('300 rupees Kumar', '300 rupees sold', '300 rupees yes', '300 rupees sorry'), []);
  const taught = { ...HARD, buyers: HARD.buyers.replace('silvi', 'silvi, saudi') };
  const a = auction(taught);
  a.say(OPEN);
  a.say('300 and 50 Saudi');
  assert.deepEqual(a.high, ['Selvi', 350]);
});

test('"comma" is never taken as Kumar, and only the name has to be said again', () => {
  const a = auction({ ...DEFAULTS });
  a.say('next item Lakshmi tomatoes 40 boxes starting price 300 rupees');
  a.say('300 and 20 rupees comma');
  assert.equal(a.high, null);
  assert.match(a.lot.warning, /“comma” is not on the buyer list. Say the name again/);
  a.say('Kumar');
  assert.deepEqual(a.high, ['Kumar', 320]);
  for (const word of ['comma', 'coma', 'prior', 'divide', 'victim', 'tomorrow']) {
    assert.equal(nameAt([word], 0, readNames(DEFAULTS.buyers)), null, word);
  }
});

test("uses Chrome's own \"Kumar\" guess, and keeps its first guess in the record", () => {
  const open = hear(freshState(), 'next item Lakshmi tomatoes 40 boxes starting price 300 rupees').state;
  const guesses = ['300 and 20 rupees comma', '300 and 20 rupees Kumar'];
  const chosen = chooseGuess(guesses, open);
  assert.equal(chosen, guesses[1]);
  const { state } = hear(open, chosen, Date.now(), { first: guesses[0] });
  assert.equal(highest(state.lot).buyer, 'Kumar');
  assert.ok(state.lot.log.some((l) => l.text.includes('first guess: “300 and 20 rupees comma”')));
});

for (const [lang, { label }] of Object.entries(LANGUAGES)) {
  test(`a full sale in ${label}: wrong price caught, early yes ignored, then saved`, () => {
    const L = LINES[lang];
    const w = (name) => localWord(name, lang);
    let state = freshState();
    let now = 1_000_000;
    const say = (text) => {
      now += 1500;
      const r = hear(state, text, now, { lang });
      state = r.state;
      return r;
    };
    say(L.open(w('Lakshmi'), w('Tomatoes'), 40, 300));
    const { farmer, product, qty, unit, start } = state.lot;
    assert.deepEqual([farmer, product, qty, unit, start], ['Lakshmi', 'Tomatoes', 40, 'box', 300]);
    // Two bids with no pause between them, as in fast speech.
    say(`${L.bid(320, w('Kumar'))} ${L.bid(350, w('Priya'))}`);
    say(L.bid(380, w('Kumar')));
    assert.deepEqual(state.lot.bids.map((b) => [b.buyer, b.price]), [['Kumar', 320], ['Priya', 350], ['Kumar', 380]]);
    assert.equal(saleMayContinue(L.close(w('Kumar'), 350), DEFAULTS, lang), false);

    const asked = say(`${L.close(w('Kumar'), 350)} ${L.yes}`).say;
    assert.match(asked, /₹380.*₹350/);
    say(L.yes);
    assert.equal(state.sales.length, 0);
    assert.match(say(L.fix(380)).say, /₹15,200/);
    assert.equal(state.sales.length, 0);
    const { saved } = say(L.yes);
    assert.deepEqual([saved.buyer, saved.price, saved.total, saved.farmerGets], ['Kumar', 380, 15200, 14512]);
    if (lang !== 'en') assert.ok(saved.log.some((l) => l.text.includes(w('Kumar'))), 'the record keeps the original words');
  });
}

test('reads spoken numbers in each language', () => {
  const cases = [
    ['ta', 'முந்நூற்றி இருபது', '320'], ['ta', 'ஆயிரத்து ஐநூறு', '1500'], ['ta', 'நாற்பது பெட்டி', '40 boxes'],
    ['hi', 'तीन सौ बीस', '320'], ['hi', '3 सौ 20', '320'], ['hi', 'एक हज़ार पाँच सौ', '1500'],
    ['ml', 'മുന്നൂറ്റി ഇരുപത്', '320'], ['te', 'మూడు వందల ఇరవై', '320'], ['te', 'నూట యాభై', '150'],
    ['kn', 'ಮುನ್ನೂರ ಇಪ್ಪತ್ತು', '320'], ['kn', 'ಸಾವಿರದ ಐನೂರು', '1500'],
    ['hi', '३२० रुपये', '320 rupees'], ['ta', '3 பெட்டி', '3 boxes'],
  ];
  for (const [lang, text, expected] of cases) assert.equal(toEnglish(text, lang), expected, text);
});

test('"do not save" is never a yes', () => {
  const cases = { en: 'do not save it', ta: 'சேமிக்க வேண்டாம்', hi: 'सेव मत करो', ml: 'സേവ് ചെയ്യണ്ട', te: 'సేవ్ చేయవద్దు', kn: 'ಸೇವ್ ಮಾಡಬೇಡಿ' };
  for (const [lang, text] of Object.entries(cases)) assert.notEqual(replyKind(toEnglish(text, lang)), 'yes', text);
  for (const text of ['सही नहीं है', 'हाँ मत करो']) assert.notEqual(replyKind(toEnglish(text, 'hi')), 'yes', text);
});

test('learns how a name is written in another language', () => {
  assert.deepEqual(learnSpellings('Kumar', ['300 ரூபாய் குமாரு', '300 ரூபாய் குமார்', '300 ரூபாய் பிரியா'], DEFAULTS, 'buyers', 'ta'), ['குமாரு']);
});
