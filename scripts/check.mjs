import { readFile, access, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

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
const { tooltipShouldHide } = await import(pathToFileURL(join(root, 'dist/infernal.js')).href);
if (!tooltipShouldHide({ pointerOnCurrent: false, focusOnCurrent: false })) throw new Error('tooltip should hide after the pointer and focus both leave');
if (tooltipShouldHide({ pointerOnCurrent: true, focusOnCurrent: false })) throw new Error('tooltip should stay while the pointer is on its anchor');
if (tooltipShouldHide({ pointerOnCurrent: false, focusOnCurrent: true })) throw new Error('tooltip should stay while its anchor is focused');
for (const file of ['dist/infernal.css', 'dist/infernal.js', 'site/assets/infernal.css', 'site/assets/infernal.js', 'site/assets/v0.1.0/infernal.css']) await access(join(root, file));
console.log('Infernal UI build and page checks passed.');
