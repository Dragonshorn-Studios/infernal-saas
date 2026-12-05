import { readFile, access, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { checkBehaviors } from './behavior.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const build = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, encoding: 'utf8' });
if (build.status !== 0) throw new Error(build.stderr || build.stdout || 'Build failed');
for (const page of ['index.html', 'rail.html', 'desk.html', 'maomao/index.html', 'maomao/screen.html', 'sumomo/index.html', 'sumomo/screen.html']) {
  const html = await readFile(join(root, 'site', page), 'utf8');
  for (const source of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(source[1]);
  for (const source of html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)) {
    const dir = await mkdtemp(join(tmpdir(), 'infernal-module-'));
    const file = join(dir, 'mod.mjs');
    await writeFile(file, source[1]);
    const parsed = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    await rm(dir, { recursive: true, force: true });
    if (parsed.status !== 0) throw new Error(`Module script in ${page} failed to parse\n${parsed.stderr}`);
  }
  if (html.includes('="/infernal.css"') || html.includes('="/screens.css"')) throw new Error(`Unrewritten asset in ${page}`);
  if (/from ['"]\/infernal\.js['"]/.test(html)) throw new Error(`Unrewritten module import in ${page}`);
  if (html.includes('type="module"') && !html.includes('/assets/infernal.js')) throw new Error(`Module import was not rewritten in ${page}`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i);
  if (duplicate) throw new Error(`Duplicate id ${duplicate} in ${page}`);
}
const css = await readFile(join(root, 'dist/infernal.css'), 'utf8');
const flat = css.replace(/\s+/g, '');
if (flat.includes('data-if-tooltips')) throw new Error('tooltip suppression must be per anchor, not a page-global flag');
if (!flat.includes('data-if-tooltip-live')) throw new Error('missing per-anchor tooltip suppression');
function withoutMedia(source) {
  let out = '';
  let index = 0;
  while (index < source.length) {
    if (source.startsWith('@media', index)) {
      const open = source.indexOf('{', index);
      let depth = 1;
      let cursor = open + 1;
      while (cursor < source.length && depth) {
        if (source[cursor] === '{') depth += 1;
        else if (source[cursor] === '}') depth -= 1;
        cursor += 1;
      }
      index = cursor;
    } else {
      out += source[index];
      index += 1;
    }
  }
  return out;
}
const unscoped = withoutMedia(css).replace(/\s+/g, '');
const light = css.match(/\[data-if-theme="light"\]\s*\{([^}]*)\}/);
if (!light) throw new Error('missing light theme block');
for (const token of ['--if-code-bg', '--if-log-fg', '--if-diff-add-fg', '--if-diff-remove-fg', '--if-diff-meta-fg']) {
  if (!light[1].includes(token)) throw new Error(`light theme missing ${token}`);
}
for (const selector of ['.if-log', '.if-code', '.if-diff']) {
  const body = css.match(new RegExp(`${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  if (!body.includes('var(--if-')) throw new Error(`${selector} must read theme tokens`);
  if (/#[0-9a-fA-F]{3,8}/.test(body)) throw new Error(`${selector} still hardcodes a color`);
}
const menu = unscoped.match(/\.if-rail-account__menu\{([^}]*)\}/)?.[1] ?? '';
if (!menu.includes('position:absolute')) throw new Error('account menu must sit against its trigger before script places it');
if (!flat.includes('.if-rail-account__menu[data-if-placed]')) throw new Error('placed account menus are not positioned from the trigger');
if (!unscoped.includes('.if-rail--row{') || !unscoped.includes('.if-rail-layout:has(.if-rail--row)')) throw new Error('a horizontal rail must be styled outside the phone layout');
await checkBehaviors(join(root, 'dist/infernal.js'));
for (const file of ['dist/infernal.css', 'dist/infernal.js', 'site/assets/infernal.css', 'site/assets/infernal.js', 'site/assets/v0.1.0/infernal.css']) await access(join(root, file));
console.log('Infernal UI build and page checks passed.');
