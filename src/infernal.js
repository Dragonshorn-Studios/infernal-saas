/** Infernal UI — optional vanilla JS behaviors. No dependencies or auto-init. */

/** Activate semantic tabs and their associated panels. Returns a cleanup function. */
export function bindTabs(root = document) {
  const controller = new AbortController();
  root.querySelectorAll('[data-if-tablist]').forEach((list) => {
    const tabs = [...list.querySelectorAll('[role="tab"][aria-controls]')];
    function activate(tab, moveFocus = false) {
      tabs.forEach((item) => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        const panel = root.getElementById?.(item.getAttribute('aria-controls'))
          ?? document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !active;
      });
      if (moveFocus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(tab), { signal: controller.signal });
      tab.addEventListener('keydown', (event) => {
        const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!offset && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (index + offset + tabs.length) % tabs.length;
        activate(tabs[next], true);
      }, { signal: controller.signal });
    });
    if (tabs.length) activate(tabs.find((item) => item.getAttribute('aria-selected') === 'true') ?? tabs[0]);
  });
  return () => controller.abort();
}

/** Bind an optional context rail. The caller renders menu contents on change. */
export function bindContextRail(root, { initialArea, onChange }) {
  if (!root || typeof onChange !== 'function') throw new TypeError('Rail root and onChange are required');
  const buttons = [...root.querySelectorAll('[data-if-rail-area]')];
  const controller = new AbortController();
  let activeArea = initialArea ?? buttons[0]?.dataset.ifRailArea;
  function select(area, focus = false) {
    if (!buttons.some((button) => button.dataset.ifRailArea === area)) return;
    activeArea = area;
    buttons.forEach((button) => {
      const active = button.dataset.ifRailArea === area;
      button.setAttribute('aria-pressed', String(active));
      if (active && focus) button.focus();
    });
    onChange(area);
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(button.dataset.ifRailArea), { signal: controller.signal });
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      select(buttons[next].dataset.ifRailArea, true);
    }, { signal: controller.signal });
  });
  if (activeArea) select(activeArea);
  return { select, get activeArea() { return activeArea; }, destroy: () => controller.abort() };
}

/** Keep the theme and brand attributes on the document root. */
export function setAppearance({ theme, brand }, target = document.documentElement) {
  if (theme && !['dark', 'light'].includes(theme)) throw new RangeError('theme must be dark or light');
  if (brand && !['machine', 'mergehenna'].includes(brand)) throw new RangeError('unknown brand');
  if (theme) target.dataset.ifTheme = theme;
  if (brand) target.dataset.ifBrand = brand;
}

/** Close rail account menus on an outside click and on Escape, and keep each menu beside its trigger. Returns a cleanup function. */
export function bindRailAccount(root = document) {
  if (!root) throw new TypeError('Rail account root is required');
  const controller = new AbortController();
  const signal = controller.signal;
  const floating = new Map();
  const menus = () => [...root.querySelectorAll('details.if-rail-account')];

  function popFor(menu) {
    return floating.get(menu) || menu.querySelector('.if-rail-account__menu');
  }

  function place(menu) {
    const trigger = menu.querySelector('summary');
    const pop = popFor(menu);
    if (!trigger || !pop) return;
    const layer = menu.closest('dialog[open]') || document.body;
    if (pop.parentElement !== layer) layer.append(pop);
    floating.set(menu, pop);
    pop.dataset.ifPlaced = 'true';
    const horizontal = Boolean(menu.closest('.if-rail--row'));
    const rect = trigger.getBoundingClientRect();
    const width = pop.offsetWidth;
    const height = pop.offsetHeight;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const gap = 8;
    let left = horizontal ? rect.right - width : rect.right + gap;
    let top = horizontal ? rect.bottom + gap : rect.bottom - height;
    if (!horizontal && left + width > vw - gap) left = rect.left - gap - width;
    if (horizontal && top + height > vh - gap && rect.top - gap - height >= gap) top = rect.top - gap - height;
    left = Math.min(Math.max(left, gap), Math.max(gap, vw - gap - width));
    top = Math.min(Math.max(top, gap), Math.max(gap, vh - gap - height));
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function park(menu) {
    const pop = floating.get(menu);
    if (!pop) return;
    delete pop.dataset.ifPlaced;
    pop.style.left = '';
    pop.style.top = '';
    menu.append(pop);
    floating.delete(menu);
  }

  function owns(menu, node) {
    if (!(node instanceof Node)) return false;
    if (menu.contains(node)) return true;
    const pop = floating.get(menu);
    return Boolean(pop && (pop === node || pop.contains(node)));
  }

  const hiddenAvatars = new Set();
  function hideAvatar(img) {
    img.dataset.ifAvatarFailed = '';
    img.style.display = 'none';
    hiddenAvatars.add(img);
  }
  root.querySelectorAll('.if-rail__avatar img').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) hideAvatar(img);
    else img.addEventListener('error', () => hideAvatar(img), { signal });
  });
  root.addEventListener('toggle', (event) => {
    const menu = event.target;
    if (!(menu instanceof HTMLDetailsElement) || !menu.classList.contains('if-rail-account')) return;
    if (!menu.open) {
      park(menu);
      return;
    }
    for (const other of menus()) if (other !== menu) other.open = false;
    place(menu);
  }, { signal, capture: true });
  document.addEventListener('pointerdown', (event) => {
    for (const menu of menus()) if (menu.open && !owns(menu, event.target)) menu.open = false;
  }, { signal });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const active = document.activeElement;
    const menu = menus().find((item) => item.open && owns(item, active));
    if (!menu) return;
    const summary = menu.querySelector('summary');
    menu.open = false;
    if (active !== summary) summary?.focus();
  }, { signal });
  const reposition = () => { for (const menu of menus()) if (menu.open) place(menu); };
  window.addEventListener('resize', reposition, { signal });
  document.addEventListener('scroll', reposition, { signal, capture: true });
  return () => {
    controller.abort();
    for (const menu of [...floating.keys()]) park(menu);
    for (const img of hiddenAvatars) {
      delete img.dataset.ifAvatarFailed;
      img.style.display = '';
    }
    hiddenAvatars.clear();
  };
}

const TOOLTIP_GAP = 8;
const TOOLTIP_PAD = 8;

function clamp(value, min, max) {
  if (max < min) return (min + max) / 2;
  return Math.min(Math.max(value, min), max);
}

/** Place a fixed tooltip so it flips and shifts inside the viewport. */
function placeTooltip(anchor, bubble) {
  const rect = anchor.getBoundingClientRect();
  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const space = {
    top: rect.top - TOOLTIP_PAD,
    bottom: vh - rect.bottom - TOOLTIP_PAD,
    left: rect.left - TOOLTIP_PAD,
    right: vw - rect.right - TOOLTIP_PAD,
  };
  const fits = {
    top: space.top >= height + TOOLTIP_GAP,
    bottom: space.bottom >= height + TOOLTIP_GAP,
    left: space.left >= width + TOOLTIP_GAP,
    right: space.right >= width + TOOLTIP_GAP,
  };
  const order = ['top', 'bottom', 'right', 'left'];
  let placement = order.find((side) => fits[side]);
  if (!placement) placement = order.reduce((best, side) => (space[side] > space[best] ? side : best));
  let top;
  let left;
  if (placement === 'top') {
    top = rect.top - TOOLTIP_GAP - height;
    left = rect.left + (rect.width - width) / 2;
  } else if (placement === 'bottom') {
    top = rect.bottom + TOOLTIP_GAP;
    left = rect.left + (rect.width - width) / 2;
  } else if (placement === 'right') {
    left = rect.right + TOOLTIP_GAP;
    top = rect.top + (rect.height - height) / 2;
  } else {
    left = rect.left - TOOLTIP_GAP - width;
    top = rect.top + (rect.height - height) / 2;
  }
  const nextLeft = clamp(left, TOOLTIP_PAD, Math.max(TOOLTIP_PAD, vw - TOOLTIP_PAD - width));
  const nextTop = clamp(top, TOOLTIP_PAD, Math.max(TOOLTIP_PAD, vh - TOOLTIP_PAD - height));
  bubble.dataset.placement = placement;
  bubble.style.left = `${nextLeft}px`;
  bubble.style.top = `${nextTop}px`;
  bubble.style.setProperty('--if-tooltip-arrow-x', `${clamp(rect.left + rect.width / 2 - nextLeft, 12, width - 12)}px`);
  bubble.style.setProperty('--if-tooltip-arrow-y', `${clamp(rect.top + rect.height / 2 - nextTop, 12, height - 12)}px`);
}

function tooltipShouldHide({ pointerOnCurrent, focusOnCurrent }) {
  return !pointerOnCurrent && !focusOnCurrent;
}

function visibleText(el) {
  if (el.getAttribute?.('aria-hidden') === 'true') return '';
  let text = '';
  for (const node of el.childNodes) {
    if (node.nodeType === 3) text += node.textContent;
    else if (node.nodeType === 1) text += ` ${visibleText(node)}`;
  }
  return text.replace(/\s+/g, ' ').trim();
}

/** Title is the accessible name only when the control has no other name. A lone icon glyph does not count. */
function hasAccessibleName(el) {
  const label = el.hasAttribute('data-if-tooltip-label') ? '' : (el.getAttribute('aria-label') || '').trim();
  if (label) return true;
  if ((el.getAttribute('aria-labelledby') || '').trim()) return true;
  const text = visibleText(el);
  if (!text) return false;
  return [...text].length > 2 || /\p{L}|\p{N}/u.test(text);
}

let tooltipSerial = 0;

/**
 * Themed tooltips for `[title]` and `[data-tooltip]` inside `root`.
 * Without this helper the native `title` (or the CSS `.if-tooltip` bubble) remains.
 * The returned cleanup restores any `title` this call moved aside.
 * Uses delegation, so nodes added later are covered.
 */
export function bindTooltips(root = document) {
  if (!root) throw new TypeError('Tooltip root is required');
  const controller = new AbortController();
  const signal = controller.signal;
  const bubble = document.createElement('div');
  tooltipSerial += 1;
  bubble.className = 'if-tooltip-bubble';
  bubble.id = `if-tooltip-${tooltipSerial}`;
  bubble.setAttribute('role', 'tooltip');
  bubble.hidden = true;
  document.body.append(bubble);
  const claimed = new Set();
  let current = null;
  let pending = null;
  let underPointer = null;
  let showTimer = 0;
  let hideTimer = 0;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function describedBy(el, on) {
    const marker = 'data-if-tooltip-restore';
    if (on) {
      if (!el.hasAttribute(marker)) el.setAttribute(marker, el.getAttribute('aria-describedby') ?? '');
      const ids = new Set((el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      ids.add(bubble.id);
      el.setAttribute('aria-describedby', [...ids].join(' '));
      return;
    }
    if (!el.hasAttribute(marker)) return;
    const previous = el.getAttribute(marker);
    if (previous) el.setAttribute('aria-describedby', previous);
    else el.removeAttribute('aria-describedby');
    el.removeAttribute(marker);
  }

  function ownedElsewhere(el) {
    const owner = el.getAttribute('data-if-tooltip-owner');
    if (!owner || owner === bubble.id) return false;
    return document.getElementById(owner)?.isConnected ?? false;
  }

  /** Move `title` aside so the native tooltip does not stack. A later `title` update replaces the shown text. */
  function claim(el) {
    if (ownedElsewhere(el)) return false;
    const liveTitle = el.hasAttribute('title') ? el.getAttribute('title') : null;
    const text = (liveTitle ?? el.getAttribute('data-tooltip') ?? '').trim();
    if (!text) return false;
    if (liveTitle !== null) {
      if (!el.hasAttribute('data-if-tooltip-seen')) {
        el.setAttribute('data-if-tooltip-seen', '');
        el.setAttribute('data-if-tooltip-had-data', el.hasAttribute('data-tooltip') ? '1' : '0');
        if (el.hasAttribute('data-tooltip')) el.setAttribute('data-if-tooltip-data', el.getAttribute('data-tooltip'));
      }
      el.setAttribute('data-if-tooltip-title', liveTitle);
      el.setAttribute('data-tooltip', liveTitle);
      el.setAttribute('data-if-tooltip-written', liveTitle);
      if (!hasAccessibleName(el)) {
        el.setAttribute('aria-label', liveTitle.trim());
        el.setAttribute('data-if-tooltip-label', '');
      } else if (el.hasAttribute('data-if-tooltip-label')) {
        el.removeAttribute('aria-label');
        el.removeAttribute('data-if-tooltip-label');
      }
      el.removeAttribute('title');
    }
    el.setAttribute('data-if-tooltip-owner', bubble.id);
    el.setAttribute('data-if-tooltip-live', '');
    claimed.add(el);
    return true;
  }

  function restore(el) {
    if (el.getAttribute('data-if-tooltip-owner') === bubble.id) {
      el.removeAttribute('data-if-tooltip-owner');
      el.removeAttribute('data-if-tooltip-live');
    }
    describedBy(el, false);
    if (el.hasAttribute('data-if-tooltip-label')) {
      el.removeAttribute('aria-label');
      el.removeAttribute('data-if-tooltip-label');
    }
    if (el.hasAttribute('data-if-tooltip-title') && !el.hasAttribute('title')) {
      el.setAttribute('title', el.getAttribute('data-if-tooltip-title'));
    }
    el.removeAttribute('data-if-tooltip-title');
    const written = el.getAttribute('data-if-tooltip-written');
    const hostKeptTip = written !== null && el.getAttribute('data-tooltip') !== written;
    el.removeAttribute('data-if-tooltip-written');
    if (!hostKeptTip) {
      if (el.getAttribute('data-if-tooltip-had-data') === '0') el.removeAttribute('data-tooltip');
      else if (el.hasAttribute('data-if-tooltip-data')) el.setAttribute('data-tooltip', el.getAttribute('data-if-tooltip-data'));
    }
    el.removeAttribute('data-if-tooltip-data');
    el.removeAttribute('data-if-tooltip-had-data');
    el.removeAttribute('data-if-tooltip-seen');
  }

  function layerFor(el) {
    return el.closest('dialog[open]') || document.body;
  }

  function hideBubble() {
    window.clearTimeout(hideTimer);
    hideTimer = 0;
    if (current) describedBy(current, false);
    current = null;
    bubble.hidden = true;
    if (bubble.isConnected && bubble.parentElement !== document.body) document.body.append(bubble);
  }

  function hide() {
    window.clearTimeout(showTimer);
    showTimer = 0;
    pending = null;
    hideBubble();
  }

  function show(el) {
    if (!el.isConnected || !claim(el)) return;
    const text = (el.getAttribute('data-tooltip') || '').trim();
    if (!text) return;
    if (current && current !== el) describedBy(current, false);
    current = el;
    const layer = layerFor(el);
    if (bubble.parentElement !== layer) layer.append(bubble);
    bubble.textContent = text;
    bubble.hidden = false;
    describedBy(el, true);
    placeTooltip(el, bubble);
  }

  function targetOf(node) {
    const el = node instanceof Element ? node.closest('[title], [data-tooltip]') : null;
    if (!el || el === bubble || !root.contains(el) || ownedElsewhere(el)) return null;
    return el;
  }

  function anchored() {
    if (!current?.isConnected) return false;
    const focusOnCurrent = current === document.activeElement || current.contains(document.activeElement);
    const pointerOnCurrent = underPointer === current;
    return !tooltipShouldHide({ pointerOnCurrent, focusOnCurrent });
  }

  function arm(el, focused) {
    if (el === current) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    if (!claim(el)) return;
    if (el === current && !bubble.hidden) {
      const text = (el.getAttribute('data-tooltip') || '').trim();
      if (text) bubble.textContent = text;
      return;
    }
    if (pending === el && showTimer) return;
    window.clearTimeout(showTimer);
    pending = el;
    const wait = motion.matches ? 0 : focused ? 80 : 320;
    showTimer = window.setTimeout(() => {
      if (pending === el) pending = null;
      show(el);
    }, wait);
  }

  function scheduleHide() {
    window.clearTimeout(showTimer);
    showTimer = 0;
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => { if (!anchored()) hideBubble(); }, motion.matches ? 0 : 90);
  }

  root.addEventListener('mouseover', (event) => {
    const el = targetOf(event.target);
    underPointer = el;
    if (el) arm(el, false);
  }, { signal });
  root.addEventListener('mouseout', (event) => {
    const el = targetOf(event.target);
    if (!el) return;
    const next = targetOf(event.relatedTarget);
    if (next === el) return;
    underPointer = next;
    scheduleHide();
  }, { signal });
  root.addEventListener('focusin', (event) => {
    const el = targetOf(event.target);
    if (el) arm(el, true);
  }, { signal });
  root.addEventListener('focusout', (event) => {
    const el = targetOf(event.target);
    if (!el) return;
    if (targetOf(event.relatedTarget) === el) return;
    scheduleHide();
  }, { signal });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(); }, { signal });
  document.addEventListener('pointerdown', hide, { signal });
  document.addEventListener('htmx:beforeSwap', hide, { signal });
  document.addEventListener('close', (event) => {
    if (event.target instanceof HTMLDialogElement && current && event.target.contains(current)) hide();
  }, { signal, capture: true });
  function follow() {
    if (!current || bubble.hidden) return;
    if (!current.isConnected) hide();
    else placeTooltip(current, bubble);
  }
  window.addEventListener('resize', follow, { signal });
  document.addEventListener('scroll', follow, { signal, capture: true });
  const observed = root.nodeType === 9 ? root.documentElement : root;
  const observer = new window.MutationObserver(() => {
    if (current && !current.isConnected) hide();
    else if (pending && !pending.isConnected) {
      window.clearTimeout(showTimer);
      showTimer = 0;
      pending = null;
    }
  });
  if (observed) observer.observe(observed, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    controller.abort();
    hide();
    for (const el of claimed) restore(el);
    claimed.clear();
    bubble.remove();
  };
}
