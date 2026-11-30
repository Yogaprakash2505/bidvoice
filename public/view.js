import { highest, money, plural } from './auction.js';
import { knownProduct, PRODUCTS } from './plan.js';

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
}

/** The picture for a product. Anything without its own picture gets a plain box. */
export function pictureFor(product) {
  const { name } = knownProduct((product ?? '').trim());
  return `/img/${Object.hasOwn(PRODUCTS, name) ? name.toLowerCase() : 'goods'}.svg`;
}

function picture(product) {
  const img = el('img', 'produce');
  img.src = pictureFor(product);
  img.alt = '';
  return img;
}

const time = (at) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
export const quantity = (x) => `${x.qty} ${plural(x.unit, x.qty)}`;

/** The auction board. heardLot is what the app thinks it is hearing right now, before it is final. */
export function drawBoard(board, state, heardLot = null) {
  const { lot } = state;
  const last = state.sales.at(-1);
  if (!lot) {
    const parts = [picture(last?.product), el('p', 'lot-line', last ? `Lot ${last.lot} ${last.sold ? 'sold' : 'closed without a sale'}` : 'Ready for the first lot')];
    if (!last) parts.push(el('p', 'facts', state.plan?.length ? 'Start the next auction above, or introduce an item by voice.' : 'Introduce an item by voice, or enter its details in Add auction.'));
    if (last?.sold) {
      parts.push(el('p', 'price', money(last.price)), el('p', 'buyer', last.buyer),
        el('p', 'facts', `${last.farmer}, ${quantity(last)} of ${last.product.toLowerCase()}, total ${money(last.total)}`));
    }
    board.dataset.phase = last?.sold ? 'sold' : 'idle';
    board.replaceChildren(...parts);
    return;
  }

  const shown = heardLot ?? lot;
  const high = highest(shown);
  const real = highest(lot);
  const tentative = heardLot && high && (!real || high.price !== real.price || high.buyer !== real.buyer);
  const facts = [shown.farmer ?? 'Farmer?', shown.product ?? 'Product?', shown.qty ? quantity(shown) : 'Quantity?'];
  const unit = shown.unit ? `per ${shown.unit}` : '';
  const price = el('p', `price${tentative ? ' tentative' : ''}`, high ? money(high.price) : shown.start ? money(shown.start) : '—');
  if (unit) price.append(el('span', 'unit', ` ${unit}`));

  const ladder = el('ol', 'ladder');
  const bids = lot.bids.slice(-6);
  for (const b of [...bids].reverse()) {
    const name = el('span', '', b.buyer);
    [name.dataset.initial] = b.buyer;
    ladder.append(el('li', b.withdrawn ? 'withdrawn' : '', name, el('span', '', money(b.price))));
  }
  board.dataset.phase = lot.phase;
  board.replaceChildren(...[
    picture(shown.product),
    el('p', 'lot-line', `Lot ${shown.number}`),
    el('p', 'facts', facts.join(' · ')),
    price,
    el('p', 'buyer', high ? high.buyer : shown.start ? 'Starting price' : 'Waiting for bids'),
    lot.warning && el('p', 'warning', `Not counted yet. ${lot.warning}`),
    lot.phase === 'check' && el('p', 'checking', 'Checking the sale. Not saved yet'),
    lot.phase === 'nosale' && el('p', 'checking', 'Close without a sale?'),
    ladder,
  ].filter(Boolean));
}

/** One prepared auction. canStart is false while another lot is open. */
export function drawPlanned(item, canStart, { start, edit, remove }) {
  const button = (className, label, action) => {
    const b = el('button', className, label);
    b.type = 'button';
    b.setAttribute('aria-label', `${label}: ${item.product}, ${item.farmer}`);
    b.addEventListener('click', () => action(item));
    return b;
  };
  const go = button('', 'Start', start);
  go.disabled = !canStart;
  const li = el('li', '', picture(item.product),
    el('div', 'plan-about',
      el('strong', '', item.product),
      el('span', '', `${item.farmer}, ${quantity(item)}`),
      el('span', 'plan-price', `${money(item.start)} per ${item.unit}`)),
    el('div', 'plan-buttons', go, button('plain', 'Edit', edit), button('plain danger', 'Delete', remove)));
  li.dataset.id = item.id;
  return li;
}

/** Shows how far the current sale has got. */
export function drawSteps(list, state) {
  const { lot } = state;
  const order = ['open', 'bids', 'check', 'saved'];
  let now = 'open';
  if (!lot) now = state.sales.at(-1)?.sold ? 'saved' : 'open';
  else if (lot.phase === 'check') now = 'check';
  else if (lot.start || lot.bids.length) now = 'bids';
  for (const li of list.children) {
    const at = order.indexOf(li.dataset.step);
    const current = order.indexOf(now);
    li.className = at < current || (now === 'saved' && at === current) ? 'done' : at === current ? 'now' : '';
    if (at === current) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  }
}

const row = (label, value, className = '') => el('tr', className, el('th', '', label), el('td', '', value));
const table = (...rows) => el('table', '', el('tbody', '', ...rows));

export function drawSale(s, open, print) {
  const box = el('details', 'sale');
  box.open = open;
  box.dataset.lot = s.lot;
  box.append(el('summary', '',
    el('span', '', `Lot ${s.lot}: ${[s.farmer, s.product?.toLowerCase()].filter(Boolean).join(', ') || 'no details'}`),
    el('strong', '', s.sold ? money(s.total) : 'No sale')));

  const log = el('ol', 'log');
  for (const l of s.log) log.append(el('li', `log-${l.kind.replace(' ', '-')}`, el('time', '', time(l.at)), el('b', '', l.kind), el('span', '', l.text)));
  const record = el('section', 'slip', el('h3', '', 'Auction record'),
    s.differs && el('p', 'differs', s.highest
      ? `The saved sale is different from the highest bid heard: ${s.highest.buyer}, ${money(s.highest.price)}.`
      : 'No bids were heard. The buyer and price were entered afterwards.'),
    log);

  const slips = el('div', 'slips');
  if (s.sold) {
    const common = () => [row('Lot', String(s.lot)), row('Product', s.product), row('Quantity', quantity(s)), row('Price', `${money(s.price)} per ${s.unit}`)];
    slips.append(
      el('section', 'slip', el('h3', '', "Farmer's statement"), table(
        row('Farmer', s.farmer), ...common(), row('Sale total', money(s.total)),
        row(`Commission (${s.commission}%)`, `−${money(s.commissionAmount)}`),
        row(`Handling (${money(s.handling)} per ${s.unit})`, `−${money(s.handlingAmount)}`),
        row('Farmer receives', money(s.farmerGets), 'sum'))),
      el('section', 'slip', el('h3', '', "Buyer's bill"), table(
        row('Buyer', s.buyer), ...common(), row('Buyer pays', money(s.buyerPays), 'sum'))),
    );
  }
  slips.append(record);
  const button = el('button', 'plain', 'Print these records');
  button.type = 'button';
  button.addEventListener('click', () => print(box));
  box.append(slips, el('p', 'small', `Demo record using example charges. Saved ${new Date(s.at).toLocaleString('en-IN')}. It shows what BidVoice heard, and does not prove the sale was fair.`), button);
  return box;
}
