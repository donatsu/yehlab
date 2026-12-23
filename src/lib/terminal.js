// yehlab-cli: the small terminal in the hero. Every command does something real on the page.
import { grow, shade, atkinson } from './leaf.js';

const PLACES = {
  questions: '#questions',
  leaf: '.work .open',
  grey: '.work > article:nth-of-type(1)',
  headline: '.work > article:nth-of-type(2)',
  contact: '#contact',
};

export function terminal(box, { themes, theme, setTheme, blink }) {
  const out = box.querySelector('.out');
  const screen = box.querySelector('.screen');
  const form = box.querySelector('form');
  const input = form.querySelector('input');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const past = [];
  let at = 0;
  let hurry = calm.matches; // skips the opening animation
  const wait = (ms) => (hurry ? null : new Promise((done) => setTimeout(done, ms)));

  // Output. Text is only ever set as text, so nothing typed can become markup.
  const el = (tag, className, ...inside) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside);
    return node;
  };
  const say = (...inside) => {
    const line = el('div', '', ...inside);
    out.append(line);
    while (out.children.length > 120) out.firstChild.remove();
    screen.scrollTop = screen.scrollHeight;
    return line;
  };
  // A command you can also tap.
  const tap = (command, label = command) => {
    const button = el('button', 'tap', label);
    button.type = 'button';
    button.addEventListener('click', () => run(command));
    return button;
  };
  const row = (left, right) => { const line = say(left, el('span', '', right)); line.className = 'row'; };
  const list = (...items) => items.flatMap((item, i) => (i ? [' ', item] : [item]));

  async function hello() {
    const facts = [
      ['paper', getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()],
      ['ink', 'one'],
      ['screen', `${window.innerWidth}×${window.innerHeight}`],
      ['clock', new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })],
    ];
    const info = el('div', '', el('div', '', 'Yeh Labs'));
    const mark = document.querySelector('.mark svg').cloneNode(true);
    say(mark, info).className = 'card';
    for (const [key, value] of facts) {
      await wait(90);
      const fact = el('span', '', value);
      if (key === 'paper') fact.dataset.paper = '';
      info.append(el('div', 'fact', el('span', 'dim', key), fact));
      screen.scrollTop = screen.scrollHeight;
    }
    await wait(160);
    say('Type or tap ', tap('help'));
  }

  const commands = {
    help: ['what you can type', () => { for (const [name, [about]] of Object.entries(commands)) if (about) row(tap(name), about); }],
    about: ['who we are', () => say('We research the problem, run the experiment and make the first version early. Then we keep the parts that work.')],
    ls: ['places to go', () => { say(...list(...Object.keys(PLACES).map((p) => tap(`open ${p}`, p)))); }],
    open: ['go to a place', (place) => {
      if (!place) { say('Open what?'); return commands.ls[1](); }
      if (!Object.hasOwn(PLACES, place)) return say(`No place called ${place}. Try `, tap('ls'));
      say(`Opening ${place}`);
      input.blur();
      document.querySelector(PLACES[place]).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    }],
    grow: ['a new small leaf', async (given) => {
      if (given && !/^\d{1,9}$/.test(given)) return say('A seed is a number, like ', tap('grow 7'));
      const seed = given ? Number(given) : Math.floor(Math.random() * 1e6);
      const note = say('Growing');
      await new Promise((done) => setTimeout(done, 30)); // paint first, then the heavy work
      const w = 132, h = 153;
      const bits = atkinson(shade(grow(seed, 700), w, h), w, h);
      const canvas = el('canvas');
      [canvas.width, canvas.height] = [w, h];
      const ctx = canvas.getContext('2d');
      bits.forEach((on, i) => on && ctx.fillRect(i % w, (i / w) | 0, 1, 1));
      // Used as a stencil, so the leaf follows the page's ink when the theme changes.
      const leaf = el('div', 'leaf');
      leaf.setAttribute('role', 'img');
      leaf.setAttribute('aria-label', 'A small leaf, printed in dots');
      leaf.style.setProperty('--dots', `url(${canvas.toDataURL()})`);
      note.replaceChildren(leaf);
      say('Seed ', tap(`grow ${seed}`, String(seed)));
    }],
    theme: [themes.join(', '), (name) => {
      if (name && !themes.includes(name)) return say(`No ${name} paper. We have `, ...list(...themes.map((t) => tap(`theme ${t}`, t))));
      setTheme(name || themes[(themes.indexOf(theme()) + 1) % themes.length]);
      say(`Printed on ${theme()}`);
    }],
    blink: ['ask her nicely', () => { blink(); say('She blinked.'); }],
    contact: ['write to us', () => {
      const link = el('a', '', 'hello@yehlab.com');
      link.href = 'mailto:hello@yehlab.com';
      say(link);
    }],
    clear: ['empty the screen', () => out.replaceChildren()],
    // Not in help.
    hello: ['', hello],
    whoami: ['', () => say('Someone who types into small boxes. Good.')],
    sudo: ['', () => say('You already have permission.')],
    exit: ['', () => say('There is only the page. Try ', tap('open contact'))],
  };

  let busy = false;
  async function run(text) {
    if (busy) return;
    busy = true;
    const line = text.trim().replace(/\s+/g, ' ');
    say(el('span', 'dim', '~ % '), line);
    try {
      if (line) {
        if (past.at(-1) !== line) past.push(line);
        const [name, ...rest] = line.toLowerCase().split(' ');
        if (Object.hasOwn(commands, name)) await commands[name][1](rest.join(' '));
        else say(`No command called ${name}. Try `, tap('help'));
      }
    } finally {
      at = past.length;
      busy = false;
      screen.scrollTop = screen.scrollHeight;
    }
  }

  // The block cursor follows the real one.
  const cursor = () => {
    const spot = input.selectionStart ?? input.value.length;
    form.style.setProperty('--at', spot);
    form.classList.toggle('inside', spot < input.value.length);
  };
  const put = (value) => { input.value = value; input.setSelectionRange(value.length, value.length); cursor(); };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    const text = input.value;
    put('');
    run(text);
  });
  for (const type of ['input', 'keyup', 'click', 'focus', 'select']) input.addEventListener(type, cursor);
  document.addEventListener('selectionchange', () => document.activeElement === input && cursor());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      at = Math.max(0, Math.min(past.length, at + (event.key === 'ArrowUp' ? -1 : 1)));
      put(past[at] ?? '');
    } else if (event.key === 'Tab' && !event.shiftKey && input.value) {
      // Completes a half-typed word; otherwise Tab moves on as usual.
      const words = input.value.toLowerCase().split(' ');
      const pool = words.length === 1 ? Object.keys(commands) : { open: Object.keys(PLACES), theme: themes }[words[0]] ?? [];
      const hits = pool.filter((word) => word.startsWith(words.at(-1)) && word !== words.at(-1));
      if (words.length < 3 && hits.length === 1) { event.preventDefault(); put([...words.slice(0, -1), hits[0]].join(' ')); }
    }
  });
  input.addEventListener('focus', () => { hurry = true; });
  // A click anywhere on the screen starts typing, unless it was selecting text or tapping a word.
  screen.addEventListener('click', (event) => {
    if (!event.target.closest('button, a') && getSelection().isCollapsed) input.focus({ preventScroll: true });
  });

  // Opens once, after the page itself has come into focus.
  (async () => {
    busy = true;
    await wait(1000);
    const typed = say(el('span', 'dim', '~ % '), '');
    for (const letter of 'hello') { await wait(75); typed.append(letter); }
    await wait(220);
    await hello();
    form.classList.add('ready');
    hurry = true;
    busy = false;
    out.setAttribute('aria-live', 'polite'); // read out answers, not the opening
  })();
}
