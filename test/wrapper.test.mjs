import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function makeDoc({ styles = [], cipher = true } = {}) {
  return {
    readyState: 'complete',
    documentElement: {},
    querySelector(selector) {
      return selector === '.font-cxsecret' && cipher ? {} : null;
    },
    querySelectorAll(selector) {
      if (selector === 'style') return styles.map((textContent) => ({ textContent }));
      return [];
    },
    addEventListener() {},
  };
}

function run({ styles, cipher = true, result = { ok: true, mapped: 1 }, map = null }) {
  const calls = [];
  const timers = [];
  const doc = makeDoc({ styles, cipher });
  const page = {
    FontDecrypt: {
      cxDecode(target) {
        calls.push(target);
        if (map) target.__ppCipherCharMap = map;
        return result;
      },
    },
  };
  const context = vm.createContext({
    window: page,
    unsafeWindow: page,
    document: doc,
    MutationObserver: class {
      observe() {}
    },
    console,
    setTimeout(fn, ms) {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimeout() {},
  });
  vm.runInContext(source, context, { filename: 'src/main.js' });
  return { calls, timers, state: page.__CX_FONT_DECRYPT__, doc };
}

test('graded page with class-only cipher markers does not decode or retry', () => {
  const r = run({ styles: ['body { color: #333 }'] });
  assert.equal(r.calls.length, 0);
  assert.equal(r.timers.length, 0);
  assert.deepEqual({ ...r.state }, { ok: 0, failed: 0, mapped: 0 });
});

test('cipher node with inline font definition decodes', () => {
  const r = run({
    styles: ['.font-cxsecret { font-family: cipher; } @font-face { src: url(data:font/ttf;base64,AAAA) }'],
  });
  assert.equal(r.calls.length, 1);
  assert.equal(r.state.ok, 1);
  assert.equal(r.state.mapped, 1);
});

test('cipher node with split font definition decodes', () => {
  const r = run({
    styles: [
      '.font-cxsecret { font-family: cipher; }',
      '@font-face { src: url(data:font/ttf;base64,AAAA) }',
    ],
  });
  assert.equal(r.calls.length, 1);
});

test('unrelated base64 style does not trigger decode', () => {
  const r = run({ styles: ['.bg { background: url(data:image/png;base64,AAAA) }'] });
  assert.equal(r.calls.length, 0);
  assert.equal(r.timers.length, 0);
});

test('failed decode schedules a retry', () => {
  const r = run({
    styles: ['.font-cxsecret { font-family: cipher; }'],
    result: { ok: false, reason: 'no-base64' },
  });
  assert.equal(r.calls.length, 1);
  assert.equal(r.timers.length, 1);
  assert.equal(r.timers[0].ms, 400);
});

test('decoded document drops the cipher map so copied plaintext is not remapped', () => {
  const r = run({
    styles: ['.font-cxsecret { font-family: cipher; } @font-face { src: url(data:font/ttf;base64,AAAA) }'],
    map: { 0x54ea: 0x8fc7 },
  });
  assert.equal(r.state.ok, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(r.doc, '__ppCipherCharMap'), false);
});

test('failed decode also drops a partial cipher map', () => {
  const r = run({
    styles: ['.font-cxsecret { font-family: cipher; } @font-face { src: url(data:font/ttf;base64,AAAA) }'],
    result: { ok: false, reason: 'table-miss' },
    map: { 0x54ea: 0x8fc7 },
  });
  assert.equal(Object.prototype.hasOwnProperty.call(r.doc, '__ppCipherCharMap'), false);
});
