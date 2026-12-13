const { afterEach } = require('node:test');

const originals = new Map();

function setBrowserGlobals(globals) {
  for (const [key, value] of Object.entries(globals)) {
    if (!originals.has(key)) originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
}

afterEach(() => {
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
  originals.clear();
});

module.exports = { setBrowserGlobals };
