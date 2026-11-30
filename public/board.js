import { drawBoard } from './view.js';

const events = new EventSource('/api/events');
const offline = document.getElementById('offline');
events.onmessage = (event) => {
  offline.hidden = true;
  drawBoard(document.getElementById('board'), JSON.parse(event.data));
};
events.onerror = () => { offline.hidden = false; };
