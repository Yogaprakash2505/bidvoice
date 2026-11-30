// The microphone, the spoken replies, and the order they happen in.
import { chooseGuess, saleMayContinue } from './auction.js';
import { LANGUAGES } from './languages.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);
let lang = 'en';
export const setLanguage = (next) => { lang = next; };
export const getLanguage = () => lang;
const SALE_WAIT = 1800; // after "sold", time to finish "... to Kumar for 380"

/** Continuous speech recognition. It restarts itself, because Chrome stops it from time to time. */
export class Listener {
  constructor({ onText, onProblem }) {
    this.onText = onText;
    this.onProblem = onProblem;
    this.run = 0;
    this.failures = 0;
  }

  start() {
    this.stop();
    const mine = this.run;
    const rec = new Recognition();
    this.rec = rec;
    let fatal = null;
    rec.lang = LANGUAGES[lang].code;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.onresult = (event) => {
      if (mine !== this.run) return; // heard before a reply started
      this.failures = 0;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const { transcript } = event.results[i][0];
        if (event.results[i].isFinal) {
          this.onText(transcript.trim(), true, Array.from(event.results[i], (g) => g.transcript.trim()));
          if (mine !== this.run) return;
        } else interim += `${transcript} `;
      }
      this.onText(interim.trim(), false);
    };
    rec.onerror = ({ error }) => {
      if (mine !== this.run) return;
      if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(error)) fatal = 'mic';
      else if (error === 'network' && ++this.failures >= 3) fatal = 'network';
    };
    rec.onend = () => {
      if (mine !== this.run) return;
      if (fatal) this.onProblem(fatal);
      else setTimeout(() => { if (mine === this.run) this.start(); }, 150 + this.failures * 700);
    };
    try {
      rec.start();
    } catch {
      this.onProblem('mic');
    }
  }

  stop() {
    this.run++;
    this.rec?.abort();
    this.rec = null;
  }
}

function voices() {
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1000);
  });
}

async function speak(text, stillWanted, onSilent) {
  // With no voice for this language, leave time to read the reply before listening again.
  // Stop waiting as soon as the reply is no longer wanted, or the next bids would be held up.
  const reading = async () => {
    const until = Date.now() + 1500 + text.length * 45;
    while (Date.now() < until && stillWanted()) await new Promise((resolve) => setTimeout(resolve, 100));
  };
  if (!window.speechSynthesis) return reading();
  speechSynthesis.cancel();
  const matching = (await voices()).filter((v) => v.lang.toLowerCase().startsWith(lang));
  const voice = matching.find((v) => v.lang.replace('_', '-') === LANGUAGES[lang].code) ?? matching[0];
  if (!stillWanted()) return undefined;
  if (!voice) {
    onSilent();
    return reading();
  }
  return new Promise((resolve) => {
    const say = new SpeechSynthesisUtterance(text);
    say.voice = voice;
    say.lang = voice.lang;
    say.rate = 1.1;
    // Some browsers never report the end, so stop the voice before listening again.
    const timer = setTimeout(() => {
      if (stillWanted()) speechSynthesis.cancel();
      resolve();
    }, 4000 + text.length * 130);
    say.onend = say.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    speechSynthesis.speak(say);
  });
}

/**
 * Runs the conversation. Options:
 *   send(text)       -> { state, say, saved }
 *   getState()       -> the current auction state
 *   onResult(result, text), onHearing(text), onStatus(status), onProblem(kind)
 */
export class Conversation {
  constructor(options) {
    Object.assign(this, options);
    this.on = false;
    this.speaking = false;
    this.turn = 0; // changes whenever BidVoice replies, so anything heard earlier is dropped
    this.queue = Promise.resolve();
    this.pending = '';
    this.first = ''; // Chrome's first guess for the same words
    this.listener = new Listener({
      onText: (text, final, guesses) => this.heard(text, final, guesses),
      onProblem: (kind) => {
        this.stop();
        this.onProblem(kind);
      },
    });
  }

  start() {
    if (!canListen) return;
    this.on = true;
    this.speaking = false;
    this.turn++;
    window.speechSynthesis?.cancel(); // never listen to our own voice
    this.listen();
  }

  stop() {
    this.on = false;
    this.speaking = false;
    this.turn++;
    clearTimeout(this.timer);
    this.pending = '';
    this.first = '';
    this.listener.stop();
    window.speechSynthesis?.cancel();
    this.onHearing('');
    this.onStatus('off');
  }

  listen() {
    this.listener.start();
    this.onStatus('listening');
  }

  heard(text, final, guesses = [text]) {
    if (!final) {
      if (text && this.pending) this.waitForSale(); // still talking
      this.onHearing(`${this.pending} ${text}`.trim());
      return;
    }
    if (!text) return;
    const state = this.getState();
    this.pending = `${this.pending} ${chooseGuess(guesses, state, lang)}`.trim();
    this.first = `${this.first} ${guesses[0]}`.trim();
    if (state.lot?.phase === 'open' && saleMayContinue(this.pending, state.settings, lang)) this.waitForSale();
    else this.flush();
  }

  waitForSale() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), SALE_WAIT);
  }

  flush() {
    clearTimeout(this.timer);
    const text = this.pending;
    const { first } = this;
    this.pending = '';
    this.first = '';
    if (text) this.submit(text, first);
  }

  /** Handles one piece of speech or typed text. Pieces are handled one at a time, in order. */
  submit(text, first = '') {
    if (this.speaking) return this.queue; // an answer given during the read-back never counts
    const { turn } = this;
    this.queue = this.queue.then(() => this.handle(text, turn, first)).catch((error) => {
      console.error(error);
      this.stop();
      this.onProblem('server');
    });
    return this.queue;
  }

  async handle(text, turn, first) {
    // Said before the latest reply, so it can't be an answer to it.
    if (turn !== this.turn) return;
    const result = await this.send(text, first);
    // Nothing to say, or the user pressed Stop while this was being handled.
    if (!result.say || turn !== this.turn) {
      this.onResult(result, text);
      return;
    }
    // Stop listening before anything else, so nothing already heard can answer the new question.
    const mine = ++this.turn;
    clearTimeout(this.timer);
    this.pending = '';
    this.first = '';
    this.listener.stop();
    this.onHearing('');
    this.onResult(result, text);
    if (mine !== this.turn) return; // showing the result ended the conversation
    this.speaking = true;
    this.onStatus('speaking');
    await speak(result.say, () => mine === this.turn, () => this.onStatus('reading'));
    // Dictated text can arrive late, so text typed or dictated needs a longer gap than the microphone.
    if (mine !== this.turn) return;
    await new Promise((resolve) => setTimeout(resolve, this.on ? 200 : 700));
    if (mine !== this.turn) return;
    this.speaking = false;
    if (this.on) this.listen();
    else this.onStatus('off');
  }
}
