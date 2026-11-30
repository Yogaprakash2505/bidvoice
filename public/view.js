import { highest, money, plural } from './auction.js';

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
}

const time = (at) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
export const quantity = (x) => `${x.qty} ${plural(x.unit, x.qty)}`;

/** The auction board. heardLot is what the app thinks it is hearing right now, before it is final. */
export function drawBoard(board, state, heardLot = null) {
  const { lot } = state;
  const last = state.sales.at(-1);
  if (!lot) {
    const parts = [el('p', 'lot-line', last ? `Lot ${last.lot} ${last.sold ? 'sold' : 'closed without a sale'}` : 'Ready for the first lot')];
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
    ladder.append(el('li', b.withdrawn ? 'withdrawn' : '', el('span', '', b.buyer), el('span', '', money(b.price))));
  }
  board.dataset.phase = lot.phase;
  board.replaceChildren(...[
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
