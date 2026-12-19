import qrcode from 'qrcode-generator';
import './styles.css';
import { draw, feasibility, type Person } from './lib/draw';
import { decodeReveal, mailtoFor, revealUrl, tokenFromHash, type Reveal } from './lib/link';
import { cryptoRng, seededRng } from './lib/rng';
import { fingerprint, load, parseBulk, save, type State } from './lib/store';

/* ---------- tiny DOM helper: text is always set with textContent ---------- */

type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown> & { class?: string; on?: Record<string, (e: Event) => void> };

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on')
      for (const [ev, fn] of Object.entries(v as Record<string, EventListener>))
        el.addEventListener(ev, fn);
    else if (k === 'class') el.className = String(v);
    else if (k === 'value') (el as unknown as { value: string }).value = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(markup: string, cls = ''): SVGSVGElement {
  // Static, trusted markup only (icons below). Never pass user text here.
  const t = document.createElementNS(SVG_NS, 'svg');
  t.setAttribute('viewBox', '0 0 24 24');
  t.setAttribute('aria-hidden', 'true');
  t.setAttribute('fill', 'none');
  t.setAttribute('stroke', 'currentColor');
  t.setAttribute('stroke-width', '1.7');
  t.setAttribute('stroke-linecap', 'round');
  t.setAttribute('stroke-linejoin', 'round');
  if (cls) t.setAttribute('class', cls);
  t.innerHTML = markup;
  return t;
}

function mark(cls = ''): SVGSVGElement {
  const t = document.createElementNS(SVG_NS, 'svg');
  t.setAttribute('viewBox', '0 0 32 32');
  t.setAttribute('aria-hidden', 'true');
  if (cls) t.setAttribute('class', cls);
  t.innerHTML =
    '<g fill="currentColor"><circle cx="16" cy="8.5" r="2.1"/><circle cx="8.5" cy="21" r="2.1"/><circle cx="23.5" cy="21" r="2.1"/></g>' +
    '<path d="M16 8.5 L8.5 21 L23.5 21" stroke="currentColor" stroke-width="1.1" opacity="0.45" fill="none"/>';
  return t;
}

const I = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8S10.5 4 8 4a2 2 0 0 0 0 4h4zM12 8s1.5-4 4-4a2 2 0 0 1 0 4h-4z"/>',
};

/* ---------- theme ---------- */

const THEME_KEY = 'secret-santa:theme';
function currentTheme(): 'light' | 'dark' {
  const t = document.documentElement.dataset.theme;
  if (t === 'light' || t === 'dark') return t;
  return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function themeButton(): HTMLButtonElement {
  const btn = h('button', { class: 'icon-btn', type: 'button' });
  const paint = () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    btn.replaceChildren(svg(next === 'light' ? I.sun : I.moon));
    btn.setAttribute('aria-label', `Switch to ${next} theme`);
    btn.title = `Switch to ${next} theme`;
  };
  btn.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
    paint();
  });
  paint();
  return btn;
}

/* ---------- small utilities ---------- */

let toastTimer = 0;
function toast(msg: string): void {
  let el = document.querySelector<HTMLDivElement>('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 1800);
}

async function copy(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    // Clipboard API blocked (iframe, http): fall back to a selection copy.
    const ta = h('textarea', { class: 'sr-only' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? done : 'Copy blocked here. Long-press the link instead.');
  }
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0]?.toUpperCase() ?? '')
    .join('') || '?';

function formatDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
function daysUntil(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((new Date(`${iso}T12:00:00`).getTime() - today.getTime()) / 86_400_000);
}

function field(label: string, control: HTMLElement): HTMLLabelElement {
  return h('label', { class: 'field' }, h('span', {}, label), control);
}

/* ---------- organiser app ---------- */

const state: State = load();
const ui = { showMatches: false, editing: null as string | null };

function commit(): void {
  save(state);
  render();
}

function personById(id: string): Person | undefined {
  return state.people.find((p) => p.id === id);
}

function addPeople(
  list: { name: string; email?: string; household?: string; wishlist?: string }[],
): number {
  const names = new Set(state.people.map((p) => p.name.toLowerCase()));
  let added = 0;
  for (const p of list) {
    const name = p.name.trim().slice(0, 60);
    if (!name || names.has(name.toLowerCase())) continue;
    names.add(name.toLowerCase());
    state.people.push({
      id: uid(),
      name,
      email: p.email?.trim() ?? '',
      household: p.household?.trim() ?? '',
      wishlist: p.wishlist?.trim() ?? '',
    });
    added++;
  }
  return added;
}

function removePerson(id: string): void {
  state.people = state.people.filter((p) => p.id !== id);
  state.exclusions = state.exclusions.filter((e) => e.from !== id && e.to !== id);
  commit();
}

function revealFor(giverId: string): Reveal | null {
  const r = state.result;
  const g = personById(giverId);
  const rec = r && personById(r.assignment[giverId]);
  if (!g || !rec) return null;
  return {
    v: 1,
    e: state.event.name.trim() || 'Secret Santa',
    g: g.name,
    r: rec.name,
    w: rec.wishlist?.trim() || undefined,
    b: state.event.budget.trim() || undefined,
    d: state.event.date || undefined,
    n: state.event.note.trim() || undefined,
  };
}

function linkFor(giverId: string): string {
  const rv = revealFor(giverId);
  return rv ? revealUrl(location.href, rv) : '';
}

function emailBody(giver: Person, url: string): string {
  const ev = state.event.name.trim() || 'Secret Santa';
  const bits = [
    `Hi ${giver.name},`,
    '',
    `Names for ${ev} are drawn. Open your private link to see who you're buying for:`,
    url,
    '',
    state.event.budget ? `Budget: ${state.event.budget}` : '',
    state.event.date ? `Exchange: ${formatDate(state.event.date)}` : '',
    '',
    "The link is only for you, so please don't forward it.",
  ];
  return bits.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

function openQr(giver: Person): void {
  const url = linkFor(giver.id);
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const box = h('div', {
    class: 'qr',
    role: 'img',
    'aria-label': `QR code for ${giver.name}'s link`,
  });
  // createSvgTag output is generated by the library from the URL, not user HTML.
  box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  const dlg = h(
    'dialog',
    { 'aria-labelledby': 'qr-title' },
    h('h3', { id: 'qr-title' }, `${giver.name}'s link`),
    h('p', {}, 'Show this to them alone, or screenshot it and send it privately.'),
    box,
    h(
      'div',
      { class: 'row end' },
      h(
        'button',
        { class: 'btn sm', type: 'button', on: { click: () => copy(url, 'Link copied') } },
        svg(I.copy),
        'Copy link',
      ),
      h(
        'button',
        { class: 'btn sm primary', type: 'button', on: { click: () => dlg.close() } },
        'Done',
      ),
    ),
  );
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  document.body.append(dlg);
  dlg.showModal();
}

function stepHead(no: string, title: string, aside?: string): HTMLElement {
  return h(
    'div',
    { class: 'step-head' },
    h('span', { class: 'step-no' }, no),
    h('h2', {}, title),
    aside ? h('span', { class: 'aside' }, aside) : null,
  );
}

function eventStep(): HTMLElement {
  const bind = (key: keyof State['event']) => ({
    input: (e: Event) => {
      state.event[key] = (e.target as HTMLInputElement).value;
      save(state);
    },
  });
  return h(
    'section',
    { class: 'step', 'aria-labelledby': 's1' },
    stepHead('01', 'The exchange'),
    h(
      'div',
      { class: 'grid three' },
      field(
        'name',
        h('input', {
          class: 'input',
          id: 's1',
          value: state.event.name,
          maxLength: 120,
          placeholder: 'Family Christmas 2026',
          on: bind('name'),
        }),
      ),
      field(
        'date',
        h('input', {
          class: 'input',
          type: 'date',
          value: state.event.date,
          on: { ...bind('date'), change: bind('date').input },
        }),
      ),
      field(
        'budget',
        h('input', {
          class: 'input',
          value: state.event.budget,
          maxLength: 40,
          placeholder: '€30',
          on: bind('budget'),
        }),
      ),
    ),
    h(
      'div',
      { class: 'grid', style: 'margin-top:12px' },
      field(
        'note to everyone (optional)',
        h('textarea', {
          class: 'input',
          rows: 2,
          maxLength: 600,
          placeholder: 'Wrap it, no gift cards, dinner at 7.',
          value: state.event.note,
          on: bind('note'),
        }),
      ),
    ),
  );
}

function personEditor(p: Person | null): HTMLElement {
  const name = h('input', {
    class: 'input',
    required: true,
    maxLength: 60,
    placeholder: 'Name',
    value: p?.name ?? '',
    autocomplete: 'off',
  });
  const email = h('input', {
    class: 'input',
    type: 'email',
    maxLength: 200,
    placeholder: 'name@example.com',
    value: p?.email ?? '',
    autocomplete: 'off',
  });
  const household = h('input', {
    class: 'input',
    maxLength: 60,
    placeholder: 'e.g. Martins',
    value: p?.household ?? '',
    list: 'households',
    autocomplete: 'off',
  });
  const wishlist = h('textarea', {
    class: 'input',
    rows: 2,
    maxLength: 600,
    placeholder: 'Books, anything green, no candles',
    value: p?.wishlist ?? '',
  });
  const bulk = h('textarea', {
    class: 'input',
    rows: 4,
    placeholder: 'Ana <ana@example.com>\nBen, ben@example.com\nCy',
  });

  const submit = (e: Event) => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) {
      name.focus();
      return;
    }
    const clash = state.people.find(
      (x) => x.name.toLowerCase() === n.toLowerCase() && x.id !== p?.id,
    );
    if (clash) {
      toast(`${n} is already on the list`);
      name.focus();
      return;
    }
    if (p) {
      Object.assign(p, {
        name: n,
        email: email.value.trim(),
        household: household.value.trim(),
        wishlist: wishlist.value.trim(),
      });
      ui.editing = null;
    } else {
      addPeople([
        { name: n, email: email.value, household: household.value, wishlist: wishlist.value },
      ]);
    }
    commit();
    if (!p) document.querySelector<HTMLInputElement>('#add-name')?.focus();
  };

  if (!p) name.id = 'add-name';
  const households = [
    ...new Set(state.people.map((x) => x.household?.trim()).filter(Boolean)),
  ] as string[];

  const extra = h(
    'div',
    { class: 'grid two' },
    field('email (optional, for drafts)', email),
    field('household: never draw each other', household),
  );
  const form = h(
    'form',
    { class: 'add-form', on: { submit } },
    h('datalist', { id: 'households' }, ...households.map((x) => h('option', { value: x }))),
    h(
      'div',
      { class: 'row', style: 'gap:10px;flex-wrap:nowrap' },
      h(
        'label',
        { class: 'field', style: 'flex:1' },
        h('span', { class: 'sr-only' }, 'Name'),
        name,
      ),
      h(
        'button',
        { class: 'btn primary', type: 'submit' },
        p ? 'Save' : svg(I.plus),
        p ? null : 'Add',
      ),
    ),
    p
      ? h(
          'div',
          { class: 'grid' },
          extra,
          field('their wishlist', wishlist),
          h(
            'div',
            { class: 'row end' },
            h(
              'button',
              {
                class: 'btn ghost',
                type: 'button',
                on: {
                  click: () => {
                    ui.editing = null;
                    render();
                  },
                },
              },
              'Cancel',
            ),
          ),
        )
      : h(
          'details',
          { class: 'more' },
          h('summary', {}, 'email, household, wishlist'),
          h('div', { class: 'grid' }, extra, field('their wishlist', wishlist)),
        ),
  );
  if (!p) {
    form.append(
      h(
        'details',
        { class: 'more' },
        h('summary', {}, 'paste a list'),
        h(
          'div',
          { class: 'grid' },
          field('one person per line', bulk),
          h(
            'div',
            { class: 'row end' },
            h(
              'button',
              {
                class: 'btn sm',
                type: 'button',
                on: {
                  click: () => {
                    const n = addPeople(parseBulk(bulk.value));
                    toast(n ? `Added ${n} ${n === 1 ? 'person' : 'people'}` : 'Nobody new to add');
                    commit();
                  },
                },
              },
              'Add all',
            ),
          ),
        ),
      ),
    );
  }
  return form;
}

function peopleStep(blocked: Set<string>): HTMLElement {
  const list = state.people.map((p) => {
    if (ui.editing === p.id) return h('li', { class: 'person editing' }, personEditor(p));
    const meta = h(
      'div',
      { class: 'meta' },
      p.household ? h('span', { class: 'tag' }, p.household) : null,
      p.email ? h('span', {}, p.email) : null,
      p.wishlist
        ? h(
            'span',
            {},
            `wishes: ${p.wishlist.length > 60 ? p.wishlist.slice(0, 60) + '…' : p.wishlist}`,
          )
        : null,
    );
    return h(
      'li',
      { class: `person${blocked.has(p.id) ? ' blocked' : ''}` },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials(p.name)),
      h(
        'div',
        { class: 'who' },
        h('div', { class: 'name' }, p.name),
        meta.childNodes.length ? meta : null,
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            class: 'btn ghost sm',
            type: 'button',
            'aria-label': `Edit ${p.name}`,
            title: 'Edit',
            on: {
              click: () => {
                ui.editing = p.id;
                render();
              },
            },
          },
          svg(I.edit),
        ),
        h(
          'button',
          {
            class: 'btn ghost sm',
            type: 'button',
            'aria-label': `Remove ${p.name}`,
            title: 'Remove',
            on: { click: () => removePerson(p.id) },
          },
          svg(I.trash),
        ),
      ),
    );
  });
  return h(
    'section',
    { class: 'step', 'aria-labelledby': 's2' },
    stepHead('02', 'People', state.people.length ? `${state.people.length} in the hat` : undefined),
    h('h2', { id: 's2', class: 'sr-only' }, 'People'),
    personEditor(null),
    state.people.length
      ? h('ul', { class: 'people' }, ...list)
      : h(
          'div',
          { class: 'empty' },
          'Nobody yet. Add at least three for a draw worth keeping secret.',
        ),
  );
}

function rulesStep(feas: ReturnType<typeof feasibility>): HTMLElement {
  const opts = () => [
    h('option', { value: '' }, 'Choose…'),
    ...state.people.map((p) => h('option', { value: p.id }, p.name)),
  ];
  const from = h('select', { class: 'select' }, ...opts());
  const to = h('select', { class: 'select' }, ...opts());
  const add = (e: Event) => {
    e.preventDefault();
    if (!from.value || !to.value) {
      toast('Pick both people');
      return;
    }
    if (from.value === to.value) {
      toast('Nobody draws themselves anyway');
      return;
    }
    if (state.exclusions.some((x) => x.from === from.value && x.to === to.value)) {
      toast('That rule already exists');
      return;
    }
    state.exclusions.push({ from: from.value, to: to.value });
    commit();
  };
  const households = new Map<string, string[]>();
  for (const p of state.people) {
    const key = p.household?.trim().toLowerCase();
    if (key) households.set(key, [...(households.get(key) ?? []), p.name]);
  }
  const houseChips = [...households.values()]
    .filter((v) => v.length > 1)
    .map((names) =>
      h(
        'span',
        { class: 'chip', style: 'padding-right:12px' },
        h('b', {}, names.join(' · ')),
        'same household',
      ),
    );
  const chips = state.exclusions.map((x, i) => {
    const a = personById(x.from)?.name ?? '?',
      b = personById(x.to)?.name ?? '?';
    return h(
      'span',
      { class: 'chip' },
      h('b', {}, a),
      "can't draw",
      h('b', {}, b),
      h(
        'button',
        {
          class: 'x',
          type: 'button',
          'aria-label': `Remove rule: ${a} can't draw ${b}`,
          on: {
            click: () => {
              state.exclusions.splice(i, 1);
              commit();
            },
          },
        },
        svg(I.x),
      ),
    );
  });
  const count = state.people.length;
  return h(
    'section',
    { class: 'step', 'aria-labelledby': 's3' },
    stepHead('03', 'Rules'),
    h('h2', { id: 's3', class: 'sr-only' }, 'Rules'),
    h(
      'p',
      { class: 'hint' },
      "Nobody draws themselves, and people in the same household never draw each other. Add one-way rules for anything else, like last year's match.",
    ),
    h(
      'form',
      { class: 'rule-form', on: { submit: add } },
      field('giver', from),
      h('span', { class: 'arrow', 'aria-hidden': 'true' }, "can't draw →"),
      field('receiver', to),
      h('button', { class: 'btn', type: 'submit', disabled: count < 2 }, svg(I.plus), 'Add rule'),
    ),
    houseChips.length || chips.length
      ? h('div', { class: 'chips' }, ...houseChips, ...chips)
      : null,
    count >= 2
      ? h(
          'div',
          { class: `status${feas.ok ? '' : ' bad'}`, role: 'status' },
          h('span', { class: 'dot' }),
          h('span', {}, feas.ok ? `A valid draw exists for all ${count}.` : feas.reason),
        )
      : null,
  );
}

function drawStep(feas: ReturnType<typeof feasibility>): HTMLElement {
  const seed = h('input', {
    class: 'input',
    value: state.seed,
    maxLength: 80,
    placeholder: 'Leave empty for a fresh random draw',
    autocomplete: 'off',
    on: {
      input: (e: Event) => {
        state.seed = (e.target as HTMLInputElement).value;
        save(state);
      },
    },
  });
  const doDraw = () => {
    const s = state.seed.trim();
    const res = draw(state.people, state.exclusions, s ? seededRng(s) : cryptoRng());
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    state.result = {
      assignment: res.assignment,
      method: res.method,
      seed: s,
      fingerprint: fingerprint(state),
      at: Date.now(),
    };
    ui.showMatches = false;
    commit();
    document.querySelector('#results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Names drawn');
  };
  const r = state.result;
  const stale = r && r.fingerprint !== fingerprint(state);
  const ready = state.people.length >= 2 && feas.ok;

  const section = h(
    'section',
    { class: 'step', 'aria-labelledby': 's4' },
    stepHead('04', 'Draw'),
    h('h2', { id: 's4', class: 'sr-only' }, 'Draw'),
    h(
      'div',
      { class: 'draw-row' },
      field('seed (optional, same seed + same people = same draw)', seed),
      h(
        'button',
        { class: 'btn primary big', type: 'button', disabled: !ready, on: { click: doDraw } },
        svg(I.dice),
        r ? 'Draw again' : 'Draw names',
      ),
    ),
  );
  if (stale)
    section.append(
      h(
        'p',
        { class: 'notice', role: 'status' },
        'People or rules changed since this draw. Draw again before sending links.',
      ),
    );
  if (r && !stale) section.append(resultsPanel());
  return section;
}

function resultsPanel(): HTMLElement {
  const r = state.result!;
  const rows = state.people.map((g) => {
    const rec = personById(r.assignment[g.id])!;
    const url = linkFor(g.id);
    return h(
      'li',
      { class: 'result' },
      h(
        'div',
        {},
        h('div', { class: 'giver' }, g.name),
        h(
          'div',
          { class: 'match' },
          'buys for ',
          ui.showMatches
            ? h('b', {}, rec.name)
            : h('span', { class: 'hidden', 'aria-label': 'hidden' }, '••••••'),
        ),
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            class: 'btn ghost sm',
            type: 'button',
            on: { click: () => copy(url, `${g.name}'s link copied`) },
          },
          svg(I.link),
          'Copy link',
        ),
        h(
          'button',
          { class: 'btn ghost sm', type: 'button', on: { click: () => openQr(g) } },
          svg(I.qr),
          'QR',
        ),
        g.email
          ? h(
              'a',
              {
                class: 'btn ghost sm',
                href: mailtoFor(
                  g.email,
                  `Your Secret Santa: ${state.event.name.trim() || 'names are drawn'}`,
                  emailBody(g, url),
                ),
              },
              svg(I.mail),
              'Email',
            )
          : null,
      ),
    );
  });
  const allLinks = () => state.people.map((g) => `${g.name}: ${linkFor(g.id)}`).join('\n');
  const when = new Date(r.at).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return h(
    'div',
    { class: 'results', id: 'results' },
    h(
      'div',
      { class: 'results-head' },
      h(
        'span',
        { class: 'stamp' },
        `drawn ${when}${r.seed ? ` · seed “${r.seed}”` : ''}${r.method === 'search' ? ' · tight rules: searched' : ''}`,
      ),
      h(
        'div',
        { class: 'row', style: 'gap:4px' },
        h(
          'button',
          {
            class: 'btn ghost sm',
            type: 'button',
            'aria-pressed': String(ui.showMatches),
            on: {
              click: () => {
                ui.showMatches = !ui.showMatches;
                render();
              },
            },
          },
          svg(ui.showMatches ? I.eyeOff : I.eye),
          ui.showMatches ? 'Hide matches' : 'Peek',
        ),
        h(
          'button',
          {
            class: 'btn sm',
            type: 'button',
            on: { click: () => copy(allLinks(), 'All links copied') },
          },
          svg(I.copy),
          'Copy all links',
        ),
      ),
    ),
    h('ol', {}, ...rows),
    h(
      'p',
      { class: 'fine', style: 'padding:0 16px 16px' },
      'Each link opens a page that shows one person their match and nothing else. The match is scrambled into the part of the link after #, which never reaches a server. Scrambled, not encrypted: someone who decodes a link on purpose can read it. Sending a link to the wrong person spoils one match, not the draw.',
    ),
  );
}

function render(): void {
  const app = document.getElementById('app')!;
  const feas = feasibility(state.people, state.exclusions);
  const blocked = new Set(feas.ok ? [] : feas.blocked);
  const focusId = document.activeElement?.id;

  const snow = h('div', { class: 'snow', 'aria-hidden': 'true' });
  for (let i = 0; i < 14; i++) {
    snow.append(
      h('i', {
        style: `left:${(i * 37) % 100}%;animation-duration:${7 + (i % 5) * 1.7}s;animation-delay:${-(i * 1.3)}s;width:${2 + (i % 3)}px;height:${2 + (i % 3)}px`,
      }),
    );
  }

  app.replaceChildren(
    h(
      'div',
      { class: 'wrap' },
      h(
        'header',
        { class: 'bar' },
        h('a', { class: 'brand', href: location.pathname }, mark(), 'secret santa'),
        themeButton(),
      ),
      h(
        'section',
        { class: 'hero' },
        snow,
        h('span', { class: 'kicker' }, 'draw · share · nobody peeks'),
        h('h1', {}, 'Names in a hat, ', h('em', {}, 'minus the hat.')),
        h(
          'p',
          {},
          "Add everyone, set who shouldn't draw whom, then send each person a private link that shows only their match. It runs in your browser: no accounts, no server, no Gmail password.",
        ),
        h(
          'div',
          { class: 'facts' },
          h('span', {}, 'households + one-way rules'),
          h('span', {}, 'fair, checked draw'),
          h('span', {}, 'link, QR or email draft'),
        ),
      ),
      eventStep(),
      peopleStep(blocked),
      rulesStep(feas),
      drawStep(feas),
      h(
        'footer',
        { class: 'foot' },
        h('span', {}, 'Saved in this browser only.'),
        h(
          'span',
          {},
          h('a', { href: 'https://github.com/guilyx/secret-santa' }, 'source'),
          ' · MIT',
        ),
      ),
    ),
  );
  if (focusId) document.getElementById(focusId)?.focus();
}

/* ---------- reveal page ---------- */

function renderReveal(rv: Reveal | null): void {
  const app = document.getElementById('app')!;
  const home = location.pathname + location.search;
  if (!rv) {
    app.replaceChildren(
      h(
        'div',
        { class: 'wrap reveal-page' },
        h(
          'header',
          { class: 'bar' },
          h('a', { class: 'brand', href: home }, mark(), 'secret santa'),
          themeButton(),
        ),
        h(
          'main',
          {},
          h(
            'div',
            { class: 'card' },
            mark('mark'),
            h('h1', {}, 'This link looks broken'),
            h(
              'p',
              { style: 'color:var(--muted)' },
              'Part of it may have been cut off when it was copied. Ask your organiser to send it again.',
            ),
          ),
        ),
        h('footer', { class: 'foot' }, h('a', { href: home }, 'Organise your own')),
      ),
    );
    return;
  }
  document.title = `${rv.e} · Secret Santa`;
  const burst = h('div', { class: 'burst', 'aria-hidden': 'true' });
  const box = h(
    'div',
    { class: 'giftee sealed' },
    h('div', { class: 'label' }, "you're buying a gift for"),
    h('div', { class: 'who', 'aria-hidden': 'true' }, rv.r),
  );
  const openBtn = h(
    'button',
    { class: 'btn primary open-btn', type: 'button' },
    svg(I.gift),
    'Reveal',
  );
  openBtn.addEventListener('click', () => {
    box.classList.remove('sealed');
    box.querySelector('.who')!.removeAttribute('aria-hidden');
    openBtn.remove();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2,
          d = 90 + (i % 3) * 40;
        burst.append(
          h('i', {
            style: `--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;animation-delay:${(i % 4) * 30}ms`,
          }),
        );
      }
    }
    (box.querySelector('.who') as HTMLElement).setAttribute('tabindex', '-1');
    (box.querySelector('.who') as HTMLElement).focus();
  });
  box.append(openBtn);

  const details: HTMLElement[] = [];
  if (rv.b)
    details.push(
      h(
        'div',
        { class: 'detail' },
        h('div', { class: 'k' }, 'budget'),
        h('div', { class: 'v' }, rv.b),
      ),
    );
  if (rv.d) {
    const n = daysUntil(rv.d);
    const rel =
      n === null
        ? ''
        : n > 1
          ? `in ${n} days`
          : n === 1
            ? 'tomorrow'
            : n === 0
              ? 'today'
              : 'passed';
    details.push(
      h(
        'div',
        { class: `detail${rv.b ? '' : ' wide'}` },
        h('div', { class: 'k' }, 'exchange'),
        h(
          'div',
          { class: 'v' },
          formatDate(rv.d),
          rel ? h('br') : null,
          rel ? h('small', {}, rel) : null,
        ),
      ),
    );
  }
  if (rv.w)
    details.push(
      h(
        'div',
        { class: 'detail wide' },
        h('div', { class: 'k' }, `${rv.r}'s wishlist`),
        h('div', { class: 'v' }, rv.w),
      ),
    );
  if (rv.n)
    details.push(
      h(
        'div',
        { class: 'detail wide' },
        h('div', { class: 'k' }, 'from the organiser'),
        h('div', { class: 'v' }, rv.n),
      ),
    );

  app.replaceChildren(
    h(
      'div',
      { class: 'wrap reveal-page' },
      h(
        'header',
        { class: 'bar' },
        h('a', { class: 'brand', href: home }, mark(), 'secret santa'),
        themeButton(),
      ),
      h(
        'main',
        {},
        h(
          'article',
          { class: 'card' },
          burst,
          mark('mark'),
          h('div', { class: 'hello' }, rv.e),
          h('h1', {}, `Hi ${rv.g}.`),
          box,
          details.length ? h('div', { class: 'details' }, ...details) : null,
        ),
      ),
      h(
        'footer',
        { class: 'foot' },
        h('span', {}, 'This link is just for you. Keep it to yourself.'),
        h('a', { href: home }, 'Organise your own'),
      ),
    ),
  );
}

/* ---------- boot ---------- */

function route(): void {
  document.querySelector('.toast')?.classList.remove('show');
  const token = tokenFromHash(location.hash);
  if (token !== null || location.hash.startsWith('#r='))
    renderReveal(token ? decodeReveal(token) : null);
  else render();
}
window.addEventListener('hashchange', route);
route();
