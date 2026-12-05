# Component map

| Intent | Classes |
|---|---|
| App shell and navigation | `.if-app`, `.if-sidebar`, `.if-topbar`, `.if-nav-link`, `.if-content` |
| List + detail and toolbars | `.if-split`, `.if-split__list`, `.if-split__detail`, `.if-toolbar`, `--flush` |
| Two-tier contextual nav | `.if-rail-layout`, `.if-rail`, `.if-rail__button`, `.if-rail__foot`, `.if-rail-account`, `.if-context-nav`, `.if-context-nav__item` |
| Cards and panels | `.if-card`, `.if-card--soft`, `.if-card--interactive`, `.if-panel`, `.if-panel__head`, `.if-panel__body` |
| Atmospheric cards | `.if-card--ember`, `.if-card--ember-strong` |
| Buttons | `.if-button`, `--primary`, `--danger`, `--ghost`, `--sm`, `--lg`, `--icon` |
| Status and labels | `.if-badge`, `--running`, `--success`, `--warning`, `--danger`, `--info`, `.if-dot`, `.if-kbd`, `.if-code-inline` |
| Forms | `.if-field`, `.if-label`, `.if-input`, `.if-select`, `.if-textarea`, `.if-check`, `.if-switch`, `.if-range`, `.if-error` |
| Navigation and selection | `.if-tabs`, `.if-tab`, `.if-crumbs`, `.if-tree`, `.if-command-list` |
| Data | `.if-table`, `.if-queue-item`, `.if-queue-item__name--wrap`, `.if-timeline`, `.if-metric-strip`, `.if-audit`, `.if-log`, `.if-diff`, `.if-meta` |
| Agent / review | `.if-chat`, `.if-activity`, `.if-stack-review`, `.if-stack-member`, `.if-reviewer-run`, `.if-finding`, `.if-plan-step`, `.if-tool-card` |
| State and feedback | `.if-progress`, `.if-banner`, `.if-empty`, `.if-skeleton`, `.if-dialog`, `.if-dialog--wide`, `.if-popover`, `.if-tooltip`, `.if-tooltip-bubble` |

Use `data-if-brand="machine|mergehenna"` and `data-if-theme="dark|light"` on the root to set token values. Do not override semantic status tokens with ad hoc hardcoded RGB. Product-specific accents belong in the consuming app, not in this library.

`.if-field--error` applies to `.if-input`, `.if-select`, and `.if-textarea`. Queue rows and table body rows support `.is-selected` / `[aria-selected]` (and `[aria-current]` on queue rows). Timeline items accept `.is-success`, `.is-danger`, and `.is-muted`.

Code, log, and diff surfaces read `--if-code-bg`, `--if-code-fg`, `--if-code-line`, `--if-log-fg`, and the `--if-diff-add-*` / `--if-diff-remove-*` / `--if-diff-meta-*` pairs. `--if-code-text` is the same value as `--if-code-fg`. Override those per theme or brand instead of restyling `.if-log` and `.if-diff` with raw colors.

Tooltips: put the text in `title` (native fallback) or `data-tooltip`, then call `bindTooltips(root)`. The helper renders one `.if-tooltip-bubble`, flips and shifts it inside the viewport, and sets `aria-describedby`. Moving from one control to another hides the previous bubble before the next one appears. Removing the control hides the bubble too. A control whose only name is `title` keeps that name: the helper copies it to `aria-label` while `title` is set aside, and a later `title` change replaces the bubble text. Inside an open `<dialog>`, the bubble is mounted in that dialog so it stays on the top layer. Calling the returned cleanup restores `title`. Radius and border come from `--if-tooltip-radius` and `--if-tooltip-border`, so a brand can square the bubble without changing `--if-radius-sm`. Mergehenna already points the border at `--if-accent-line`.

Rail account: settings belongs in `.if-rail__foot`, directly above `.if-rail-account`. The avatar shows initials, with an optional `img` on top. The menu is a `<details>` popover (name, email, log out). Without script it sits against the trigger. `bindRailAccount(root)` lifts the open menu to fixed coordinates beside the avatar, so a scrolling rail does not clip it and the menu stays with the portrait at any width. It closes on an outside pointer, and on Escape when focus is inside the menu. A broken avatar image is hidden so the initials show, and cleanup reveals it again. Add `.if-rail--row` on the rail when it should be a horizontal bar; the layout stacks the context nav and content beneath it, and the menu opens from the trigger.
