import { Window } from 'happy-dom';
import { pathToFileURL } from 'node:url';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function install(window) {
  const timers = [];
  let now = 0;
  let seq = 0;
  window.setTimeout = (fn, ms = 0) => {
    const id = ++seq;
    timers.push({ id, fn, at: now + Number(ms) });
    return id;
  };
  window.clearTimeout = (id) => {
    const index = timers.findIndex((timer) => timer.id === id);
    if (index !== -1) timers.splice(index, 1);
  };
  window.advance = (ms) => {
    now += ms;
    for (;;) {
      const due = timers.filter((timer) => timer.at <= now).sort((a, b) => a.at - b.at || a.id - b.id);
      if (!due.length) break;
      const next = due[0];
      timers.splice(timers.indexOf(next), 1);
      next.fn();
    }
  };
  for (const name of ['Element', 'Node', 'HTMLElement', 'HTMLDialogElement', 'HTMLDetailsElement']) {
    globalThis[name] = window[name];
  }
  globalThis.window = window;
  globalThis.document = window.document;
  Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get() { return Number(this.getAttribute('data-w') || 120); },
  });
  Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() { return Number(this.getAttribute('data-h') || 32); },
  });
  Object.defineProperty(window.document.documentElement, 'clientWidth', { configurable: true, get: () => 800 });
  Object.defineProperty(window.document.documentElement, 'clientHeight', { configurable: true, get: () => 800 });
}

function rect(element, box) {
  element.getBoundingClientRect = () => ({ x: box.left, y: box.top, width: box.width, height: box.height, ...box, toJSON() { return box; } });
}

/** DOM behavior for the rail account menu and tooltips. */
export async function checkBehaviors(modulePath) {
  const railWindow = new Window({ url: 'http://localhost/', width: 800, height: 800 });
  install(railWindow);
  const { bindRailAccount } = await import(pathToFileURL(modulePath).href);
  const { document } = railWindow;
  document.body.innerHTML = `
    <div class="if-rail">
      <details class="if-rail-account" id="one"><summary id="one-trigger">R</summary><div class="if-popover if-rail-account__menu" data-w="220" data-h="100"><button type="button">Log out</button></div></details>
      <details class="if-rail-account" id="two"><summary id="two-trigger">K</summary><div class="if-popover if-rail-account__menu" data-w="220" data-h="100"><button type="button">Log out</button></div></details>
      <span class="if-rail__avatar"><img id="broken" alt="" src="broken.png"></span>
    </div>
    <dialog id="account-dialog"><details class="if-rail-account" id="in-dialog"><summary id="dialog-trigger">D</summary><div class="if-popover if-rail-account__menu" data-w="220" data-h="100">In dialog</div></details></dialog>`;
  rect(document.getElementById('one-trigger'), { left: 8, top: 360, right: 48, bottom: 400, width: 40, height: 40 });
  rect(document.getElementById('dialog-trigger'), { left: 20, top: 200, right: 60, bottom: 240, width: 40, height: 40 });
  const broken = document.getElementById('broken');
  Object.defineProperty(broken, 'naturalWidth', { configurable: true, get: () => 0 });
  const releaseAccount = bindRailAccount(document);
  assert(broken?.isConnected && broken.style.display === 'none', 'a broken avatar image is hidden so the initials show');

  const one = document.getElementById('one');
  one.open = true;
  const pop = document.querySelector('#one .if-rail-account__menu') || [...document.body.children].find((node) => node.classList?.contains('if-rail-account__menu'));
  assert(one.open, 'opening the account control leaves it open');
  assert(pop?.dataset.ifPlaced === 'true', 'an open account menu is placed against its trigger');
  assert(pop.parentElement === document.body, 'an open account menu is lifted out of the scrolling rail');
  assert(pop.style.left === '56px', `menu should sit to the right of the avatar, got ${pop.style.left}`);
  assert(pop.style.top === '300px', `menu should align with the avatar, got ${pop.style.top}`);

  const two = document.getElementById('two');
  two.open = true;
  assert(two.open && !one.open, 'opening a second account menu closes the first');
  assert(!pop.dataset.ifPlaced, 'a closed menu returns to normal flow');
  assert(one.contains(pop), 'a closed menu is parked back inside its details element');

  two.open = true;
  document.body.dispatchEvent(new railWindow.PointerEvent('pointerdown', { bubbles: true }));
  assert(!two.open, 'an outside pointer closes the account menu');

  two.open = true;
  const floating = [...document.body.children].find((node) => node.classList?.contains('if-rail-account__menu'));
  floating?.querySelector('button')?.dispatchEvent(new railWindow.PointerEvent('pointerdown', { bubbles: true }));
  assert(two.open, 'a pointer inside the lifted menu does not close it');

  const field = document.createElement('input');
  document.body.append(field);
  field.focus();
  document.dispatchEvent(new railWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert(two.open, 'Escape outside the account menu leaves it open');
  assert(document.activeElement === field, 'Escape outside the account menu keeps focus');
  floating.querySelector('button').focus();
  document.dispatchEvent(new railWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert(!two.open, 'Escape inside the account menu closes it');
  assert(document.activeElement === document.getElementById('two-trigger'), 'Escape inside the account menu returns focus to the trigger');

  const dialog = document.getElementById('account-dialog');
  dialog.showModal();
  document.getElementById('in-dialog').open = true;
  const dialogPop = [...dialog.children].find((node) => node.classList?.contains('if-rail-account__menu'));
  assert(dialogPop?.parentElement === dialog, 'an account menu inside an open dialog stays in that dialog');
  releaseAccount();
  assert(document.getElementById('in-dialog').contains(dialogPop), 'cleanup parks lifted menus');
  assert(broken.style.display === '', 'cleanup shows an avatar image the helper had hidden');
  railWindow.close();

  const tipWindow = new Window({ url: 'http://localhost/', width: 800, height: 800 });
  install(tipWindow);
  const { bindTooltips } = await import(pathToFileURL(modulePath).href);
  tipWindow.document.body.innerHTML = `
    <button id="alpha" title="Alpha">Save</button>
    <button id="beta" title="Beta">Save</button>
    <button id="icon" title="Settings">⚙</button>
    <dialog id="tip-dialog"><button id="ask" title="Inside the dialog">Ask</button></dialog>`;
  const alpha = tipWindow.document.getElementById('alpha');
  const beta = tipWindow.document.getElementById('beta');
  const icon = tipWindow.document.getElementById('icon');
  rect(alpha, { left: 20, top: 20, right: 100, bottom: 52, width: 80, height: 32 });
  rect(beta, { left: 120, top: 20, right: 200, bottom: 52, width: 80, height: 32 });
  rect(icon, { left: 20, top: 740, right: 60, bottom: 780, width: 40, height: 40 });
  const releaseTips = bindTooltips(tipWindow.document);
  const bubble = () => tipWindow.document.querySelector('.if-tooltip-bubble');

  icon.dispatchEvent(new tipWindow.FocusEvent('focusin', { bubbles: true }));
  assert(icon.getAttribute('aria-label') === 'Settings', 'an icon-only control keeps its title as its accessible name');
  assert(!icon.hasAttribute('title'), 'the native title is set aside while the helper owns the control');
  icon.setAttribute('title', 'Preferences');
  icon.dispatchEvent(new tipWindow.FocusEvent('focusin', { bubbles: true }));
  assert(icon.getAttribute('aria-label') === 'Preferences', 'a later title update refreshes the accessible name');
  tipWindow.advance(80);
  assert(bubble().textContent === 'Preferences', 'a later title update refreshes the bubble');
  assert(bubble().dataset.placement === 'top', 'a tooltip near the bottom edge flips above its trigger');

  alpha.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true }));
  tipWindow.advance(320);
  assert(!bubble().hidden && bubble().textContent === 'Alpha', 'the first tooltip shows after the hover delay');
  assert(alpha.getAttribute('aria-describedby') === bubble().id, 'the shown tooltip is exposed with aria-describedby');
  alpha.dispatchEvent(new tipWindow.MouseEvent('mouseout', { bubbles: true, relatedTarget: beta }));
  beta.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true, relatedTarget: alpha }));
  tipWindow.advance(100);
  assert(bubble().hidden, 'moving to another control hides the previous tooltip before the next delay elapses');
  tipWindow.advance(250);
  assert(!bubble().hidden && bubble().textContent === 'Beta', 'the next tooltip shows after its own delay');

  const ask = tipWindow.document.getElementById('ask');
  const tipDialog = tipWindow.document.getElementById('tip-dialog');
  tipDialog.showModal();
  rect(ask, { left: 200, top: 200, right: 260, bottom: 232, width: 60, height: 32 });
  ask.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true }));
  tipWindow.advance(320);
  assert(bubble().parentElement === tipDialog, 'a tooltip inside an open dialog is mounted in that dialog');
  tipDialog.dispatchEvent(new tipWindow.Event('close', { bubbles: false }));
  assert(bubble().hidden, 'closing the dialog hides its tooltip');

  const doomed = tipWindow.document.createElement('button');
  doomed.title = 'Gone';
  doomed.textContent = 'Gone';
  tipWindow.document.body.append(doomed);
  rect(doomed, { left: 20, top: 80, right: 100, bottom: 112, width: 80, height: 32 });
  doomed.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true }));
  tipWindow.advance(320);
  assert(bubble().textContent === 'Gone' && !bubble().hidden, 'a hovered control shows its tooltip');
  doomed.remove();
  await Promise.resolve();
  assert(bubble().hidden, 'removing a hovered control hides its tooltip');

  const hostTip = tipWindow.document.createElement('button');
  hostTip.setAttribute('data-tooltip', 'A');
  hostTip.setAttribute('title', 'native');
  hostTip.textContent = 'Host';
  tipWindow.document.body.append(hostTip);
  hostTip.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true }));
  tipWindow.advance(320);
  hostTip.setAttribute('data-tooltip', 'B');
  const blank = tipWindow.document.createElement('button');
  blank.setAttribute('title', '   ');
  blank.textContent = 'Blank';
  tipWindow.document.body.append(blank);
  blank.dispatchEvent(new tipWindow.MouseEvent('mouseover', { bubbles: true }));

  releaseTips();
  assert(hostTip.getAttribute('data-tooltip') === 'B', 'cleanup keeps a data-tooltip the host changed');
  assert(blank.getAttribute('title') === '   ', 'cleanup leaves an empty title in place');
  assert(icon.getAttribute('title') === 'Preferences', 'cleanup restores the latest title');
  assert(!icon.hasAttribute('aria-label'), 'cleanup removes the accessible name the helper added');
  assert(!icon.hasAttribute('data-tooltip'), 'cleanup removes a data-tooltip the helper created');
  assert(!alpha.hasAttribute('aria-describedby'), 'cleanup removes aria-describedby');
  tipWindow.close();
}
