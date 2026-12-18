import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const main = readFileSync(path.join(root, 'src', 'main.js'), 'utf8');

test('构建可重复，元数据与版本一致', () => {
  const a = build();
  const b = build();
  assert.equal(a.code, b.code);
  assert.match(a.code, new RegExp(`^// @version\\s+${pkg.version.replace(/\./g, '\\.')}$`, 'm'));
  assert.match(a.code, /^\/\/ @match\s+\*:\/\/\*\.chaoxing\.com\/\*$/m);
  assert.match(a.code, /^\/\/ @grant\s+none$/m);
  assert.match(a.code, /^\/\/ @run-at\s+document-start$/m);
  assert.match(a.code, /^\/\/ @license\s+MIT$/m);
  const iconMatch = a.code.match(/^\/\/ @icon\s+data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)$/m);
  assert.ok(iconMatch);
  assert.equal(Buffer.from(iconMatch[1], 'base64').toString('utf8'), readFileSync(path.join(root, 'assets', 'icon.svg'), 'utf8'));
  assert.match(a.code, /^\/\/ @description:en\s+\S+/m);
  assert.equal((a.code.match(/==UserScript==/g) || []).length, 1);
  const meta = a.code.slice(0, a.code.indexOf('// ==/UserScript=='));
  assert.doesNotMatch(meta, /@require\b|@resource\b/);
});

test('内置库与许可证齐全', () => {
  const out = build();
  assert.ok(existsSync(path.join(root, 'assets', 'icon.svg')));
  const license = readFileSync(path.join(root, 'vendor', 'LICENSE-pp-font-decrypt.txt'), 'utf8');
  assert.match(license, /MIT License/);
  const projectLicense = readFileSync(path.join(root, 'LICENSE'), 'utf8');
  assert.match(projectLicense, /MIT License/);
  assert.match(projectLicense, /Copyright \(c\) 2026 qzhengpyuan/);
  assert.ok(out.code.includes(out.libHash));
  assert.match(out.code, /FontDecrypt/);
  assert.ok(existsSync(path.join(root, 'vendor', 'pp-font-decrypt-1.2.0.js')));
});

test('包装层不发起网络请求、不依赖远端资源', () => {
  assert.doesNotMatch(main, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts)\b/);
  assert.doesNotMatch(main, /https?:\/\//);
  assert.match(main, /\.font-cxsecret/);
  assert.match(main, /FD\.cxDecode/);
  assert.match(main, /MutationObserver/);
});
