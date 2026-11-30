import { freshState, hear, learnSpellings, money, plural, round2 } from './auction.js';
import { LANGUAGES, LINES, localWord } from './languages.js';
import { checkItem, knownProduct, PRODUCTS, UNIT_CHOICES } from './plan.js';
import { drawBoard, drawPlanned, drawSale, drawSteps, el, pictureFor, quantity } from './view.js';
import { Conversation, Listener, canListen, getLanguage, setLanguage } from './voice.js';
import { readNames, soundAlikes } from './words.js';

const $ = (id) => document.getElementById(id);
const STATUS = { off: '', listening: 'Listening', speaking: 'BidVoice is speaking. Wait for it to finish.',
  reading: 'This device has no voice for this language. Read the reply, then wait for “Listening”.' };
const busy = (status) => status === 'speaking' || status === 'reading';
const PROBLEMS = {
  mic: 'The microphone could not be used. Allow it in your browser settings, then try again. You can also type below.',
  network: 'Speech recognition could not connect. Check your internet connection, then start again. You can also type below.',
  server: 'BidVoice did not respond. Check the sales list before you repeat anything.',
  browser: 'Voice input is not available in this browser. Open BidVoice in Google Chrome, or dictate with Wispr Flow into the box.',
};

let state = freshState();
const VIEWS = ['story', 'create', 'auction', 'sales', 'practice', 'setup'];
let view = null;

function problem(text) {
  $('problem').hidden = !text;
  $('problem').textContent = text ?? '';
}

async function request(url, body) {
  const options = body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { shown: data.error });
  return data;
}

/** What the open lot would look like if the words heard so far turn out to be final. */
function preview(current, text) {
  if (!text || current.lot?.phase !== 'open') return null;
  const { state: next } = hear(current, text, Date.now(), { lang: getLanguage() });
  return next.lot?.number === current.lot.number ? next.lot : null;
}

// ---- Auction ----

function drawAuction(heard = '') {
  drawBoard($('board'), state, preview(state, heard));
  drawSteps($('steps'), state);
  drawUpNext();
}

const live = new Conversation({
  send: (text, first) => request('/api/hear', { text, first, lang: getLanguage() }),
  getState: () => state,
  onResult(result, text) {
    state = result.state;
    $('heard').textContent = `“${text}”`;
    if (result.say ?? result.hint) $('say').textContent = result.say ?? result.hint;
    drawAuction();
    if (result.saved || !state.lot) drawSales(result.saved?.lot);
    drawPlan();
  },
  onHearing(text) {
    if (text) $('heard').textContent = `${text}…`;
    drawAuction(text);
  },
  onStatus(status) {
    $('status').textContent = STATUS[status];
    $('text').readOnly = busy(status);
    $('mic').textContent = live.on ? 'Stop listening' : 'Start listening';
    $('mic').classList.toggle('on', live.on);
  },
  async onProblem(kind) {
    problem(PROBLEMS[kind]);
    if (kind === 'server') await refresh().catch(() => {});
  },
});

$('mic').addEventListener('click', () => {
  if (live.on) return live.stop();
  if (!canListen) return problem(PROBLEMS.browser);
  problem();
  // Start recognition before anything else, so the browser links it to this click.
  return live.start();
});

$('type').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('text').value.trim();
  if (!text) return;
  $('text').value = '';
  problem();
  live.submit(text);
});

// Wispr Flow needs the microphone, so pause ours while the box is in use.
$('text').addEventListener('focus', () => { if (live.on) live.stop(); });

/** Dictation adds many characters at once. Typing adds one. Dictated text is sent without pressing Enter. */
function sendDictation(box) {
  let timer;
  box.addEventListener('input', (event) => {
    clearTimeout(timer);
    const dictated = event.inputType === 'insertFromPaste' || (event.data ?? '').length > 1;
    if (dictated) timer = setTimeout(() => box.form.requestSubmit(), 500);
  });
}
sendDictation($('text'));
sendDictation($('practice-box'));

// ---- Add auction ----

const planForm = $('plan-form');
const field = (name) => planForm.elements[name];
let editing = null; // the id of the auction being changed
let saving = false;

function drawUpNext() {
  const item = state.lot ? null : state.plan[0];
  $('up-next').hidden = !item;
  if (!item) return;
  $('up-next-picture').src = pictureFor(item.product);
  $('up-next-text').replaceChildren(el('strong', '', `Up next: ${item.product}`), el('span', '', `${item.farmer}, ${quantity(item)}, from ${money(item.start)} per ${item.unit}`));
}

function drawPreview() {
  const unit = field('unit').value;
  const product = field('product').value.trim();
  const qty = Number(field('qty').value);
  const start = Number(field('start').value);
  $('plan-price-label').textContent = `Starting price (₹ per ${unit})`;
  $('preview-picture').src = pictureFor(product);
  $('preview-name').textContent = knownProduct(product).name || 'Your product';
  $('preview-facts').textContent = [field('farmer').value.trim() || 'Farmer', qty > 0 ? `${qty} ${plural(unit, qty)}` : 'quantity'].join(', ');
  $('preview-price').replaceChildren(start > 0 ? money(start) : '₹0', el('span', '', ` per ${unit}`));
  $('preview-total').textContent = qty > 0 && start > 0 ? `Total at the starting price: ${money(round2(qty * start))}` : 'Add the quantity and price to see the total.';
}

function drawPlan() {
  const { plan, lot } = state;
  $('plan-count').textContent = plan.length ? `(${plan.length})` : '';
  $('plan-empty').hidden = plan.length > 0;
  $('plan-blocked').hidden = !lot || !plan.length;
  $('plan-blocked').textContent = lot ? `Finish lot ${lot.number} before starting another auction.` : '';
  $('plan-list').replaceChildren(...plan.map((item) => drawPlanned(item, !lot, { start: startPlanned, edit: editPlanned, remove: deletePlanned })));
  const options = (id, names) => $(id).replaceChildren(...[...new Set(names)].map((value) => Object.assign(document.createElement('option'), { value })));
  options('product-list', [...Object.keys(PRODUCTS), ...readNames(state.settings.products).map((n) => n.name)]);
  options('farmer-list', readNames(state.settings.farmers).map((n) => n.name));
}

function resetPlanForm() {
  editing = null;
  planForm.reset();
  planForm.querySelector('details').open = false;
  $('plan-title').textContent = 'New auction';
  $('plan-save').textContent = 'Save auction';
  $('plan-cancel').hidden = true;
  planError();
  drawPreview();
}

function planError(text) {
  $('plan-error').hidden = !text;
  $('plan-error').textContent = text ?? '';
}

/** Sends one change. Returns false, with a message on screen, if it could not be made. */
async function changePlan(url, body) {
  if (saving) return false;
  saving = true;
  try {
    ({ state } = await request(url, body));
    drawAll();
    return true;
  } catch (error) {
    // The list may have changed on another screen.
    await refresh().catch(() => {});
    problem(error.shown ?? PROBLEMS.server);
    return false;
  } finally {
    saving = false;
  }
}

async function startPlanned(item) {
  problem();
  if (live.on) live.stop();
  if (!await changePlan('/api/plan/start', { id: item.id })) return;
  if (editing === item.id) resetPlanForm();
  $('say').textContent = `Lot ${state.lot.number} is ready. Start listening and call the first bid.`;
  $('say').lang = 'en';
  $('heard').textContent = '';
  go('auction');
  $('mic').focus({ preventScroll: true });
}

function editPlanned(item) {
  editing = item.id;
  for (const key of ['farmer', 'product', 'qty', 'unit', 'start']) field(key).value = item[key];
  field('also').value = '';
  $('plan-title').textContent = 'Edit auction';
  $('plan-save').textContent = 'Save changes';
  $('plan-cancel').hidden = false;
  $('plan-done').textContent = '';
  planError();
  drawPreview();
  planForm.scrollIntoView({ block: 'center' });
  field('product').focus({ preventScroll: true });
}

async function deletePlanned(item) {
  if (!confirm(`Delete the auction for ${item.product} from ${item.farmer}?`)) return;
  problem();
  if (!await changePlan('/api/plan/delete', { id: item.id })) return;
  if (editing === item.id) resetPlanForm();
  $('plan-done').textContent = `Deleted: ${item.product} from ${item.farmer}`;
}

planForm.addEventListener('input', () => {
  planError();
  $('plan-done').textContent = '';
  drawPreview();
});
planForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  problem();
  const values = Object.fromEntries(new FormData(planForm));
  const { item, error } = checkItem(values);
  if (error) return planError(error);
  const changed = Boolean(editing);
  if (!await changePlan('/api/plan/save', { ...values, id: editing })) return undefined;
  resetPlanForm();
  $('plan-done').textContent = `${changed ? 'Changes saved' : 'Saved'}: ${item.product} from ${item.farmer}`;
  return field('product').focus({ preventScroll: true });
});
$('plan-cancel').addEventListener('click', resetPlanForm);
$('up-next-start').addEventListener('click', () => { if (state.plan[0]) startPlanned(state.plan[0]); });
$('plan-unit').append(...UNIT_CHOICES.map((unit) => Object.assign(document.createElement('option'), { value: unit, textContent: unit })));
drawPreview();

// ---- Sales ----

function printSale(box) {
  box.open = true;
  box.classList.add('printing');
  window.addEventListener('afterprint', () => box.classList.remove('printing'), { once: true });
  window.print();
}

function drawSales(openLot) {
  const open = new Set([...document.querySelectorAll('.sale[open]')].map((d) => Number(d.dataset.lot)));
  if (openLot) open.add(openLot);
  $('total').textContent = money(state.sales.reduce((sum, s) => sum + (s.total ?? 0), 0));
  const soldCount = state.sales.filter((s) => s.sold).length;
  $('sale-count').textContent = soldCount ? `${soldCount} ${soldCount === 1 ? 'lot' : 'lots'} sold` : '';
  $('no-sales').hidden = state.sales.length > 0;
  $('clear').hidden = !state.sales.length && !state.lot;
  $('sale-list').replaceChildren(...[...state.sales].reverse().map((s) => drawSale(s, open.has(s.lot), printSale)));
}

$('clear').addEventListener('click', async () => {
  if (!confirm('Delete all sales and the open lot? This cannot be undone.')) return;
  live.stop();
  try {
    ({ state } = await request('/api/clear', {}));
    $('say').textContent = 'Speak like you normally run an auction.';
    $('heard').textContent = '';
    drawAll();
  } catch (error) {
    problem(error.shown ?? PROBLEMS.server);
  }
});

// ---- Voice check: runs entirely in this page, so it never touches real sales ----

const AUCTIONS = 10;
const QTY = [40, 25, 30, 15, 50, 20, 35, 10, 45, 60];
const START = [300, 450, 200, 620, 150, 380, 270, 540, 410, 230];
const STEP = [20, 30, 25, 40, 10, 50, 20, 30, 15, 35];

function makeScripts(settings) {
  const say = LINES[getLanguage()];
  const local = (name) => localWord(name, getLanguage());
  const names = (key) => readNames(settings[key]).map((n) => n.name);
  const [buyers, farmers, products] = ['buyers', 'farmers', 'products'].map(names);
  return Array.from({ length: AUCTIONS }, (_, i) => {
    const bids = Array.from({ length: 4 }, (__, k) => ({
      buyer: buyers[(i + k + (k > 1 ? 1 : 0)) % buyers.length], price: START[i] + STEP[i] * (k + 1),
    }));
    const last = bids.at(-1);
    const farmer = farmers[i % farmers.length];
    const product = products[i % products.length];
    return {
      lot: i + 1, farmer, product, qty: QTY[i], start: START[i], bids, buyer: last.buyer, price: last.price,
      lines: [
        say.open(local(farmer), local(product), QTY[i], START[i]),
        ...bids.map((b) => say.bid(b.price, local(b.buyer))),
        say.close(local(last.buyer), last.price),
      ],
    };
  });
}

const trial = { flow: false, state: null, scripts: [], results: [], now: null };

const rehearsal = new Conversation({
  send: async (text, first) => hear(trial.state, text, Date.now(), { lang: getLanguage(), first }),
  getState: () => trial.state,
  onResult(result, text) {
    const { now } = trial;
    if (!now) return;
    trial.state = result.state;
    now.heard.push(text);
    $('practice-heard').textContent = `“${text}”`;
    if (result.say ?? result.hint) $('practice-say').textContent = result.say ?? result.hint;
    const { lot } = trial.state;
    // Judge the first read-back, before any corrections.
    if (lot?.phase === 'check' && !now.first) now.first = { ...lot.sale.first, bids: lot.bids.map((b) => `${b.price} ${b.buyer}`) };
    drawBoard($('practice-board'), trial.state);
    const closed = trial.state.sales.at(-1);
    if (closed) finishAuction(closed.sold ? closed : null);
  },
  onHearing(text) {
    if (!trial.now) return;
    if (text) $('practice-heard').textContent = `${text}…`;
    drawBoard($('practice-board'), trial.state, preview(trial.state, text));
  },
  onStatus(status) {
    $('practice-status').textContent = status === 'off' && trial.flow ? 'Ready for Wispr Flow' : STATUS[status];
    $('practice-box').readOnly = busy(status);
  },
  onProblem(kind) {
    problem(`${PROBLEMS[kind] ?? PROBLEMS.network} The voice check has stopped, so start it again.`);
    closeTrial();
  },
});

function nextAuction() {
  const script = trial.scripts[trial.results.length];
  if (!script) return showResults();
  trial.state = freshState(state.settings);
  trial.now = { script, heard: [], first: null };
  $('practice-step').textContent = `Auction ${script.lot} of ${AUCTIONS}. Read this aloud:`;
  $('script').replaceChildren(...script.lines.map((line) => el('li', '', line)));
  $('practice-say').textContent = '';
  $('practice-heard').textContent = '';
  drawBoard($('practice-board'), trial.state);
  return undefined;
}

function finishAuction(saved) {
  const { script, heard, first } = trial.now;
  const same = (a) => Boolean(a) && a.buyer === script.buyer && a.price === script.price;
  trial.results.push({
    script, heard, first, saved,
    right: same(first) && !first.issue,
    savedWrong: Boolean(saved) && !(same(saved) && ['farmer', 'product', 'qty'].every((k) => saved[k] === script[k]) && saved.unit === 'box'),
    bidsRight: script.bids.filter((b) => first?.bids.includes(`${b.price} ${b.buyer}`)).length,
  });
  trial.now = null;
  nextAuction();
}

function closeTrial() {
  trial.now = null;
  rehearsal.stop();
  $('practice-box').value = '';
  $('practice-run').hidden = true;
  $('practice-intro').hidden = false;
}

function showResults() {
  closeTrial();
  const { results } = trial;
  const count = (key) => results.filter((r) => r[key]).length;
  const right = count('right');
  const wrong = count('savedWrong');
  const unfinished = results.filter((r) => !r.saved).length;
  const bids = results.reduce((sum, r) => sum + r.bidsRight, 0);
  const rows = [
    ['Voice input', `${trial.flow ? 'Wispr Flow' : 'Chrome'}, ${LANGUAGES[getLanguage()].label}`],
    ['Right price and buyer at the first read-back', `${right} of ${AUCTIONS}`],
    ['Wrong sales saved', String(wrong)],
    ['Auctions not finished', String(unfinished)],
    ['Bids recorded correctly', `${bids} of ${AUCTIONS * 4}`],
  ];
  $('practice-rows').replaceChildren(...rows.map(([a, b]) => el('tr', '', el('th', '', a), el('td', '', b))));
  $('practice-note').textContent = right >= 8 && wrong === 0
    ? 'This meets the demo target: at least 8 of 10 right, and no wrong sales saved.'
    : 'This is below the demo target: at least 8 of 10 right, and no wrong sales saved.';
  $('practice-text').value = [
    ...rows.map((r) => r.join(': ')), '',
    ...results.map((r) => [
      `${r.script.lot}. ${r.right ? 'RIGHT' : 'NOT RIGHT'}${r.savedWrong ? ', WRONG SALE SAVED' : ''}${r.saved ? '' : ', NOT FINISHED'}`,
      `   Script: ${r.script.lines.join(' ')}`,
      `   Heard: ${r.heard.join(' | ')}`,
      `   First read-back: ${r.first ? `${r.first.buyer} ${r.first.price}${r.first.issue ? ' (asked to check)' : ''}; bids ${r.first.bids.join(', ')}` : 'none'}`,
      `   Saved: ${r.saved ? `${r.saved.farmer}, ${r.saved.product}, ${r.saved.qty} ${r.saved.unit}, ${r.saved.buyer} ${r.saved.price}` : 'nothing'}`,
    ].join('\n')),
  ].join('\n');
  $('practice-result').hidden = false;
}

function startTrial(flow) {
  if (!flow && !canListen) return problem(PROBLEMS.browser);
  if (readNames(state.settings.buyers).length < 3) return problem('Add at least 3 buyers in Setup first.');
  problem();
  live.stop();
  rehearsal.stop();
  trial.flow = flow;
  trial.scripts = makeScripts(state.settings);
  trial.results = [];
  $('practice-intro').hidden = true;
  $('practice-result').hidden = true;
  $('practice-run').hidden = false;
  $('practice-type').hidden = !flow;
  nextAuction();
  if (!flow) return rehearsal.start();
  $('practice-status').textContent = 'Ready for Wispr Flow';
  return $('practice-box').focus();
}

$('practice-start').addEventListener('click', () => startTrial(false));
$('practice-flow').addEventListener('click', () => startTrial(true));
$('practice-type').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('practice-box').value.trim();
  $('practice-box').value = '';
  if (text && trial.now) rehearsal.submit(text);
});

$('practice-skip').addEventListener('click', () => {
  if (!trial.now) return;
  // Restart listening, so nothing from this auction carries into the next one.
  rehearsal.stop();
  finishAuction(null);
  if (!trial.now) return;
  if (trial.flow) $('practice-box').focus();
  else rehearsal.start();
});

$('practice-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('practice-text').value);
    $('practice-copy').textContent = 'Copied';
    setTimeout(() => { $('practice-copy').textContent = 'Copy results'; }, 2000);
  } catch {
    $('practice-text').select();
  }
});

// ---- Setup ----

function showAlike() {
  const pairs = ['buyers', 'farmers'].flatMap((key) => soundAlikes(readNames($('settings').elements[key].value)));
  $('alike').hidden = !pairs.length;
  $('alike').textContent = `These names sound alike and may be mixed up: ${pairs.map((p) => p.join(' and ')).join('; ')}. Try adding a last name or a number.`;
}

function drawSettings() {
  for (const [key, value] of Object.entries(state.settings)) $('settings').elements[key].value = value;
  showAlike();
}

$('settings').addEventListener('input', () => {
  $('saved').textContent = '';
  showAlike();
});

$('settings').addEventListener('submit', async (event) => {
  event.preventDefault();
  problem();
  try {
    ({ state } = await request('/api/settings', Object.fromEntries(new FormData($('settings')))));
    drawAll();
    $('saved').textContent = 'Saved';
  } catch (error) {
    problem(error.shown ?? PROBLEMS.server);
  }
});

// ---- Teach my voice: learns how Chrome writes each name ----

const TIMES = 3;
const teaching = { steps: null, at: 0, learned: new Map() };

function showTeachStep() {
  const step = teaching.steps[teaching.at];
  if (!step) return finishTeaching();
  $('teach-status').textContent = `${teaching.at + 1} of ${teaching.steps.length}. Say this line, then wait for the next one:`;
  $('teach-line').textContent = LINES[getLanguage()].teach(localWord(step.name, getLanguage()));
  return undefined;
}

const teacher = new Listener({
  onText(text, final, guesses) {
    if (!teaching.steps) return;
    if (text) $('teach-heard').textContent = `“${text}”`;
    if (!final || !text) return;
    const { key, name } = teaching.steps[teaching.at];
    // Chrome's first two guesses only. Later guesses are too unreliable to learn from.
    for (const spelling of learnSpellings(name, guesses.slice(0, 2), state.settings, key, getLanguage())) {
      teaching.learned.set(spelling, [...(teaching.learned.get(spelling) ?? []), `${key}/${name}`]);
    }
    teaching.at++;
    showTeachStep();
  },
  onProblem(kind) {
    stopTeaching();
    problem(PROBLEMS[kind]);
  },
});

function stopTeaching() {
  teaching.steps = null;
  teacher.stop();
  $('teach').textContent = 'Teach my voice';
  $('teach-line').hidden = true;
  $('teach-heard').hidden = true;
}

async function finishTeaching() {
  const { learned } = teaching;
  stopTeaching();
  const settings = { ...state.settings };
  const added = [];
  for (const key of ['buyers', 'farmers']) {
    settings[key] = readNames(settings[key]).map((n) => {
      // A spelling heard for two different names helps neither of them.
      const fresh = [...learned].filter(([, who]) => who.every((w) => w === `${key}/${n.name}`)).map(([s]) => s)
        .filter((s) => !n.also.some((a) => a.toLowerCase() === s));
      if (fresh.length) added.push(`${n.name}: ${fresh.join(', ')}`);
      return [n.name, ...[...fresh, ...n.also].slice(0, 10)].join(', ');
    }).join('\n');
  }
  try {
    ({ state } = await request('/api/settings', settings));
    drawAll();
    $('teach-status').textContent = added.length
      ? `Learned and saved. ${added.join('. ')}. Check the lists above, and remove anything that could be a different person.`
      : 'Done. There were no new spellings to learn.';
  } catch (error) {
    problem(error.shown ?? PROBLEMS.server);
  }
}

$('teach').addEventListener('click', () => {
  if (teaching.steps) {
    stopTeaching();
    $('teach-status').textContent = 'Stopped. Nothing was learned.';
    return;
  }
  if (!canListen) return problem(PROBLEMS.browser);
  if (state.lot) return problem('Finish the open lot before teaching names.');
  problem();
  live.stop();
  teaching.learned = new Map();
  teaching.at = 0;
  teaching.steps = ['buyers', 'farmers'].flatMap((key) =>
    readNames(state.settings[key]).flatMap(({ name }) => Array.from({ length: TIMES }, () => ({ key, name }))));
  $('teach').textContent = 'Stop teaching';
  $('teach-line').hidden = false;
  $('teach-heard').hidden = false;
  $('teach-heard').textContent = '';
  teacher.start();
  showTeachStep();
});

// ---- Language ----

function chooseLanguage(lang) {
  const next = Object.hasOwn(LANGUAGES, lang) ? lang : 'en';
  // Anything being heard belongs to the old language.
  live.stop();
  if (trial.now) closeTrial();
  if (teaching.steps) stopTeaching();
  setLanguage(next);
  $('language').value = next;
  const say = LINES[next];
  const local = (name) => localWord(name, next);
  const lines = {
    'say-open': say.open(local('Lakshmi'), local('Tomatoes'), 40, 300), 'say-bid': say.bid(320, local('Kumar')),
    'say-close': say.close(local('Kumar'), 320), 'say-fix': say.fix(380), 'say-yes': say.yes,
  };
  for (const [id, line] of Object.entries(lines)) {
    $(id).textContent = `“${line}”`;
    $(id).lang = next;
  }
  for (const id of ['say', 'heard', 'practice-say', 'practice-heard', 'script', 'teach-line']) $(id).lang = next;
  try { localStorage.setItem('bidvoice-language', next); } catch { /* storage is blocked */ }
}

for (const [value, { label }] of Object.entries(LANGUAGES)) {
  $('language').append(Object.assign(document.createElement('option'), { value, textContent: label, lang: value }));
}
$('language').addEventListener('change', () => chooseLanguage($('language').value));
let savedLanguage = 'en';
try { savedLanguage = localStorage.getItem('bidvoice-language') ?? 'en'; } catch { /* storage is blocked */ }
chooseLanguage(savedLanguage);

// ---- Sections ----

function drawAll() {
  drawAuction();
  drawSales();
  drawSettings();
  drawPlan();
}

async function refresh() {
  ({ state } = await request('/api/state'));
  // After a reload, keep showing the question that still needs an answer.
  if (state.lot?.phase === 'check' && state.lot.question) $('say').textContent = state.lot.question;
  drawAll();
}

function show(next) {
  if (next !== view) {
    if (live.on) live.stop();
    if (trial.now) closeTrial();
    if (teaching.steps) stopTeaching();
    problem();
  }
  view = next;
  for (const id of VIEWS) $(id).hidden = id !== view;
  document.querySelectorAll('[data-view]').forEach((b) => {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('saved').textContent = '';
}

/** The address remembers the page, so Back, Reload and links work. */
function go(next) {
  if (location.hash !== `#${next}`) history.pushState(null, '', `#${next}`);
  const moved = next !== view;
  show(next);
  if (moved) window.scrollTo({ top: 0, behavior: 'instant' });
}
const pageInAddress = () => (VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'story');

document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (event) => {
  event.preventDefault();
  if (a.hasAttribute('data-scroll')) document.querySelector(a.getAttribute('href')).scrollIntoView();
  else go(a.getAttribute('href').slice(1));
}));
window.addEventListener('popstate', () => show(pageInAddress()));

$('language-tiles').append(...Object.entries(LANGUAGES).map(([lang, { label }]) => {
  const tile = el('button', '', el('strong', '', label), el('span', '', `“${LINES[lang].bid(320, localWord('Kumar', lang))}”`));
  tile.type = 'button';
  tile.lang = lang;
  tile.addEventListener('click', () => {
    chooseLanguage(lang);
    go('auction');
  });
  return tile;
}));

show(pageInAddress());
$('mic').disabled = !canListen;
if (!canListen) problem(PROBLEMS.browser);
refresh().catch(() => problem(PROBLEMS.server));
