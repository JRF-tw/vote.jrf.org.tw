const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../assets/theme.js'), 'utf8');

function setup(saved, blocked = false) {
  const documentEvents = {}, windowEvents = {}, writes = [];
  const root = { dataset: {} };
  const attributes = {};
  const text = { textContent: '' };
  const button = { setAttribute(name, value) { attributes[name] = value; },
    querySelector() { return text; } };
  let mounted = false;
  const meta = { setAttribute(name, value) { this[name] = value; } };
  const context = vm.createContext({
    document: {
      documentElement: root,
      querySelector(selector) {
        return selector.startsWith('meta') ? meta : mounted ? button : null;
      },
      addEventListener(type, fn) { documentEvents[type] = fn; }
    },
    window: { addEventListener(type, fn) { windowEvents[type] = fn; } },
    localStorage: {
      getItem() { if (blocked) throw new Error('Storage blocked'); return saved; },
      setItem(key, value) { if (blocked) throw new Error('Storage blocked'); writes.push([key, value]); }
    }
  });
  vm.runInContext(source, context);
  return { root, meta, attributes, text, writes,
    mount() { mounted = true; documentEvents.DOMContentLoaded(); },
    click() { documentEvents.click({ target: { closest: () => button } }); },
    storage(key, newValue) { windowEvents.storage({ key, newValue }); },
    unrelatedClick() { documentEvents.click({ target: { closest: () => null } }); }
  };
}

test('first visit is light; a missing button in the head does not prevent initialization', () => {
  const app = setup(null);
  assert.equal(app.root.dataset.theme, 'light');
  app.mount();
  assert.equal(app.attributes['aria-pressed'], 'false');
  assert.equal(app.attributes['aria-label'], '切換至深色模式');
  assert.equal(app.writes.length, 0);
});

test('toggle updates theme, accessible label, browser color and persisted preference', () => {
  const app = setup(null);
  app.mount();
  app.click();
  assert.equal(app.root.dataset.theme, 'dark');
  assert.equal(app.attributes['aria-pressed'], 'true');
  assert.equal(app.attributes['aria-label'], '切換至淺色模式');
  assert.equal(app.text.textContent, '淺色模式');
  assert.equal(app.meta.content, '#111827');
  assert.deepEqual(app.writes.at(-1), ['jrf-color-theme', 'dark']);
  app.click();
  assert.equal(app.root.dataset.theme, 'light');
  assert.equal(app.meta.content, '#EEF2F0');
  assert.deepEqual(app.writes.at(-1), ['jrf-color-theme', 'light']);
});

test('saved dark preference is restored before the header mounts', () => {
  const app = setup('dark');
  assert.equal(app.root.dataset.theme, 'dark');
  app.mount();
  assert.equal(app.attributes['aria-pressed'], 'true');
});

test('invalid preferences fall back to light', () => {
  assert.equal(setup('invalid').root.dataset.theme, 'light');
});

test('theme switching still works when browser storage is blocked', () => {
  const app = setup(null, true);
  app.mount();
  app.click();
  assert.equal(app.root.dataset.theme, 'dark');
  app.click();
  assert.equal(app.root.dataset.theme, 'light');
});

test('only theme storage changes and theme button clicks change the theme', () => {
  const app = setup(null);
  app.mount();
  app.unrelatedClick();
  app.storage('jrf-review-2026', 'dark');
  assert.equal(app.root.dataset.theme, 'light');
  app.storage('jrf-color-theme', 'dark');
  assert.equal(app.root.dataset.theme, 'dark');
  app.storage(null, null);
  assert.equal(app.root.dataset.theme, 'light');
  assert.equal(app.writes.length, 0);
});
