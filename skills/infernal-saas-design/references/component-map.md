# Component map

| Intent | Classes |
|---|---|
| App shell and navigation | `.if-app`, `.if-sidebar`, `.if-topbar`, `.if-nav-link`, `.if-content` |
| Two-tier contextual nav | `.if-rail-layout`, `.if-rail`, `.if-rail__button`, `.if-rail__foot`, `.if-rail-account`, `.if-context-nav`, `.if-context-nav__item` |
| Cards and panels | `.if-card`, `.if-card--soft`, `.if-card--interactive`, `.if-panel`, `.if-panel__head`, `.if-panel__body` |
| Atmospheric cards | `.if-card--ember`, `.if-card--ember-strong` |
| Buttons | `.if-button`, `--primary`, `--danger`, `--ghost`, `--sm`, `--lg`, `--icon` |
| Status and labels | `.if-badge`, `--running`, `--success`, `--warning`, `--danger`, `--info`, `.if-dot` |
| Forms | `.if-field`, `.if-label`, `.if-input`, `.if-select`, `.if-textarea`, `.if-check`, `.if-switch`, `.if-range`, `.if-error` |
| Navigation and selection | `.if-tabs`, `.if-tab`, `.if-crumbs`, `.if-tree`, `.if-command-list` |
| Data | `.if-table`, `.if-queue-item`, `.if-timeline`, `.if-metric-strip`, `.if-audit`, `.if-log`, `.if-diff` |
| Agent / review | `.if-chat`, `.if-activity`, `.if-stack-review`, `.if-stack-member`, `.if-reviewer-run`, `.if-finding`, `.if-plan-step`, `.if-tool-card` |
| State and feedback | `.if-progress`, `.if-banner`, `.if-empty`, `.if-skeleton`, `.if-dialog`, `.if-popover`, `.if-tooltip`, `.if-tooltip-bubble` |

Use `data-if-brand="machine|mergehenna"` and `data-if-theme="dark|light"` on the root to set token values. Do not override semantic status tokens with ad hoc hardcoded RGB.

Code, log, and diff surfaces read `--if-code-bg`, `--if-code-fg`, `--if-code-line`, `--if-log-fg`, and the `--if-diff-add-*` / `--if-diff-remove-*` / `--if-diff-meta-*` pairs. Override those per theme or brand instead of restyling `.if-log` and `.if-diff` with raw colors.

Tooltips: put the text in `title` (native fallback) or `data-tooltip`, then call `bindTooltips(root)`. The helper renders one `.if-tooltip-bubble`, flips and shifts it inside the viewport, and sets `aria-describedby`. Inside an open `<dialog>`, the bubble is mounted in that dialog so it stays on the top layer. Calling the returned cleanup restores any `title` the helper moved to `data-tooltip`. Radius and border come from `--if-tooltip-radius` and `--if-tooltip-border`, so a brand can square the bubble without changing `--if-radius-sm`. Mergehenna already points the border at `--if-accent-line`.

Rail account: settings belongs in `.if-rail__foot`, directly above `.if-rail-account`. The avatar shows initials, with an optional `img` on top. The menu is a `<details>` popover (name, email, log out) positioned with `position: fixed` so a scrolling rail does not clip it. That anchor matches the avatar when the rail is flush with the viewport's bottom-left (the full-height shell). Call `bindRailAccount(root)` to close it on outside pointer and Escape. Add `.if-rail--row` when the rail is horizontal; the menu then opens from the top-right.
