/* Fittonia planner — all data stays in this device's localStorage. */
'use strict';

/* ================= Utilities ================= */
const $ = (s, r = document) => r.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const today = () => dkey(new Date());
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mondayOf = k => { const d = parseKey(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return dkey(d); };
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const fmt = (k, opts) => parseKey(k).toLocaleDateString('en-US', opts);
const longDate = k => fmt(k, { weekday: 'long', month: 'long', day: 'numeric' });
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const minutes = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  todo: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  cart: '<path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20.5" r="1"/><circle cx="18" cy="20.5" r="1"/>',
  meals: '<path d="M7 2v20M4 2v6a3 3 0 0 0 6 0V2M17 22V2c-2.5 1-4 3.5-4 7v4h4"/>',
  habits: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
  health: '<path d="M20.8 5.6a5 5 0 0 0-7.6-.6L12 6.2l-1.2-1.2a5 5 0 0 0-7.6 6.5L12 21l8.8-9.5a5 5 0 0 0 0-5.9z"/>',
  books: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  journal: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  drop: '<path d="M12 2.7C8 7.5 6 10.6 6 14a6 6 0 0 0 12 0c0-3.4-2-6.5-6-11.3z"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  pill: '<path d="M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

/* ================= State ================= */
const KEY = 'fittonia-planner-v1';
const DEFAULT = () => ({
  settings: { name: 'Emma', waterGoal: 8, pillTime: '20:00', sleepMin: 7, sleepMax: 9, readGoal: 12, theme: 'dusk' },
  todos: {},          // { 'YYYY-MM-DD': [{id,text,done,star}] }
  events: [],         // [{id,date,time,end,title,cat,note,repeat}]
  shopping: [],       // [{id,text,cat,done}]
  shopHistory: [],    // recently bought names
  meals: {},          // { date: { breakfast:{name,ing:[]}, lunch, dinner } }
  recipes: {},        // { name: [ingredients] }
  habits: [
    { id: uid(), name: 'Move my body', emoji: '🧘‍♀️', days: {} },
    { id: uid(), name: 'Read 20 pages', emoji: '📖', days: {} },
    { id: uid(), name: 'Skincare', emoji: '🌸', days: {} },
  ],
  water: {},          // { date: count }
  sleep: {},          // { date (morning of waking): {bed, wake} }
  pill: {},           // { date: 'HH:MM' taken time }
  books: [],          // [{id,title,author,status,pages,current,rating,finished,color}]
  journal: {},        // { date: {mood, text, grateful} }
  pillSnooze: null,   // { date, until }
});

let S;
try { S = Object.assign(DEFAULT(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); }
catch { S = DEFAULT(); }
S.settings = Object.assign(DEFAULT().settings, S.settings);
if (!S.settings.name) S.settings.name = 'Emma';

function persist() { localStorage.setItem(KEY, JSON.stringify(S)); }
function save() { persist(); render(); }

/* ================= UI state ================= */
const UI = {
  view: 'today',
  animate: true,
  prevWater: 0,
  todoDate: today(),
  calMonth: today().slice(0, 7) + '-01',
  calSel: today(),
  mealWeek: mondayOf(today()),
  journalDate: today(),
  bookTab: 'reading',
  sleepDate: today(),
};

const NAV = [
  ['today', 'Today'], ['todo', 'To-Do'], ['calendar', 'Calendar'], ['cart', 'Shopping'],
  ['meals', 'Meal Plan'], ['habits', 'Habits'], ['health', 'Wellness'], ['books', 'Books'], ['journal', 'Journal'],
];

const CATS = {
  personal: { label: 'Personal', color: '#D58198' },
  work: { label: 'Work', color: '#808249' },
  health: { label: 'Health', color: '#A89C70' },
  social: { label: 'Social', color: '#AE5369' },
  other: { label: 'Other', color: '#82754c' },
};
const MOODS = ['😞', '😕', '😐', '🙂', '😊'];
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']];
const BOOK_COLORS = ['#AE5369', '#515335', '#834244', '#808249', '#503429', '#A15D66', '#82754c'];
const PROMPTS = [
  'What made you smile today?', 'What are you looking forward to this week?', 'What drained your energy — and what gave it back?',
  'Something you did well today:', 'If today had a title, what would it be?', 'What do you want to remember about today?',
  'Who are you grateful for right now?', 'What would make tomorrow lovely?', 'What did you learn about yourself lately?',
  'A small moment of beauty you noticed:', 'What can you let go of tonight?', 'How did you take care of yourself today?',
];

/* ================= Shopping categories ================= */
const SHOP_EMOJI = { 'Produce': '🥑', 'Bakery': '🥐', 'Dairy & Eggs': '🥛', 'Meat & Fish': '🐟', 'Pantry': '🫙', 'Frozen': '🧊', 'Drinks': '🧃', 'Household & Care': '🧴', 'Other': '🛍️' };
const SHOP_CATS = ['Produce', 'Bakery', 'Dairy & Eggs', 'Meat & Fish', 'Pantry', 'Frozen', 'Drinks', 'Household & Care', 'Other'];
const SHOP_WORDS = {
  'Produce': 'apple banana berr lemon lime orange avocado tomato potato onion garlic carrot salad lettuce spinach cucumber pepper zucchini broccoli mushroom herb basil parsley ginger fruit veg grape pear kiwi mango leek celery kale apfel banane zitrone tomate kartoffel zwiebel knoblauch karotte möhre gurke paprika pilz obst gemüse',
  'Bakery': 'bread bagel croissant roll bun toast tortilla wrap brot brötchen',
  'Dairy & Eggs': 'milk cheese butter yogurt yoghurt cream egg feta mozzarella parmesan quark skyr milch käse sahne ei',
  'Meat & Fish': 'chicken beef pork salmon tuna fish shrimp turkey bacon ham sausage mince hähnchen fleisch lachs wurst schinken',
  'Pantry': 'pasta rice flour sugar oil vinegar salt spice sauce oat cereal granola honey jam nut seed bean lentil chickpea can stock tea coffee chocolate snack nudeln reis mehl zucker öl haferflocken',
  'Frozen': 'frozen ice cream pizza peas tk eis',
  'Drinks': 'water juice wine beer soda sparkling lemonade kombucha wasser saft wein bier',
  'Household & Care': 'soap shampoo detergent paper towel tissue toothpaste sponge trash bag cleaner deo lotion pad tampon seife spülmittel',
};
function guessCat(text) {
  const t = text.toLowerCase();
  for (const [cat, words] of Object.entries(SHOP_WORDS)) {
    if (words.split(' ').some(w => t.includes(w))) return cat;
  }
  return 'Other';
}

/* ================= Data helpers ================= */
const todosOn = k => (S.todos[k] ||= []);
function eventsOn(k) {
  const d = parseKey(k);
  return S.events.filter(e => {
    if (e.date === k) return true;
    if (!e.repeat || e.repeat === 'none' || k < e.date) return false;
    const s = parseKey(e.date);
    if (e.repeat === 'weekly') return s.getDay() === d.getDay();
    if (e.repeat === 'monthly') return s.getDate() === d.getDate();
    if (e.repeat === 'yearly') return s.getDate() === d.getDate() && s.getMonth() === d.getMonth();
    return false;
  }).sort((a, b) => (a.time || '00:00').localeCompare(b.time || '00:00'));
}
function streak(h) {
  let k = today(), n = 0;
  if (!h.days[k]) k = addDays(k, -1);
  while (h.days[k]) { n++; k = addDays(k, -1); }
  return n;
}
function sleepHours(e) {
  if (!e || !e.bed || !e.wake) return null;
  let diff = minutes(e.wake) - minutes(e.bed);
  if (diff <= 0) diff += 24 * 60;
  return Math.round(diff / 6) / 10;
}
function greeting() {
  const h = new Date().getHours();
  const name = S.settings.name ? `, ${esc(S.settings.name)}` : '';
  if (h < 5) return `Still up${name}?`;
  if (h < 12) return `Good morning${name}`;
  if (h < 18) return `Good afternoon${name}`;
  return `Good evening${name}`;
}
function pillDue() {
  const k = today();
  if (S.pill[k]) return false;
  return minutes(nowHM()) >= minutes(S.settings.pillTime);
}

/* ================= Render ================= */
const AFFIRM = [
  'Slow mornings, soft heart, big dreams.', 'You are allowed to take up space.', 'Small steps still move you forward.',
  'Bloom at your own pace.', 'Rest is productive too.', 'Today is a good day to be gentle with yourself.',
  'You have done hard things before.', 'Grow through what you go through.', 'Make it simple, make it lovely.',
  'Your future self is cheering you on.', 'Calm mind, clear plan, kind words.', 'Be the energy you want to attract.',
  'Progress, not perfection.', 'Water your own garden first.',
];
const RING_COLORS = { todo: ['#f2b8c8', '#AE5369'], habit: ['#ddd4a6', '#808249'], water: ['#f6d9cf', '#c27a86'] };
const frac = ([a, b]) => b ? Math.min(1, a / b) : 0;
function dayStats(k = today()) {
  const todos = todosOn(k);
  return {
    todo: [todos.filter(t => t.done).length, todos.length],
    habit: [S.habits.filter(h => h.days[k]).length, S.habits.length],
    water: [S.water[k] || 0, S.settings.waterGoal],
  };
}
function dayScore(k = today()) {
  const s = dayStats(k);
  const parts = [s.todo, s.habit, s.water].filter(p => p[1]);
  return parts.length ? Math.round(parts.reduce((a, p) => a + frac(p), 0) / parts.length * 100) : 0;
}
function ringsSVG(size, rings, stroke) {
  const c = size / 2;
  return `<svg viewBox="0 0 ${size} ${size}"><defs>${rings.map(g => `<linearGradient id="${g.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g.grad[0]}"/><stop offset="1" stop-color="${g.grad[1]}"/></linearGradient>`).join('')}</defs>
  ${rings.map(g => {
    const L = 2 * Math.PI * g.r, off = L * (1 - g.pct);
    return `<circle cx="${c}" cy="${c}" r="${g.r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/>
    <circle class="ring-arc" cx="${c}" cy="${c}" r="${g.r}" fill="none" stroke="url(#${g.id})" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--full:${L.toFixed(1)}" ${g.pct ? '' : 'opacity="0"'}/>`;
  }).join('')}</svg>`;
}

let animT;
function render() {
  document.body.classList.toggle('light', S.settings.theme === 'light');
  const name = S.settings.name || 'Emma';
  const undone = todosOn(today()).filter(t => !t.done).length;
  $('#profile').innerHTML = `<div class="avatar">${esc(name.trim()[0] || 'E')}</div><div><div class="pn">${esc(name)}</div><div class="ps">Planner ${new Date().getFullYear()}</div></div>`;
  $('#nav').innerHTML = NAV.map(([id, label]) => `
    <button class="nav-item ${UI.view === id ? 'active' : ''}" data-act="nav" data-v="${id}">
      ${ic(id)}<span class="lb">${label}</span>
      ${id === 'todo' && undone ? `<span class="badge">${undone}</span>` : ''}
      ${id === 'health' && pillDue() ? `<span class="badge">💊</span>` : ''}
      ${id === 'cart' && S.shopping.some(i => !i.done) ? `<span class="badge">${S.shopping.filter(i => !i.done).length}</span>` : ''}
    </button>`).join('');
  const sc = dayScore();
  $('#sideFoot').innerHTML = `
    <div class="side-day">${ringsSVG(44, [{ r: 18, pct: sc / 100, grad: RING_COLORS.todo, id: 'sideRing' }], 5)}
      <div><div class="v">${sc}%</div><div class="l">of today done</div></div></div>
    <button class="nav-item ${UI.view === 'settings' ? 'active' : ''}" data-act="nav" data-v="settings">${ic('settings')}<span class="lb">Settings</span></button>`;
  const main = $('#main');
  const scroll = main.scrollTop;
  main.innerHTML = (VIEWS[UI.view] || VIEWS.today)();
  if (UI.animate) {
    UI.animate = false;
    main.scrollTop = 0;
    main.classList.remove('animate'); void main.offsetWidth; main.classList.add('animate');
    main.querySelectorAll('.card, .page-head').forEach((c, i) => { c.style.animationDelay = `${i * 55}ms`; });
    clearTimeout(animT); animT = setTimeout(() => main.classList.remove('animate'), 2200);
  } else main.scrollTop = scroll;
}

const head = (title, sub = '', actions = '', eyebrow = '') => `
  <div class="page-head"><div>${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
  <div class="head-actions">${actions}</div></div>`;

const todoItem = (t, k) => `
  <div class="item ${t.done ? 'done' : ''} ${t.star ? 'starred' : ''}">
    <button class="check" data-act="todo-toggle" data-k="${k}" data-id="${t.id}">${ic('check')}</button>
    <div class="txt">${esc(t.text)}</div>
    <button class="star-btn ${t.star ? 'on' : ''}" data-act="todo-star" data-k="${k}" data-id="${t.id}">${ic('star')}</button>
    <button class="del" data-act="todo-del" data-k="${k}" data-id="${t.id}">${ic('x')}</button>
  </div>`;

const sortTodos = list => [...list].sort((a, b) => (a.done - b.done) || ((b.star ? 1 : 0) - (a.star ? 1 : 0)));

function eventLines(list, empty = 'Nothing planned') {
  if (!list.length) return `<div class="empty">${empty}</div>`;
  return list.map(e => `
    <button class="event-line" data-act="event-edit" data-id="${e.id}">
      <span class="time">${e.time || 'all day'}</span>
      <span class="bar" style="background:${(CATS[e.cat] || CATS.other).color};box-shadow:0 0 10px ${(CATS[e.cat] || CATS.other).color}"></span>
      <span><div class="ttl">${esc(e.title)}</div>${e.note ? `<div class="small muted">${esc(e.note)}</div>` : ''}</span>
    </button>`).join('');
}

function untilText(mins) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}
function nextEvent() {
  const k = today(), now = minutes(nowHM());
  const t = eventsOn(k).find(e => e.time && minutes(e.time) >= now);
  if (t) return { e: t, when: `in ${untilText(minutes(t.time) - now)} · ${t.time}` };
  for (let i = 1; i <= 7; i++) {
    const d = addDays(k, i), list = eventsOn(d);
    if (list.length) return { e: list[0], when: `${i === 1 ? 'Tomorrow' : fmt(d, { weekday: 'long' })}${list[0].time ? ' · ' + list[0].time : ''}` };
  }
  return null;
}

function sleepDial(hours) {
  const N = 44, cx = 105, cy = 96, max = 12;
  const v = Math.min(hours || 0, max) / max;
  const gMin = S.settings.sleepMin / max, gMax = S.settings.sleepMax / max;
  const P = (f, r) => { const a = (150 + 240 * f) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  let ticks = '';
  for (let i = 0; i <= N; i++) {
    const f = i / N, inGoal = f >= gMin - .001 && f <= gMax + .001, on = hours && f <= v + .001;
    const [x1, y1] = P(f, inGoal ? 60 : 65), [x2, y2] = P(f, 77);
    ticks += `<line class="tick" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${on ? 'url(#dialG)' : 'var(--line)'}" stroke-width="${inGoal ? 3.4 : 2.4}" stroke-linecap="round"/>`;
  }
  const labels = [[.1, 'Poor'], [.36, 'Fair'], [.64, 'Good'], [.9, 'Great']].map(([f, t]) => { const [x, y] = P(f, 92); return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle">${t}</text>`; }).join('');
  const knob = hours ? (() => { const [x, y] = P(v, 71); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="#fff" stroke="var(--accent)" stroke-width="3" style="filter:drop-shadow(0 0 6px rgba(213,129,152,.8))"/>`; })() : '';
  return `<svg viewBox="0 0 210 160"><defs><linearGradient id="dialG" gradientUnits="userSpaceOnUse" x1="25" y1="0" x2="185" y2="0"><stop offset="0" stop-color="#AE5369"/><stop offset=".55" stop-color="#D58198"/><stop offset="1" stop-color="#f0c6b8"/></linearGradient></defs>${ticks}${labels}${knob}</svg>`;
}

const WAVE = 'M0 0 Q12.5 -5 25 0 T50 0 T75 0 T100 0 T125 0 T150 0 T175 0 T200 0 V150 H0 Z';
const GLASS = 'M14 8 H86 L78 116 Q77 123 70 123 H30 Q23 123 22 116 Z';
function waterGlass(water, goal) {
  const lvl = n => (123 - 113 * Math.min(1, n / goal)).toFixed(1);
  const y = lvl(water), py = lvl(UI.prevWater ?? 0);
  UI.prevWater = water;
  return `<svg class="glass-svg" viewBox="0 0 100 130" data-act="water-set" data-n="${water + 1}">
    <defs><clipPath id="glassClip"><path d="${GLASS}"/></clipPath>
    <linearGradient id="waterG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b8c6"/><stop offset="1" stop-color="#AE5369"/></linearGradient></defs>
    <g clip-path="url(#glassClip)">
      <rect width="100" height="130" fill="rgba(255,240,235,.07)"/>
      <g class="water-level" style="--from:${py}px;--to:${y}px;transform:translateY(${y}px)">
        <g class="wave-b"><path d="${WAVE}" fill="#e0aea3"/></g>
        <g class="wave-a"><path d="${WAVE}" fill="url(#waterG)" transform="translate(0 3)"/></g>
      </g>
      <rect x="24" y="16" width="6" height="88" rx="3" fill="rgba(255,255,255,.22)"/>
    </g>
    <path d="${GLASS}" fill="none" stroke="var(--edge-hi)" stroke-width="2"/>
  </svg>`;
}

const VIEWS = {};

/* ---------- TODAY ---------- */
VIEWS.today = () => {
  const k = today();
  const todos = todosOn(k);
  const st = dayStats(k);
  const water = st.water[0], goal = S.settings.waterGoal;
  const sl = sleepHours(S.sleep[k]);
  const taken = S.pill[k], due = pillDue();
  const meals = S.meals[k] || {};
  const book = S.books.find(b => b.status === 'reading');
  const j = S.journal[k] || {};
  const carry = carryOver();
  const days7 = [...Array(7)].map((_, i) => addDays(k, i - 6));
  const nx = nextEvent();
  const name = esc(S.settings.name || 'Emma');
  const doy = Math.floor((parseKey(k) - new Date(parseKey(k).getFullYear(), 0, 0)) / 864e5);
  const pillMins = minutes(S.settings.pillTime) - minutes(nowHM());
  const bookPct = book && book.pages ? Math.round(Math.min(1, (book.current || 0) / book.pages) * 100) : 0;

  return `
  <section class="card hero">
    <div>
      <div class="eyebrow">${fmt(k, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      <h1 class="hero-title">${greetWord()},<br><em>${name}</em></h1>
      <div class="affirm">“${AFFIRM[doy % AFFIRM.length]}”</div>
    </div>
    <div class="rings-wrap">
      <div class="rings">${ringsSVG(150, [
        { r: 66, pct: frac(st.todo), grad: RING_COLORS.todo, id: 'rTodo' },
        { r: 51, pct: frac(st.habit), grad: RING_COLORS.habit, id: 'rHabit' },
        { r: 36, pct: frac(st.water), grad: RING_COLORS.water, id: 'rWater' }], 11)}
        <div class="center"><div><b>${dayScore(k)}%</b><span>today</span></div></div></div>
      <div class="legend">
        <div><i style="background:linear-gradient(135deg,${RING_COLORS.todo.join(',')})"></i><span>To-dos</span><b>${st.todo[0]}/${st.todo[1]}</b></div>
        <div><i style="background:linear-gradient(135deg,${RING_COLORS.habit.join(',')})"></i><span>Habits</span><b>${st.habit[0]}/${st.habit[1]}</b></div>
        <div><i style="background:linear-gradient(135deg,${RING_COLORS.water.join(',')})"></i><span>Water</span><b>${st.water[0]}/${st.water[1]}</b></div>
      </div>
    </div>
    <div class="hero-right">
      <div class="clock" id="clock">${nowHM()}</div>
      ${nx ? `<button class="next-up" data-act="event-edit" data-id="${nx.e.id}"><span class="bar" style="background:${(CATS[nx.e.cat] || CATS.other).color}"></span>
        <span style="min-width:0"><div class="nw">Next up · ${nx.when}</div><div class="nt">${esc(nx.e.title)}</div></span></button>`
        : `<button class="next-up" data-act="event-new" data-date="${k}"><span class="bar" style="background:var(--accent)"></span><span><div class="nw">Next up</div><div class="nt">Nothing planned</div></span></button>`}
      <button class="btn primary" data-act="event-new" data-date="${k}">${ic('plus')} New event</button>
    </div>
  </section>

  <div class="today-grid">
    <section class="card a-todo">
      <div class="card-head"><div class="card-title">${ic('todo')} To-dos</div><button class="link" data-act="nav" data-v="todo">Week</button></div>
      <div class="todo-count"><span class="huge">${st.todo[0]}</span><span class="muted">of ${st.todo[1]} done</span></div>
      <div class="progress" style="margin:12px 0 10px"><span style="width:${frac(st.todo) * 100}%"></span></div>
      <form class="add-row" style="margin-bottom:4px" data-form="todo-add" data-k="${k}">
        <input class="field" name="text" placeholder="Add a to-do…" autocomplete="off">
        <button class="icon-btn" type="submit" style="background:var(--grad);color:#fff">${ic('plus')}</button>
      </form>
      <div class="list">${todos.length ? sortTodos(todos).map(t => todoItem(t, k)).join('') : '<div class="empty">A clean slate. What matters today?</div>'}</div>
      ${carry.length ? `<button class="btn sm" style="margin-top:10px" data-act="carry">${ic('arrow')} Bring ${carry.length} unfinished from earlier</button>` : ''}
    </section>

    <section class="card a-water">
      <div class="card-head"><div class="card-title">${ic('drop')} Hydration</div></div>
      <div class="water-wrap">
        ${waterGlass(water, goal)}
        <div>
          <div><span class="huge">${water}</span><span class="muted"> / ${goal}</span></div>
          <div class="small muted">${water >= goal ? 'Goal reached 🌿' : `${goal - water} glass${goal - water === 1 ? '' : 'es'} to go`}</div>
          <div class="water-btns">
            <button class="icon-btn round" data-act="water-set" data-n="${Math.max(0, water - 1)}">−</button>
            <button class="icon-btn round" style="background:var(--grad);color:#fff;box-shadow:var(--glow)" data-act="water-set" data-n="${water + 1}">${ic('plus')}</button>
          </div>
        </div>
      </div>
    </section>

    <section class="card a-pill">
      <div class="card-head"><div class="card-title">${ic('pill')} The pill</div><span class="small muted">daily · ${S.settings.pillTime}</span></div>
      <div class="pill-wrap">
        <button class="pill-btn ${taken ? 'taken' : due ? 'due' : ''}" data-act="pill-toggle">${ic(taken ? 'check' : 'pill')}</button>
        <div>
          <div class="small muted">${taken ? 'Done for today' : due ? "It's time" : 'Reminder in'}</div>
          <div class="big">${taken ? 'Taken' : due ? 'Take it now' : untilText(pillMins)}</div>
          <div class="small muted">${taken ? `at ${taken}` : due ? 'Tap the circle after' : `at ${S.settings.pillTime}`}</div>
        </div>
      </div>
      <div class="dots">${days7.map(d => `<div class="dot-day ${d === k ? 'today' : ''}"><i class="${S.pill[d] ? 'on' : ''}"></i>${fmt(d, { weekday: 'narrow' })}</div>`).join('')}</div>
    </section>

    <section class="card a-sleep">
      <div class="card-head"><div class="card-title">${ic('moon')} Sleep</div><button class="link" data-act="sleep-log" data-k="${k}">${sl ? 'Edit' : 'Log'}</button></div>
      <button class="dial" data-act="sleep-log" data-k="${k}" style="display:block">${sleepDial(sl)}
        <div class="val">${sl ? `<b>${Math.floor(sl)}<small>h</small> ${pad(Math.round((sl % 1) * 60))}<small>m</small></b><div>${S.sleep[k].bed} → ${S.sleep[k].wake}</div>` : `<b><small>—</small></b><div>Tap to log last night</div>`}</div>
      </button>
    </section>

    <section class="card a-sched">
      <div class="card-head"><div class="card-title">${ic('calendar')} Today</div><button class="link" data-act="nav" data-v="calendar">Calendar</button></div>
      ${eventLines(eventsOn(k), 'Nothing planned — enjoy the space.')}
    </section>

    <section class="card a-habits">
      <div class="card-head"><div class="card-title">${ic('habits')} Habits · ${st.habit[0]} of ${st.habit[1]}</div><button class="link" data-act="nav" data-v="habits">All habits</button></div>
      <div class="habit-strip">${S.habits.length ? S.habits.map(h => `
        <button class="hb ${h.days[k] ? 'on' : ''}" data-act="habit-toggle" data-id="${h.id}" data-k="${k}">
          <span class="em">${esc(h.emoji)}</span>
          <span style="min-width:0"><div class="hn">${esc(h.name)}</div><div class="hs">${streak(h) ? `🔥 ${streak(h)} day streak` : 'Start a streak'}</div></span>
          <span class="hc check">${ic('check')}</span>
        </button>`).join('') : '<div class="empty">No habits yet.</div>'}</div>
    </section>

    <section class="card a-meals">
      <div class="card-head"><div class="card-title">${ic('meals')} On the menu</div><button class="link" data-act="nav" data-v="meals">Plan</button></div>
      ${MEALS.map(([m, l], i) => `<button class="meal-line" data-act="meal-edit" data-k="${k}" data-m="${m}"><span class="me">${['🥣', '🥗', '🍝'][i]}</span><span style="min-width:0"><div class="k">${l}</div><div class="mv ${meals[m]?.name ? '' : 'faint'}">${esc(meals[m]?.name || 'Add something tasty')}</div></span></button>`).join('')}
    </section>

    <section class="card a-read">
      <div class="card-head"><div class="card-title">${ic('books')} Reading</div><button class="link" data-act="nav" data-v="books">Shelf</button></div>
      ${book ? `<div class="book">
          <div class="cover" style="background:linear-gradient(160deg, ${book.color}, ${book.color}cc)">${esc(book.title)}</div>
          <div style="flex:1;min-width:0"><div class="bt">${esc(book.title)}</div><div class="ba">${esc(book.author || '')}</div>
          ${book.pages ? `<div class="row" style="white-space:nowrap"><span class="big">${bookPct}%</span><span class="small muted">p. ${book.current || 0} / ${book.pages}</span></div>
          <div class="progress" style="margin-top:6px"><span style="width:${bookPct}%"></span></div>` : ''}
          <button class="btn sm" style="margin-top:10px" data-act="book-progress" data-id="${book.id}">Update page</button></div></div>`
        : `<div class="empty">Nothing on the nightstand.</div><button class="btn sm" data-act="book-new">${ic('plus')} Add a book</button>`}
    </section>

    <section class="card a-journal">
      <div class="card-head"><div class="card-title">${ic('journal')} Journal</div></div>
      <div class="prompt" style="font-size:19px;margin-top:0">${PROMPTS[parseKey(k).getDate() % PROMPTS.length]}</div>
      <div class="moods">${MOODS.map((m, i) => `<button class="mood ${j.mood === i ? 'on' : ''}" data-act="mood" data-k="${k}" data-i="${i}">${m}</button>`).join('')}</div>
      <button class="btn sm" style="margin-top:14px" data-act="journal-open" data-k="${k}">${j.text ? 'Continue writing' : 'Write today’s entry'} ${ic('arrow')}</button>
    </section>
  </div>`;
};

function greetWord() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function carryOver() {
  const k = today(), out = [];
  for (let i = 1; i <= 14; i++) {
    const d = addDays(k, -i);
    (S.todos[d] || []).forEach(t => { if (!t.done) out.push([d, t]); });
  }
  return out;
}

/* ---------- Particles ---------- */
let lastPt = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerdown', e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
function burst(n = 16, spread = 1) {
  const cols = ['#D58198', '#AE5369', '#e0aea3', '#A89C70', '#f6dcd2', '#808249'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    const sz = 4 + Math.random() * 7;
    s.className = 'spark';
    Object.assign(s.style, { background: cols[i % cols.length], left: lastPt.x - sz / 2 + 'px', top: lastPt.y - sz / 2 + 'px', width: sz + 'px', height: sz + 'px', borderRadius: i % 3 ? '50%' : '2px' });
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = (40 + Math.random() * 80) * spread;
    s.animate([
      { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 40}px) scale(.2) rotate(${Math.random() * 540}deg)`, opacity: 0 },
    ], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.15,.8,.25,1)' }).onfinish = () => s.remove();
  }
}

/* ---------- TO-DO ---------- */
VIEWS.todo = () => {
  const k = UI.todoDate, list = todosOn(k);
  const done = list.filter(t => t.done).length;
  const wk = mondayOf(k);
  const isToday = k === today();
  return head('Your <em>to-dos</em>', isToday ? 'Today · ' + longDate(k) : longDate(k), `
    <div class="daynav">
      <button class="icon-btn" data-act="todo-day" data-n="-1">${ic('left')}</button>
      <button class="btn" data-act="todo-day" data-n="0">Today</button>
      <button class="icon-btn" data-act="todo-day" data-n="1">${ic('right')}</button>
    </div>`) + `
  <div class="split">
    <section class="card">
      <div class="card-head"><div class="card-title">${ic('todo')} ${fmt(k, { weekday: 'long' })}</div><span class="small muted">${done} of ${list.length} done</span></div>
      <form class="add-row" style="margin-bottom:8px" data-form="todo-add" data-k="${k}">
        <input class="field" name="text" placeholder="What needs doing?" autocomplete="off">
        <button class="btn primary" type="submit">${ic('plus')} Add</button>
      </form>
      <div class="list">${list.length ? sortTodos(list).map(t => todoItem(t, k)).join('') : '<div class="empty">Nothing here yet. Tap the star to mark something as important.</div>'}</div>
      ${list.some(t => !t.done) ? `<button class="btn sm" style="margin-top:12px" data-act="todo-push" data-k="${k}">${ic('arrow')} Move unfinished to next day</button>` : ''}
    </section>
    <section class="card week-list">
      <div class="card-head"><div class="card-title">${ic('calendar')} This week</div></div>
      ${[...Array(7)].map((_, i) => {
        const d = addDays(wk, i), l = S.todos[d] || [], dn = l.filter(t => t.done).length;
        return `<button class="wday ${d === k ? 'sel' : ''}" data-act="todo-goto" data-k="${d}">
          <span class="n" style="${d === today() ? 'color:var(--accent)' : ''}">${parseKey(d).getDate()}</span>
          <span>${fmt(d, { weekday: 'long' })}</span>
          <span class="count">${l.length ? `${dn}/${l.length}` : ''}</span></button>`;
      }).join('')}
    </section>
  </div>`;
};

/* ---------- CALENDAR ---------- */
VIEWS.calendar = () => {
  const m = parseKey(UI.calMonth);
  const first = mondayOf(UI.calMonth);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(first, i);
    if (i >= 35 && parseKey(d).getMonth() !== m.getMonth()) break;
    cells.push(d);
  }
  const sel = UI.calSel;
  const evs = eventsOn(sel);
  const todos = S.todos[sel] || [];
  return head(`<em>${m.toLocaleDateString('en-US', { month: 'long' })}</em> ${m.getFullYear()}`, '', `
    <div class="daynav">
      <button class="icon-btn" data-act="cal-month" data-n="-1">${ic('left')}</button>
      <button class="btn" data-act="cal-month" data-n="0">Today</button>
      <button class="icon-btn" data-act="cal-month" data-n="1">${ic('right')}</button>
    </div>
    <button class="btn primary" data-act="event-new" data-date="${sel}">${ic('plus')} Event</button>`) + `
  <div class="split" style="grid-template-columns:2.3fr 1fr">
    <section class="card">
      <div class="cal-grid">
        ${DOW.map(d => `<div class="cal-dow">${d}</div>`).join('')}
        ${cells.map(d => {
          const e = eventsOn(d), dt = parseKey(d);
          return `<button class="cal-cell ${dt.getMonth() !== m.getMonth() ? 'out' : ''} ${d === sel ? 'sel' : ''} ${d === today() ? 'today' : ''}" data-act="cal-sel" data-k="${d}">
            <span class="dn">${dt.getDate()}</span>
            ${e.slice(0, 2).map(x => `<span class="cal-ev" style="background:${(CATS[x.cat] || CATS.other).color}">${esc(x.title)}</span>`).join('')}
            ${e.length > 2 ? `<span class="cal-more">+${e.length - 2} more</span>` : ''}
          </button>`;
        }).join('')}
      </div>
    </section>
    <div class="stack">
      <section class="card">
        <div class="card-head"><div class="card-title">${ic('calendar')} ${fmt(sel, { weekday: 'short', month: 'short', day: 'numeric' })}</div>
        <button class="icon-btn" data-act="event-new" data-date="${sel}">${ic('plus')}</button></div>
        ${eventLines(evs)}
      </section>
      <section class="card">
        <div class="card-head"><div class="card-title">${ic('todo')} To-dos</div><button class="link" data-act="todo-goto" data-k="${sel}">Open</button></div>
        ${todos.length ? `<div class="list">${sortTodos(todos).slice(0, 6).map(t => todoItem(t, sel)).join('')}</div>` : '<div class="empty">No to-dos for this day.</div>'}
      </section>
      <section class="card">
        <div class="card-title" style="margin-bottom:10px">Categories</div>
        <div class="chips">${Object.values(CATS).map(c => `<span class="row small"><span class="cat-dot" style="background:${c.color}"></span>${c.label}</span>`).join('')}</div>
      </section>
    </div>
  </div>`;
};

/* ---------- SHOPPING ---------- */
VIEWS.cart = () => {
  const open = S.shopping.filter(i => !i.done), done = S.shopping.filter(i => i.done);
  const groups = SHOP_CATS.map(c => [c, open.filter(i => i.cat === c)]).filter(([, l]) => l.length);
  const recent = S.shopHistory.filter(n => !open.some(i => i.text.toLowerCase() === n.toLowerCase())).slice(0, 18);
  const shopItem = i => `
    <div class="item ${i.done ? 'done' : ''}">
      <button class="check" data-act="shop-toggle" data-id="${i.id}">${ic('check')}</button>
      <div class="txt">${esc(i.text)}</div>
      <button class="del" data-act="shop-del" data-id="${i.id}">${ic('x')}</button>
    </div>`;
  return head('Shopping <em>list</em>', `${open.length} item${open.length === 1 ? '' : 's'} to get`,
    done.length ? `<button class="btn" data-act="shop-clear">${ic('trash')} Clear ${done.length} checked</button>` : '') + `
  <div class="split">
    <section class="card">
      <form class="add-row" data-form="shop-add" style="margin-bottom:14px">
        <input class="field" name="text" placeholder="e.g. 2 avocados, oat milk…" autocomplete="off">
        <select class="field" name="cat" style="max-width:170px"><option value="">Auto</option>${SHOP_CATS.map(c => `<option>${c}</option>`).join('')}</select>
        <button class="btn primary" type="submit">${ic('plus')}</button>
      </form>
      ${groups.length ? groups.map(([c, l]) => `<div class="shop-group"><h3><span class="ce">${SHOP_EMOJI[c]}</span>${c} <span class="faint">${l.length}</span></h3><div class="list">${l.map(shopItem).join('')}</div></div>`).join('')
        : '<div class="empty">Your list is empty. Add items above, or send ingredients over from the meal plan.</div>'}
      ${done.length ? `<div class="shop-group"><h3>In the basket</h3><div class="list">${done.map(shopItem).join('')}</div></div>` : ''}
    </section>
    <div class="stack">
      <section class="card">
        <div class="card-title" style="margin-bottom:12px">Buy again</div>
        ${recent.length ? `<div class="recent">${recent.map(n => `<button data-act="shop-readd" data-t="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : '<div class="empty">Items you check off show up here for quick re-adding.</div>'}
      </section>
      <section class="card">
        <div class="card-title" style="margin-bottom:8px">${ic('meals')} From the meal plan</div>
        <div class="small muted" style="margin-bottom:12px">Add every ingredient planned for this week.</div>
        <button class="btn" data-act="meal-to-shop" data-w="${mondayOf(today())}">${ic('cart')} Add this week's ingredients</button>
      </section>
    </div>
  </div>`;
};

/* ---------- MEALS ---------- */
VIEWS.meals = () => {
  const w = UI.mealWeek;
  const days = [...Array(7)].map((_, i) => addDays(w, i));
  const end = days[6];
  return head('Meal <em>plan</em>', `${fmt(w, { month: 'short', day: 'numeric' })} – ${fmt(end, { month: 'short', day: 'numeric' })}`, `
    <div class="daynav">
      <button class="icon-btn" data-act="meal-week" data-n="-7">${ic('left')}</button>
      <button class="btn" data-act="meal-week" data-n="0">This week</button>
      <button class="icon-btn" data-act="meal-week" data-n="7">${ic('right')}</button>
    </div>
    <button class="btn primary" data-act="meal-to-shop" data-w="${w}">${ic('cart')} Ingredients → list</button>`) + `
  <section class="card">
    <div class="meal-grid">
      <div></div>
      ${days.map(d => `<div class="mh ${d === today() ? 'today' : ''}">${fmt(d, { weekday: 'short' })}<b>${parseKey(d).getDate()}</b></div>`).join('')}
      ${MEALS.map(([m, l], mi) => `<div class="rl"><span>${['🥣', '🥗', '🍝'][mi]}</span>${l}</div>` + days.map(d => {
        const x = S.meals[d]?.[m];
        return x?.name
          ? `<button class="meal-cell filled" data-act="meal-edit" data-k="${d}" data-m="${m}"><span class="mn">${esc(x.name)}</span>${x.ing?.length ? `<span class="mi">${x.ing.length} ingredient${x.ing.length === 1 ? '' : 's'}</span>` : ''}</button>`
          : `<button class="meal-cell emptyc" data-act="meal-edit" data-k="${d}" data-m="${m}">${ic('plus')}</button>`;
      }).join('')).join('')}
    </div>
  </section>
  <section class="card" style="margin-top:14px">
    <div class="card-head"><div class="card-title">${ic('meals')} Saved recipes</div><span class="small muted">Type a saved name when planning and its ingredients fill in</span></div>
    ${Object.keys(S.recipes).length ? `<div class="chips">${Object.keys(S.recipes).sort().map(n => `<span class="chip">${esc(n)}<button class="del" data-act="recipe-del" data-n="${esc(n)}">${ic('x')}</button></span>`).join('')}</div>` : '<div class="empty">Meals with ingredients are saved here automatically.</div>'}
  </section>`;
};

/* ---------- HABITS ---------- */
VIEWS.habits = () => {
  const wk = mondayOf(today());
  const days = [...Array(7)].map((_, i) => addDays(wk, i));
  const t = today();
  const last30 = [...Array(30)].map((_, i) => addDays(t, -i));
  return head('Daily <em>habits</em>', 'Small things, done often.', `<button class="btn primary" data-act="habit-new">${ic('plus')} Habit</button>`) + `
  <div class="stack">
    <section class="card">
      ${S.habits.length ? `<table class="habit-table">
        <tr><th></th>${days.map(d => `<th class="${d === t ? 'today' : ''}">${fmt(d, { weekday: 'short' })}<b>${parseKey(d).getDate()}</b></th>`).join('')}<th>Streak</th><th></th></tr>
        ${S.habits.map(h => `<tr>
          <td class="hn"><span>${esc(h.emoji)}</span>${esc(h.name)}</td>
          ${days.map(d => `<td><button class="hcheck ${h.days[d] ? 'on' : ''} ${d > t ? 'future' : ''}" data-act="habit-toggle" data-id="${h.id}" data-k="${d}" ${d > t ? 'disabled' : ''}>${ic('check')}</button></td>`).join('')}
          <td>${streak(h) ? `🔥 ${streak(h)}` : '<span class="faint">–</span>'}</td>
          <td><button class="icon-btn ghost" data-act="habit-edit" data-id="${h.id}">${ic('settings')}</button></td>
        </tr>`).join('')}
      </table>` : '<div class="empty">Add your first habit — something tiny you want to do most days.</div>'}
    </section>
    <section class="card">
      <div class="card-head"><div class="card-title">${ic('habits')} Last 30 days</div></div>
      ${S.habits.map(h => { const n = last30.filter(d => h.days[d]).length, p = Math.round(n / 30 * 100);
        return `<div class="rate-row"><span class="nm">${esc(h.emoji)} ${esc(h.name)}</span><div class="progress"><span style="width:${p}%"></span></div><span class="pc">${p}%</span></div>`; }).join('') || '<div class="empty">—</div>'}
    </section>
  </div>`;
};

/* ---------- WELLNESS ---------- */
VIEWS.health = () => {
  const t = today();
  const taken = S.pill[t], due = pillDue();
  // pill month mini calendar
  const m0 = t.slice(0, 7) + '-01', first = mondayOf(m0), mm = parseKey(m0).getMonth();
  const cells = []; for (let i = 0; i < 42; i++) { const d = addDays(first, i); if (i >= 35 && parseKey(d).getMonth() !== mm) break; cells.push(d); }
  const streakPill = (() => { let k = S.pill[t] ? t : addDays(t, -1), n = 0; while (S.pill[k]) { n++; k = addDays(k, -1); } return n; })();
  const last7 = [...Array(7)].map((_, i) => addDays(t, i - 6));
  const wg = S.settings.waterGoal;
  const maxW = Math.max(wg, ...last7.map(d => S.water[d] || 0));
  const sleeps = last7.map(d => sleepHours(S.sleep[d]));
  const logged = sleeps.filter(Boolean);
  const avg = logged.length ? (logged.reduce((a, b) => a + b, 0) / logged.length).toFixed(1) : null;
  const maxS = 12;
  const water = S.water[t] || 0;
  return head('Body &amp; <em>balance</em>', 'Pill, water & sleep') + `
  <div class="split even">
    <section class="card">
      <div class="card-head"><div class="card-title">${ic('pill')} The pill</div><span class="small muted">${streakPill ? `🔥 ${streakPill} days in a row` : ''}</span></div>
      <div class="pill-wrap">
        <button class="pill-btn ${taken ? 'taken' : due ? 'due' : ''}" data-act="pill-toggle">${ic(taken ? 'check' : 'pill')}</button>
        <div><div class="big">${taken ? 'Taken' : due ? 'Time for your pill' : 'Not yet today'}</div>
        <div class="small muted">${taken ? `Today at ${taken} · tap to undo` : `Daily reminder at ${S.settings.pillTime}`}</div></div>
      </div>
      <div class="mini-cal" style="margin-top:18px">
        ${DOW.map(d => `<div class="h">${d[0]}</div>`).join('')}
        ${cells.map(d => { const out = parseKey(d).getMonth() !== mm; const miss = !out && d < t && !S.pill[d] && Object.keys(S.pill).some(x => x <= d);
          return `<button class="d ${S.pill[d] ? 'on' : ''} ${miss ? 'miss' : ''} ${d === t ? 'today' : ''}" style="${out ? 'opacity:.25' : ''}" data-act="pill-day" data-k="${d}" ${d > t ? 'disabled' : ''}>${parseKey(d).getDate()}</button>`; }).join('')}
      </div>
      <div class="row" style="margin-top:16px;flex-wrap:wrap">
        <button class="btn sm" data-act="pill-ics">${ic('bell')} Add daily ${S.settings.pillTime} alarm to Calendar</button>
        <button class="btn sm" data-act="notify">${ic('bell')} In-app alerts</button>
      </div>
    </section>
    <div class="stack">
      <section class="card">
        <div class="card-head"><div class="card-title">${ic('drop')} Water</div>
          <div class="row"><button class="icon-btn" data-act="water-set" data-n="${Math.max(0, water - 1)}">−</button>
          <span class="big" style="min-width:70px;text-align:center">${water}<span class="small muted">/${wg}</span></span>
          <button class="icon-btn" data-act="water-set" data-n="${water + 1}">${ic('plus')}</button></div></div>
        <div class="bars">
          ${last7.map(d => { const v = S.water[d] || 0; return `<div class="bc"><span class="bn">${v || ''}</span><div class="bv" style="height:${v / maxW * 85}%"></div><span class="bl">${fmt(d, { weekday: 'narrow' })}</span></div>`; }).join('')}
        </div>
      </section>
      <section class="card">
        <div class="card-head"><div class="card-title">${ic('moon')} Sleep</div>
          <div class="row"><span class="small muted">${avg ? `Ø ${avg} h this week` : ''}</span><button class="btn sm" data-act="sleep-log" data-k="${t}">${ic('plus')} Log</button></div></div>
        <div class="bars">
          ${last7.map((d, i) => { const v = sleeps[i], ok = v && v >= S.settings.sleepMin && v <= S.settings.sleepMax; return `<button class="bc" data-act="sleep-log" data-k="${d}"><span class="bn">${v ? v + 'h' : ''}</span><div class="bv ${ok ? 'alt' : ''}" style="height:${v ? v / maxS * 85 : 0}%"></div><span class="bl">${fmt(d, { weekday: 'narrow' })}</span></button>`; }).join('')}
        </div>
        <div class="small faint" style="margin-top:8px">Tap a day to log or edit · green = within your ${S.settings.sleepMin}–${S.settings.sleepMax} h goal</div>
      </section>
    </div>
  </div>`;
};

/* ---------- BOOKS ---------- */
VIEWS.books = () => {
  const tab = UI.bookTab;
  const list = S.books.filter(b => b.status === tab);
  const year = new Date().getFullYear();
  const finishedYear = S.books.filter(b => b.status === 'finished' && (b.finished || '').startsWith(String(year))).length;
  const goal = S.settings.readGoal;
  const stars = (b) => `<div class="stars">${[1, 2, 3, 4, 5].map(n => `<button class="${(b.rating || 0) >= n ? 'on' : ''}" data-act="book-rate" data-id="${b.id}" data-n="${n}">${ic('star')}</button>`).join('')}</div>`;
  return head('Reading <em>shelf</em>', `${finishedYear} of ${goal} books read in ${year}`, `
    <div class="seg">${[['reading', 'Reading'], ['want', 'Want to read'], ['finished', 'Finished']].map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-act="book-tab" data-v="${v}">${l} <span class="faint">${S.books.filter(b => b.status === v).length}</span></button>`).join('')}</div>
    <button class="btn primary" data-act="book-new">${ic('plus')} Book</button>`) + `
  <section class="card" style="margin-bottom:14px">
    <div class="row"><span class="small muted" style="white-space:nowrap">Reading goal ${year}</span><div class="progress grow" style="height:8px"><span style="width:${Math.min(100, finishedYear / goal * 100)}%"></span></div><span class="small">${finishedYear}/${goal}</span></div>
  </section>
  ${list.length ? `<div class="books">${list.map(b => `
    <section class="card book">
      <div class="cover" style="background:${b.color}">${esc(b.title)}</div>
      <div style="flex:1;min-width:0">
        <div class="bt">${esc(b.title)}</div><div class="ba">${esc(b.author || '')}</div>
        ${b.status === 'reading' && b.pages ? `<div class="progress"><span style="width:${Math.min(100, (b.current || 0) / b.pages * 100)}%"></span></div><div class="small muted" style="margin:6px 0 8px">p. ${b.current || 0} / ${b.pages}</div>` : ''}
        ${b.status === 'finished' ? stars(b) + `<div class="small faint" style="margin-top:4px">${b.finished ? 'Finished ' + fmt(b.finished, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</div>` : ''}
        <div class="row" style="margin-top:8px;flex-wrap:wrap">
          ${b.status === 'reading' ? `<button class="btn sm" data-act="book-progress" data-id="${b.id}">Update page</button><button class="btn sm" data-act="book-status" data-id="${b.id}" data-v="finished">Finished ✓</button>` : ''}
          ${b.status === 'want' ? `<button class="btn sm" data-act="book-status" data-id="${b.id}" data-v="reading">Start reading</button>` : ''}
          <button class="icon-btn ghost" data-act="book-edit" data-id="${b.id}">${ic('settings')}</button>
        </div>
      </div>
    </section>`).join('')}</div>`
    : `<section class="card"><div class="empty">${tab === 'reading' ? 'Not reading anything right now.' : tab === 'want' ? 'Your wishlist is empty — add books you want to read.' : 'Finished books will collect here.'}</div></section>`}`;
};

/* ---------- JOURNAL ---------- */
VIEWS.journal = () => {
  const k = UI.journalDate;
  const j = S.journal[k] || {};
  const entries = Object.keys(S.journal).filter(d => S.journal[d].text || S.journal[d].mood != null || S.journal[d].grateful).sort().reverse();
  const prompt = PROMPTS[parseKey(k).getDate() % PROMPTS.length];
  return head('Dear <em>diary</em>', longDate(k), `
    <div class="daynav">
      <button class="icon-btn" data-act="journal-day" data-n="-1">${ic('left')}</button>
      <button class="btn" data-act="journal-day" data-n="0">Today</button>
      <button class="icon-btn" data-act="journal-day" data-n="1">${ic('right')}</button>
    </div>`) + `
  <div class="split">
    <section class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:6px">
        <div class="moods">${MOODS.map((m, i) => `<button class="mood ${j.mood === i ? 'on' : ''}" data-act="mood" data-k="${k}" data-i="${i}">${m}</button>`).join('')}</div>
        <span class="small faint" id="jsaved">${j.text ? 'Saved' : ''}</span>
      </div>
      <div class="prompt">${prompt}</div>
      <textarea class="field journal-text" data-input="journal-text" data-k="${k}" placeholder="Write freely…">${esc(j.text || '')}</textarea>
      <label class="lbl">Three good things</label>
      <textarea class="field" rows="3" data-input="journal-grateful" data-k="${k}" placeholder="1.&#10;2.&#10;3.">${esc(j.grateful || '')}</textarea>
    </section>
    <section class="card">
      <div class="card-title" style="margin-bottom:8px">${ic('journal')} Entries</div>
      ${entries.length ? entries.slice(0, 40).map(d => { const e = S.journal[d]; return `
        <button class="j-entry ${d === k ? 'sel' : ''}" data-act="journal-open" data-k="${d}">
          <span class="jm">${e.mood != null ? MOODS[e.mood] : '📝'}</span>
          <span style="min-width:0;flex:1"><div class="jd">${fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}</div><div class="jp">${esc((e.text || e.grateful || '').slice(0, 80)) || '<span class="faint">No text</span>'}</div></span>
        </button>`; }).join('') : '<div class="empty">Your entries will appear here.</div>'}
    </section>
  </div>`;
};

/* ---------- SETTINGS ---------- */
VIEWS.settings = () => {
  const st = S.settings;
  const row = (l, d, ctl) => `<div class="set-row"><div><div class="sl">${l}</div>${d ? `<div class="sd">${d}</div>` : ''}</div>${ctl}</div>`;
  return head('<em>Settings</em>') + `
  <div class="split even">
    <section class="card">
      ${row('Your name', 'Used in the greeting', `<input class="field" data-set="name" value="${esc(st.name)}" placeholder="Name">`)}
      ${row('Pill reminder', 'Time of the daily reminder', `<input class="field" type="time" data-set="pillTime" value="${st.pillTime}">`)}
      ${row('Water goal', 'Glasses per day', `<input class="field" type="number" min="1" max="20" data-set="waterGoal" value="${st.waterGoal}">`)}
      ${row('Sleep goal', 'Hours (min – max)', `<div class="row" style="width:180px"><input class="field" type="number" min="4" max="12" data-set="sleepMin" value="${st.sleepMin}"><input class="field" type="number" min="4" max="12" data-set="sleepMax" value="${st.sleepMax}"></div>`)}
      ${row('Reading goal', 'Books this year', `<input class="field" type="number" min="1" max="200" data-set="readGoal" value="${st.readGoal}">`)}
      ${row('Look', '', `<div class="seg"><button class="${st.theme !== 'light' ? 'on' : ''}" data-act="theme" data-v="dusk">Dusk</button><button class="${st.theme === 'light' ? 'on' : ''}" data-act="theme" data-v="light">Blush</button></div>`)}
    </section>
    <section class="card">
      <div class="card-title" style="margin-bottom:6px">Your data</div>
      <p class="small muted">Everything is stored only on this iPad. Make a backup now and then — if Safari's website data is cleared, the planner starts empty.</p>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn" data-act="export">Download backup</button>
        <label class="btn">Restore backup<input type="file" accept="application/json,.json" data-input="import" hidden></label>
      </div>
      <div class="set-row" style="margin-top:14px"><div><div class="sl">Start over</div><div class="sd">Deletes everything in the planner</div></div><button class="btn danger" data-act="reset">Reset</button></div>
    </section>
  </div>`;
};

/* ================= Modals ================= */
function openModal(html, onSubmit) {
  $('#sheet').innerHTML = html;
  $('#modal').classList.remove('hidden');
  const f = $('#sheet form');
  if (f) {
    f.onsubmit = e => { e.preventDefault(); if (onSubmit(new FormData(f), f) !== false) closeModal(); };
    const first = f.querySelector('[autofocus]'); if (first) setTimeout(() => first.focus(), 50);
  }
}
function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

function eventModal(ev, date) {
  const e = ev || { date, time: '', end: '', title: '', cat: 'personal', note: '', repeat: 'none' };
  openModal(`
    <form>
      <h2>${ev ? 'Edit event' : 'New event'}</h2>
      <label class="lbl">Title</label><input class="field" name="title" value="${esc(e.title)}" required autofocus autocomplete="off">
      <div class="row"><div class="grow"><label class="lbl">Date</label><input class="field" type="date" name="date" value="${e.date}" required></div>
      <div class="grow"><label class="lbl">Start</label><input class="field" type="time" name="time" value="${e.time || ''}"></div>
      <div class="grow"><label class="lbl">End</label><input class="field" type="time" name="end" value="${e.end || ''}"></div></div>
      <label class="lbl">Category</label>
      <div class="cat-pick">${Object.entries(CATS).map(([k, c]) => `<label><input type="radio" name="cat" value="${k}" ${e.cat === k ? 'checked' : ''} hidden><button type="button" class="${e.cat === k ? 'on' : ''}" onclick="this.previousElementSibling.checked=true;[...this.closest('.cat-pick').querySelectorAll('button')].forEach(b=>b.classList.remove('on'));this.classList.add('on')"><span class="cat-dot" style="background:${c.color}"></span>${c.label}</button></label>`).join('')}</div>
      <label class="lbl">Repeat</label>
      <select class="field" name="repeat">${[['none', 'Never'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year (birthdays!)']].map(([v, l]) => `<option value="${v}" ${e.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="lbl">Note</label><input class="field" name="note" value="${esc(e.note)}" autocomplete="off">
      <div class="sheet-actions">
        ${ev ? `<button type="button" class="btn danger" data-act="event-del" data-id="${ev.id}">${ic('trash')}</button>` : ''}
        <span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button>
      </div>
    </form>`, fd => {
    const data = Object.fromEntries(fd);
    if (ev) Object.assign(ev, data); else S.events.push({ id: uid(), ...data });
    UI.calSel = data.date;
    save();
  });
}

function mealModal(k, m) {
  const x = S.meals[k]?.[m] || { name: '', ing: [] };
  const label = MEALS.find(z => z[0] === m)[1];
  openModal(`
    <form>
      <h2>${label}</h2><div class="muted small">${longDate(k)}</div>
      <label class="lbl">What's cooking?</label>
      <input class="field" name="name" list="recipeList" value="${esc(x.name)}" autofocus autocomplete="off" placeholder="e.g. Pasta al limone">
      <datalist id="recipeList">${Object.keys(S.recipes).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <label class="lbl">Ingredients <span class="faint">(one per line)</span></label>
      <textarea class="field" name="ing" rows="6" placeholder="pasta&#10;2 lemons&#10;parmesan">${esc((x.ing || []).join('\n'))}</textarea>
      <label class="row small muted" style="margin-top:12px"><input type="checkbox" name="toShop"> Also add ingredients to the shopping list</label>
      <div class="sheet-actions">
        ${x.name ? `<button type="button" class="btn danger" data-act="meal-del" data-k="${k}" data-m="${m}">${ic('trash')}</button>` : ''}
        <span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button>
      </div>
    </form>`, fd => {
    const name = fd.get('name').trim();
    const ing = fd.get('ing').split('\n').map(s => s.trim()).filter(Boolean);
    S.meals[k] ||= {};
    if (!name) delete S.meals[k][m];
    else {
      S.meals[k][m] = { name, ing };
      if (ing.length) S.recipes[name] = ing;
      if (fd.get('toShop')) addToShop(ing);
    }
    save();
  });
  const nameInput = $('#sheet [name=name]'), ingInput = $('#sheet [name=ing]');
  nameInput.addEventListener('change', () => {
    const r = S.recipes[nameInput.value.trim()];
    if (r && !ingInput.value.trim()) ingInput.value = r.join('\n');
  });
}

function addToShop(items) {
  let n = 0;
  items.forEach(text => {
    if (S.shopping.some(i => !i.done && i.text.toLowerCase() === text.toLowerCase())) return;
    S.shopping.push({ id: uid(), text, cat: guessCat(text), done: false }); n++;
  });
  return n;
}

function sleepModal(k) {
  const e = S.sleep[k] || { bed: '23:00', wake: '07:00' };
  openModal(`
    <form>
      <h2>Sleep</h2><div class="muted small">Night before ${longDate(k)}</div>
      <div class="row"><div class="grow"><label class="lbl">Went to bed</label><input class="field" type="time" name="bed" value="${e.bed}" required></div>
      <div class="grow"><label class="lbl">Woke up</label><input class="field" type="time" name="wake" value="${e.wake}" required></div></div>
      <div class="sheet-actions">
        ${S.sleep[k] ? `<button type="button" class="btn danger" data-act="sleep-del" data-k="${k}">${ic('trash')}</button>` : ''}
        <span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button>
      </div>
    </form>`, fd => { S.sleep[k] = { bed: fd.get('bed'), wake: fd.get('wake') }; save(); });
}

function habitModal(h) {
  const x = h || { name: '', emoji: '✨' };
  const EM = ['✨', '🧘‍♀️', '🏃‍♀️', '💪', '📖', '🌸', '💧', '🥗', '🛏️', '🧴', '📵', '🚶‍♀️', '🎨', '🎹', '🧠', '🙏', '☀️', '🍵', '💊', '🦷'];
  openModal(`
    <form>
      <h2>${h ? 'Edit habit' : 'New habit'}</h2>
      <label class="lbl">Name</label><input class="field" name="name" value="${esc(x.name)}" required autofocus autocomplete="off" placeholder="e.g. 10 min stretching">
      <label class="lbl">Icon</label>
      <input type="hidden" name="emoji" value="${esc(x.emoji)}">
      <div class="moods" style="flex-wrap:wrap">${EM.map(e => `<button type="button" class="mood ${e === x.emoji ? 'on' : ''}" onclick="this.form.emoji.value='${e}';[...this.parentNode.children].forEach(b=>b.classList.remove('on'));this.classList.add('on')">${e}</button>`).join('')}</div>
      <div class="sheet-actions">
        ${h ? `<button type="button" class="btn danger" data-act="habit-del" data-id="${h.id}">${ic('trash')}</button>` : ''}
        <span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button>
      </div>
    </form>`, fd => {
    const d = { name: fd.get('name').trim(), emoji: fd.get('emoji') };
    if (h) Object.assign(h, d); else S.habits.push({ id: uid(), ...d, days: {} });
    save();
  });
}

function bookModal(b) {
  const x = b || { title: '', author: '', pages: '', status: UI.bookTab === 'finished' ? 'finished' : UI.bookTab };
  openModal(`
    <form>
      <h2>${b ? 'Edit book' : 'Add a book'}</h2>
      <label class="lbl">Title</label><input class="field" name="title" value="${esc(x.title)}" required autofocus autocomplete="off">
      <label class="lbl">Author</label><input class="field" name="author" value="${esc(x.author)}" autocomplete="off">
      <div class="row"><div class="grow"><label class="lbl">Pages</label><input class="field" type="number" min="1" name="pages" value="${x.pages || ''}"></div>
      <div class="grow"><label class="lbl">Shelf</label><select class="field" name="status">${[['reading', 'Reading'], ['want', 'Want to read'], ['finished', 'Finished']].map(([v, l]) => `<option value="${v}" ${x.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="sheet-actions">
        ${b ? `<button type="button" class="btn danger" data-act="book-del" data-id="${b.id}">${ic('trash')}</button>` : ''}
        <span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button>
      </div>
    </form>`, fd => {
    const d = { title: fd.get('title').trim(), author: fd.get('author').trim(), pages: +fd.get('pages') || 0, status: fd.get('status') };
    if (d.status === 'finished' && (!b || b.status !== 'finished')) d.finished = today();
    if (b) Object.assign(b, d);
    else S.books.push({ id: uid(), current: 0, rating: 0, color: BOOK_COLORS[S.books.length % BOOK_COLORS.length], ...d });
    UI.bookTab = d.status;
    save();
  });
}

function progressModal(b) {
  openModal(`
    <form>
      <h2>${esc(b.title)}</h2><div class="muted small">Where are you now?</div>
      <label class="lbl">Current page${b.pages ? ` (of ${b.pages})` : ''}</label>
      <input class="field" type="number" min="0" ${b.pages ? `max="${b.pages}"` : ''} name="current" value="${b.current || 0}" autofocus>
      <div class="sheet-actions"><span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div>
    </form>`, fd => {
    b.current = +fd.get('current') || 0;
    if (b.pages && b.current >= b.pages) { b.status = 'finished'; b.finished = today(); toastMsg(`Finished “${b.title}” 🎉`); }
    save();
  });
}

function confirmModal(title, text, label, fn) {
  openModal(`<form><h2>${title}</h2><p class="muted">${text}</p>
    <div class="sheet-actions"><span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">${label}</button></div></form>`, () => { fn(); });
}

/* ================= Toast / pill reminder ================= */
let toastTimer;
function toastMsg(text, actions = '', sticky = false) {
  const t = $('#toast');
  t.innerHTML = `<span class="tt">${text}</span>${actions}`;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function hideToast() { $('#toast').classList.add('hidden'); }

let notifiedFor = null;
function checkPill() {
  const k = today();
  if (!pillDue()) { if ($('#toast').dataset.kind === 'pill') { hideToast(); $('#toast').dataset.kind = ''; } return; }
  if (S.pillSnooze && S.pillSnooze.date === k && Date.now() < S.pillSnooze.until) return;
  if ($('#toast').dataset.kind !== 'pill' || $('#toast').classList.contains('hidden')) {
    $('#toast').dataset.kind = 'pill';
    toastMsg('💊 Time for your pill', `<button class="btn sm primary" data-act="pill-take">Taken</button><button class="btn sm" data-act="pill-snooze">15 min</button>`, true);
  }
  if (notifiedFor !== k && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker?.controller) {
    notifiedFor = k;
    navigator.serviceWorker.ready.then(r => r.showNotification('Fittonia', { body: '💊 Time for your pill', tag: 'pill-' + k, icon: 'icon-192.png' })).catch(() => {});
  }
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function pillICS() {
  const [h, m] = S.settings.pillTime.split(':');
  const start = addDays(today(), 0).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fittonia//Planner//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:fittonia-pill-${Date.now()}@fittonia`, `DTSTAMP:${stamp}`,
    `DTSTART:${start}T${h}${m}00`, `DURATION:PT5M`, 'RRULE:FREQ=DAILY', 'SUMMARY:💊 Take the pill',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Take the pill', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

/* ================= Actions ================= */
const find = (arr, id) => arr.find(x => x.id === id);
const ACT = {
  nav: d => { if (UI.view !== d.v) UI.animate = true; UI.view = d.v; render(); },
  close: () => closeModal(),

  'todo-toggle': d => {
    const list = todosOn(d.k), t = find(list, d.id); t.done = !t.done;
    if (t.done) { const all = list.every(x => x.done); burst(all ? 40 : 14, all ? 1.6 : 1); if (all) toastMsg('All done for today ✨'); }
    save();
  },
  'todo-star': d => { const t = find(todosOn(d.k), d.id); t.star = !t.star; save(); },
  'todo-del': d => { S.todos[d.k] = todosOn(d.k).filter(t => t.id !== d.id); save(); },
  'todo-day': d => { UI.todoDate = +d.n === 0 ? today() : addDays(UI.todoDate, +d.n); render(); },
  'todo-goto': d => { UI.todoDate = d.k; UI.view = 'todo'; render(); },
  'todo-push': d => {
    const next = addDays(d.k, 1), list = todosOn(d.k);
    list.filter(t => !t.done).forEach(t => todosOn(next).push({ ...t, id: uid() }));
    S.todos[d.k] = list.filter(t => t.done);
    toastMsg('Moved to ' + fmt(next, { weekday: 'long' }));
    save();
  },
  carry: () => {
    const k = today();
    carryOver().forEach(([d, t]) => { todosOn(k).push({ ...t, id: uid() }); S.todos[d] = S.todos[d].filter(x => x.id !== t.id); });
    save();
  },

  'event-new': d => eventModal(null, d.date || today()),
  'event-edit': d => eventModal(find(S.events, d.id)),
  'event-del': d => { S.events = S.events.filter(e => e.id !== d.id); closeModal(); save(); },
  'cal-month': d => {
    if (+d.n === 0) { UI.calMonth = today().slice(0, 7) + '-01'; UI.calSel = today(); }
    else { const m = parseKey(UI.calMonth); m.setMonth(m.getMonth() + +d.n); UI.calMonth = dkey(m); }
    render();
  },
  'cal-sel': d => { UI.calSel = d.k; render(); },

  'shop-toggle': d => {
    const i = find(S.shopping, d.id); i.done = !i.done;
    if (i.done) { S.shopHistory = [i.text, ...S.shopHistory.filter(n => n.toLowerCase() !== i.text.toLowerCase())].slice(0, 40); }
    save();
  },
  'shop-del': d => { S.shopping = S.shopping.filter(i => i.id !== d.id); save(); },
  'shop-clear': () => { S.shopping = S.shopping.filter(i => !i.done); save(); },
  'shop-readd': d => { addToShop([d.t]); save(); },

  'meal-edit': d => mealModal(d.k, d.m),
  'meal-del': d => { delete S.meals[d.k][d.m]; closeModal(); save(); },
  'meal-week': d => { UI.mealWeek = +d.n === 0 ? mondayOf(today()) : addDays(UI.mealWeek, +d.n); render(); },
  'meal-to-shop': d => {
    const ing = [];
    for (let i = 0; i < 7; i++) { const m = S.meals[addDays(d.w, i)] || {}; Object.values(m).forEach(x => ing.push(...(x.ing || []))); }
    const n = addToShop(ing);
    toastMsg(n ? `Added ${n} item${n === 1 ? '' : 's'} to the shopping list` : 'Nothing new to add');
    save();
  },
  'recipe-del': d => { delete S.recipes[d.n]; save(); },

  'habit-toggle': d => { const h = find(S.habits, d.id); if (h.days[d.k]) delete h.days[d.k]; else { h.days[d.k] = true; burst(16); } save(); },
  'habit-new': () => habitModal(),
  'habit-edit': d => habitModal(find(S.habits, d.id)),
  'habit-del': d => { S.habits = S.habits.filter(h => h.id !== d.id); closeModal(); save(); },

  'water-set': d => { const k = today(), n = Math.max(0, +d.n); if (n > (S.water[k] || 0)) burst(n === S.settings.waterGoal ? 36 : 8, n === S.settings.waterGoal ? 1.5 : .7); S.water[k] = n; save(); },
  'sleep-log': d => sleepModal(d.k),
  'sleep-del': d => { delete S.sleep[d.k]; closeModal(); save(); },
  'pill-toggle': () => { const k = today(); if (S.pill[k]) delete S.pill[k]; else { S.pill[k] = nowHM(); hideToast(); burst(28, 1.3); } save(); checkPill(); },
  'pill-take': () => { S.pill[today()] = nowHM(); hideToast(); burst(28, 1.3); save(); },
  'pill-snooze': () => { S.pillSnooze = { date: today(), until: Date.now() + 15 * 60000 }; persist(); hideToast(); },
  'pill-day': d => { if (S.pill[d.k]) delete S.pill[d.k]; else S.pill[d.k] = d.k === today() ? nowHM() : S.settings.pillTime; save(); },
  'pill-ics': () => {
    downloadFile('pill-reminder.ics', pillICS(), 'text/calendar');
    toastMsg('Open the file and tap “Add All” to get a daily alarm');
  },
  notify: async () => {
    if (!('Notification' in window)) { toastMsg('Open the planner from the Home Screen to allow alerts'); return; }
    const p = await Notification.requestPermission();
    toastMsg(p === 'granted' ? 'Alerts on (they show while the planner is open)' : 'Alerts not allowed');
  },

  mood: d => { const j = (S.journal[d.k] ||= {}); j.mood = j.mood === +d.i ? null : +d.i; save(); },
  'journal-open': d => { UI.journalDate = d.k; UI.view = 'journal'; render(); },
  'journal-day': d => { UI.journalDate = +d.n === 0 ? today() : addDays(UI.journalDate, +d.n); render(); },

  'book-new': () => bookModal(),
  'book-edit': d => bookModal(find(S.books, d.id)),
  'book-del': d => { S.books = S.books.filter(b => b.id !== d.id); closeModal(); save(); },
  'book-progress': d => progressModal(find(S.books, d.id)),
  'book-status': d => {
    const b = find(S.books, d.id); b.status = d.v;
    if (d.v === 'finished') { b.finished = today(); if (b.pages) b.current = b.pages; toastMsg(`Finished “${b.title}” 🎉`); }
    save();
  },
  'book-rate': d => { find(S.books, d.id).rating = +d.n; save(); },
  'book-tab': d => { UI.bookTab = d.v; render(); },

  theme: d => { S.settings.theme = d.v; save(); },
  export: () => downloadFile(`fittonia-backup-${today()}.json`, JSON.stringify(S, null, 1), 'application/json'),
  reset: () => confirmModal('Start over?', 'This deletes all to-dos, events, lists, habits, books and journal entries on this iPad. It cannot be undone.', 'Delete everything', () => { S = DEFAULT(); save(); }),
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset); }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const fd = new FormData(f), text = (fd.get('text') || '').trim();
  if (!text) return;
  if (f.dataset.form === 'todo-add') { todosOn(f.dataset.k).push({ id: uid(), text, done: false }); }
  if (f.dataset.form === 'shop-add') {
    const cat = fd.get('cat');
    if (cat) S.shopping.push({ id: uid(), text, cat, done: false }); else addToShop([text]);
  }
  save();
  const again = $(`[data-form="${f.dataset.form}"] input[name=text]`);
  if (again) again.focus();
});

let jTimer;
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.input === 'journal-text' || el.dataset.input === 'journal-grateful') {
    const j = (S.journal[el.dataset.k] ||= {});
    j[el.dataset.input === 'journal-text' ? 'text' : 'grateful'] = el.value;
    clearTimeout(jTimer);
    const s = $('#jsaved'); if (s) s.textContent = 'Saving…';
    jTimer = setTimeout(() => { persist(); const s2 = $('#jsaved'); if (s2) s2.textContent = 'Saved'; }, 500);
  }
  if (el.dataset.set) {
    const num = ['waterGoal', 'sleepMin', 'sleepMax', 'readGoal'].includes(el.dataset.set);
    const v = num ? +el.value : el.value;
    if (num && !(v > 0)) return;
    S.settings[el.dataset.set] = v;
    persist();
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.input === 'import' && el.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data.settings || !data.todos) throw new Error();
        confirmModal('Restore backup?', 'This replaces everything currently in the planner with the backup.', 'Restore', () => {
          S = Object.assign(DEFAULT(), data); S.settings = Object.assign(DEFAULT().settings, data.settings); save(); toastMsg('Backup restored');
        });
      } catch { toastMsg('That file is not a Fittonia backup'); }
    };
    r.readAsText(el.files[0]);
  }
  if (el.dataset.set) render();
});

/* ================= Boot ================= */
let lastDay = today();
render();
checkPill();
let lastMin = nowHM();
setInterval(() => {
  if (today() !== lastDay) { lastDay = today(); UI.todoDate = today(); UI.journalDate = today(); render(); }
  const hm = nowHM();
  if (hm !== lastMin) {
    lastMin = hm;
    const busy = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (UI.view === 'today' && !busy && $('#modal').classList.contains('hidden')) render();
    else { const c = $('#clock'); if (c) c.textContent = hm; }
    checkPill();
  }
}, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (UI.view === 'today') render(); checkPill(); } });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
