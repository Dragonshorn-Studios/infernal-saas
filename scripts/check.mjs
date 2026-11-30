import { readFile, access, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { checkBehaviors } from './behavior.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const build = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, encoding: 'utf8' });
if (build.status !== 0) throw new Error(build.stderr || build.stdout || 'Build failed');
for (const page of ['index.html', 'rail.html', 'maomao/index.html', 'maomao/screen.html', 'sumomo/index.html', 'sumomo/screen.html']) {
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
if (css.includes('data-if-tooltips')) throw new Error('tooltip suppression must be per anchor, not a page-global flag');
if (!css.includes('data-if-tooltip-live')) throw new Error('missing per-anchor tooltip suppression');
const light = css.match(/\[data-if-theme="light"\] \{([\s\S]*?)\}/);
if (!light) throw new Error('missing light theme block');
for (const token of ['--if-code-bg', '--if-log-fg', '--if-diff-add-fg', '--if-diff-remove-fg', '--if-diff-meta-fg']) {
  if (!light[1].includes(token)) throw new Error(`light theme missing ${token}`);
}
for (const selector of ['.if-log', '.if-code', '.if-diff']) {
  const body = css.match(new RegExp(`${selector.replace('.', '\\.')}\\{([^}]*)\\}`))?.[1] ?? '';
  if (!body.includes('var(--if-')) throw new Error(`${selector} must read theme tokens`);
  if (/#[0-9a-fA-F]{3,8}/.test(body)) throw new Error(`${selector} still hardcodes a color`);
}
const menu = css.match(/\.if-rail-account__menu\{([^}]*)\}/)?.[1] ?? '';
if (!menu.includes('position:absolute')) throw new Error('account menu must sit against its trigger before script places it');
if (menu.includes('bottom:12px')) throw new Error('account menu is still pinned to the viewport corner');
if (!css.includes('.if-rail-account__menu[data-if-placed]')) throw new Error('placed account menus are not positioned from the trigger');
const phone = css.indexOf('@media(max-width:720px)');
const row = css.indexOf('.if-rail--row{');
if (row === -1 || row < phone) throw new Error('.if-rail--row must apply at every width, after the phone layout');
if (!css.includes('.if-rail-layout:has(.if-rail--row){grid-template-columns:minmax(0,1fr)')) throw new Error('a horizontal rail must stack the layout instead of staying in a side column');
await checkBehaviors(join(root, 'dist/infernal.js'));
for (const file of ['dist/infernal.css', 'dist/infernal.js', 'site/assets/infernal.css', 'site/assets/infernal.js', 'site/assets/v0.1.0/infernal.css']) await access(join(root, file));
console.log('Infernal UI build and page checks passed.');
