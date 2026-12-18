import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_VERSION = '1.2.0';

export function build() {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const libPath = path.join(root, 'vendor', `pp-font-decrypt-${LIB_VERSION}.js`);
  const libRaw = readFileSync(libPath, 'utf8');
  const lib = libRaw.replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\r?\n?/, '');
  if (lib.includes('==UserScript==')) throw new Error('vendor still contains userscript metadata');
  const libHash = createHash('sha256').update(libRaw).digest('hex');
  const main = readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  const iconSvg = readFileSync(path.join(root, 'assets', 'icon.svg'));
  const iconUrl = `data:image/svg+xml;base64,${iconSvg.toString('base64')}`;
  const header = [
    '// ==UserScript==',
    '// @name         学习通字体解密',
    '// @name:en      Chaoxing Font Decrypt',
    '// @namespace    https://github.com/qzhengpyuan/chaoxing-font-decrypt',
    `// @version      ${pkg.version}`,
    '// @description  还原学习通作业、章节测验、考试中被混淆字体的题目文字，复制得到正确原文',
    '// @description:en  Restore obfuscated question text on Chaoxing homework, chapter quizzes, and exams so copied text is the original.',
    '// @author       qzhengpyuan',
    '// @license      MIT',
    `// @icon         ${iconUrl}`,
    '// @match        *://*.chaoxing.com/*',
    '// @grant        none',
    '// @run-at       document-start',
    '// ==/UserScript==',
    ''
  ].join('\n');
  const banner = [
    '/*!',
    ' * 内置字体解密库：pp-font-decrypt 1.2.0（MIT）',
    ' * 作者：piaopiaosir（雨课堂部分：topjohncian）',
    ' * 源码：https://github.com/piaopiaosir/pp-font-decrypt',
    ` * 原始文件 SHA-256：${libHash}`,
    ' * 许可证全文见仓库 vendor/LICENSE-pp-font-decrypt.txt',
    ' */',
    ''
  ].join('\n');
  const code = header + '\n' + banner + lib + '\n' + main;
  const outPath = path.join(root, 'dist', 'chaoxing-font-decrypt.user.js');
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, code);
  return { outPath, code, libHash };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = build();
  console.log(`built ${path.relative(root, result.outPath)} (${Buffer.byteLength(result.code)} bytes)`);
}
