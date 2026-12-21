# Changelog

All notable changes to `@vivid-life-theme/design-system` are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [Semantic Versioning](https://semver.org/).

**Breaking changes** (token renames / removals) are marked ⚠️, as are value changes that visibly alter a shipped theme and require downstream regeneration — downstream ports must update any hard-coded token references before regenerating.

---

## [Unreleased]

---

## [0.15.1] - 2026-12-21

### Changed

- **⚠️ `text.fg_disabled` is readable on the dark flavors:** Midnight `#525252` → `#8a8a8a`, Twilight `#737373` → `#a1a1a1`. On `bg_soft`, where a disabled button draws its label, the old values reached only 1.33:1 and 1.65:1; both now clear 3:1. Dawn and Noon are unchanged (4.35:1, 4.74:1). Ports that use it for marks on `bg`, such as whitespace dots, should switch those to `fg_faint`.

### Added

- The build gates `fg_disabled` at 3:1 on `bg_soft` and requires it to stay dimmer than `fg_subtle` there.

### Fixed

- The handoff skill's rule for text on the frame names `fg_frame_dim` for gitignored files; it still said `fg` / `fg_muted` only.

---

## [0.15.0] - 2026-12-21

### Changed

- **⚠️ `workbench_color_roles.git.ignored` is the new `fg_frame_dim`, was `comment`.** Ignored files are drawn in the sidebar, which has been frame-coloured since 0.14.0, and the comment grey reaches only 3.96–4.52:1 on Midnight's frames. Ports that draw normal file names in `fg_muted` should move them to `fg`, so ignored files still recede.

### Added

- **`text.fg_frame_dim`** (`--vl-fg-frame-dim`): the grey for gitignored files in a sidebar, the dimmest that clears 4.5:1 on every frame and on the hover, active and selected washes over it (Midnight `#c4c4c4`, Twilight `#b0b0b0`, Dawn `#4f4f4f`, Noon `#464646`). Usable as a colour target; for the frame only.
- The build gates every `workbench_color_roles.git` role at 4.5:1 on every frame. Previously only the semantic colours were checked there, so `ignored` slipped through.

---

## [0.14.2] - 2026-11-16

### Changed

- **⚠️ Dawn's frame carries visible colour** ([#37](https://github.com/vivid-life-theme/vivid-life-design-system/issues/37)). At OKLCH L 0.98 the sRGB gamut clamped red, blue and purple to C 0.009, so the frame read as white around the grey editor. The recipe is now L 0.91, C 0.05 (C 0.043–0.051 for every variant, as on Noon), and `frame.step_exempt` lists `dawn`: no Dawn frame both carries colour and clears the 1.35:1 step from `#d4d4d4`, so it is set apart by hue at 1.12–1.15:1. `flavors.dawn.frame.<variant>.bg` changes (red `#fef6f6` → `#ffd6d2`, orange `#fff7f3` → `#fed8c5`, yellow `#fef8ea` → `#f0e0bc`, green `#efffe2` → `#d6e9c6`, blue `#f5f9fe` → `#d1e2fe`, purple `#faf7fe` → `#e8dafd`); `accent_text` is unchanged. Ports must bump and regenerate.

### Fixed

- Self-tests pin the new Dawn frames, require every Dawn frame to reach OKLCH C 0.04, and check that Dawn still needs its step exemption.
- README, `tokens.json5` § 3i and the frame-colours spec describe the Dawn exception; the Dawn kitchen-sink screenshot shows the new frame.

---

## [0.14.1] - 2026-11-16

Follow-up to 0.14.0 from the review of #35.

### Added

- **`warning_hover`** overlay (`fill`): `semantic.warning`'s emphasis step, solid, for a warning-filled item under the pointer (VS Code's `statusBarItem.prominentHoverBackground`, which the port still darkened with black at 70 % / 40 %).

### Fixed

- README: `hover` / `active` supersede `flavors.*.state` for rows, tabs, menus and controls, not behind code. `editor.rangeHighlightBackground` maps to `highlight`, `notebook.cellHoverBackground` / `focusedCellBackground` to `line_highlight`; `hover` behind code would drop Dawn's `function` colour to 3.68:1. The status-bar hover keys and `activityBar.activeBorder` are mapped too.
- Self-tests: `text_on` is now proven to gate `fg_muted` on its listed surfaces and only there, and every overlay's `hexa` composited over `bg` lands on `flat`.
- Comments in `tokens.json5` describe all five gate classes and the hover / active exceptions to each flavor's direction rule; `button_hover`'s comment no longer claims the emphasis step always gains contrast (Dawn orange steps back, 6.70:1).

### Removed

- `meta.version` in `tokens.json5` / `tokens.json`: it had read `0.6.0` since August. `package.json` carries the version.

---

## [0.14.0] - 2026-11-16

The variant's colour moves into a frame around the grey work areas, editor and terminal share one background, and the dark flavors get a selection in the accent's hue. Every translucent colour the VS Code port used to decide itself is now a gated overlay recipe ([#28](https://github.com/vivid-life-theme/vivid-life-design-system/issues/28)). Designs: `docs/superpowers/specs/2026-11-16-frame-colours-design.md` and `docs/superpowers/specs/2026-11-16-overlay-recipes-design.md`.

### Added

- **Frame colour** (`frame`, `tokens.json5` § 3i): one recipe per flavor, emitted per theme as `flavors.<flavor>.frame.<variant>` = `{ bg, accent_text }` and as `--vl-frame` / `--vl-frame-accent-text`. Midnight takes a 50/50 mix of the variant's 900 and 950, Twilight its 950, Noon a pastel computed in OKLCH (L 0.86, C 0.05) and Dawn the same pastel at L 0.98, brighter than its mid-grey canvas so its git colours keep 4.5:1. Gated: `fg`, `fg_muted`, the semantic colours, `accent_text` and the selected-item wash at 4.5:1 on every frame, the accent at 3:1, `accent_text` at 3:1 against the selected wash, and a 1.35:1 step from `bg`. Port rule: text on the frame is `fg` or `fg_muted`, never `fg_subtle`.
- **The 950 rung** on every palette row (Tailwind v3.3+ defaults), and `--vl-<hue>-950` in CSS. Midnight's `bg_sunk` and `ansi.black` now reference `gray.950` (same value). The emphasis step still ends at 900.
- **`resolveFrame()`, `frameAccentText()`, `oklchToHex()`**, and `resolveOverlay(…, { surface: "frame" })` for compositing over a theme's frame.
- **Overlay gate classes**: every overlay role has exactly one of `code`, `ui` (label), `surface` (label + visible on every surface), `mark` (non-text visibility, optional `contrast_min`) and `fill` (`accent_on` on a solid colour). Roles may list `frame` as a surface; `text_on` limits a text role to some surfaces; `text_min` lowers a code overlay's floor.
- **`hexa`** (`#rrggbbaa`) on every resolved overlay, next to `flat`.
- **30 overlay recipes for the port-side washes**: `find_range`, `highlight`, `symbol_highlight` (3:1, like the selection); `merge_current`, `stack_frame`, `stack_frame_focused` (4.5:1, direction rule); `merge_*_header`, `validation_*`, `input_option_active`, `slash_command` (label washes); `hover`, `active` (gated on every surface including the frame; they supersede `flavors.*.state`); `ruler_find`, `mark`, `minimap_*`, `mark_inserted`, `mark_removed`, `terminal_decoration`, `slider*` (non-text marks); `button_hover` (the accent's emphasis step, solid). The README maps each to the VS Code keys it replaces.
- **`hover_tint`** overlay: the Claude Code message hover keeps its old 900-rung recipe at 4.5:1.

### Changed

- ⚠️ **`surface.bg_terminal` is `bg` on every flavor** (was `#0a0a0a` / `#333333` / `#d4d4d4` / `#ffffff`). Editor and terminal share one background; in an embedded port the panel's tab row, drawn in the frame colour, separates them. The four canvases are further apart than the old terminal backgrounds, so standalone terminals still show their flavor.
- ⚠️ **Twilight `ansi.bright_black`** `#a3a3a3` → `#adadad`, **Noon `ansi.bright_black`** `#737373` → `#6f6f6f`, to keep 4.5:1 on the new terminal backgrounds.
- ⚠️ **Selection on Midnight and Twilight**: 25 % of the accent over `bg` (inactive 15 %) instead of a 900-rung tint that read as a dark smudge. Both roles carry `text_min: 3`; every other code overlay stays at 4.5:1, the terminal selection foreground too. `app_roles.selection` opts into the same floor explicitly.
- ⚠️ **Midnight `overlay.panel`** `gray.800` at 50 % → 100 %, so a message block still shows on the new terminal background.
- `app_roles.message_hover` moves from `inactive_selection` to the new `hover_tint` overlay (same look as before).
- The `selection()` helper is no longer deprecated: it matches the dark flavors' recipe again.

### Removed

- ⚠️ **`surface.bg_inset`** and **`--vl-bg-inset`**. Ports read `flavors.<flavor>.frame.<variant>.bg` / `--vl-frame` instead.

### Fixed

- `validateShapes` rejects malformed frame recipes (missing `step_exempt`, a `surface` recipe with `mix`, a translucent `bg_scrim` frame, OKLCH values out of range).

---

## [0.13.1] - 2026-10-14

Docs-only patch. No token or colour values changed.

### Fixed

- Docs: the selected-item wash ceiling is 20%, not 18%. Twilight/orange `fg_muted` clears 4.5:1 at 20% (4.63:1) and fails at 21% (4.49:1); 18% is a margin below the limit. No colour values changed.

---

## [0.13.0] - 2026-10-14

Scope coverage for languages that the existing `scope_recommendations` missed — C#, C, C++, Java, Go, F# and Python. No colour value changes; ports that build `tokenColors` from `scope_recommendations` pick the new rules up on regeneration.

### Added

- **`syntax_tokens.extended.primitive_type`** (`type`) with its scope list, for `int`, `bool`, `string` and their kin where a grammar spells them as keywords: `keyword.type` (C#), `storage.type.primitive` (Java, Groovy, Dart, Objective-C++), `storage.type.built-in` (C, C++, Objective-C, including `size_t`) and Go's `storage.type.*.go`. Before, C# left them in `fg`, and C, C++ and Java painted them in the keyword colour like `if` and `return`.

### Changed

- The `keyword` scopes end in a bare `keyword` catch-all, so keyword scopes no rule names — Go's `func`, `var`, `struct`, `package`, C# preprocessor keywords — no longer fall through to `fg`. Go's `type` keyword (`keyword.type.go`) stays `keyword` instead of matching `primitive_type`.
- More scopes for existing slots: Java class references (`storage.type.java`, `storage.type.generic.java`, `storage.type.object.array.java`) and base classes (`entity.other.inherited-class`) → `type`, instead of `keyword`; C++ `std::` scope resolution → `namespace`; C# parameter declarations → `parameter`; C# and C++ enum members → `constant`; Python `self` (`variable.language.special.self`) → `lang_var`; F#'s symbolic operators (`keyword.symbol`) → `operator`.

---

## [0.12.0] - 2026-10-11

Closes [#22](https://github.com/vivid-life-theme/vivid-life-design-system/issues/22): shared colour roles for apps that draw their own chrome inside a terminal. The Claude Code port had made about 70 of these calls in its own `roles.mjs`; they now live in the foundation, gated like the shell and prompt roles. Nothing that already shipped changes value — every addition is new.

### Added

- **`app_roles`** (§ 17) — concept → colour target, background and gate (`text` 4.5:1, `ui` 3:1, `surface`: every code colour plus `fg_muted` at 4.5:1 on it), for all 24 themes on `bg_terminal`. Covers body / inactive text, brand, permission, suggestion, the status colours, merged, text on an accent fill, the input border, faint hints, meter fill / track, message blocks and their hover state, selection, and every diff background.
- **`app_roles.mode_hues`** — one fixed hue per app state (`plan` blue, `auto_accept` purple, `fast` orange, `shell` green), the `language_hues` idea for modes.
- **`app_roles.categorical`** — named colours per flavor (red, orange, yellow, green, blue, purple, pink, cyan), each ≥ 4.5:1 on `bg_terminal`, pairwise ≥ 7 in OKLab, never variant-dependent. Taking every hue at its accent rung put red / orange 6.3 apart on Dawn and 6.1 on Noon; those rungs move instead (Dawn red / yellow → 900, orange → 800; Noon red → 900). `distinct.app.categorical_exempt` is the escape hatch, and is empty.
- **`text.fg_faint`** / `--vl-fg-faint` — the grey closest to `bg` and `bg_terminal` that still clears 3:1 on both (`faint_text`, § 3f): Midnight `#686868`, Twilight `#8f8f8f`, Dawn `#737373`, Noon `#898989`. For marks and incidental hints only, never for text a user has to read.
- **`flavors.*.accent_on`** — text on an accent fill, until now only in the CSS (`--vl-accent-on`, which now reads it; same values). Gated at 4.5:1 on all six accents of its flavor and on the four semantic colours.
- **`emphasis_step`** (§ 3h) and the colour target `emphasis.<target>` — a spinner / shimmer highlight: same hue one rung further from the surface, one rung back at the end of the ramp; greys step along the text ramp. Also exported as `emphasisStep()`.
- **Overlay recipes `panel`** — a raised block over `bg_terminal`, gated to stay ≥ 5 from it in OKLab (`distinct.app.visible`); `line_highlight` was 3.2 on Twilight — and **`diff_{inserted,removed}_dimmed`**, a diff that's no longer live, at half the live line's alpha.
- **Colour targets** `accent_on`, `border.<weight>`, `fg_faint` and `emphasis.<target>` in `resolveColor()`.
- 26 new self-test cases (70 in total).

### Fixed

- **`readableOn(bg)`** split at luminance 0.5, far from the real crossover (≈ 0.18), and picked light text on six accents — 1.76:1 on Midnight's `yellow.500`. It now returns whichever of `#171717` / `#f5f5f5` has the higher contrast. For text on an accent, read `accent_on`.

### Changed

- **README** aligned with the rest of the theme family (structure, wording, links).

### Port migration

- **Claude Code** — map `src/roles.mjs` onto `app_roles` and drop the port-side forms: `accent_on` and `border.*` are foundation targets now, and `shimmer:<target>` is `emphasis.<target>`. Visible changes: `subtle` / `rate_limit_empty` → `fg_faint`; `planMode` → `mode_hues.plan` (`hue.blue` rather than `semantic.info`; they differ on every flavor but Midnight); the message backgrounds → `overlay.panel`; `diff*Dimmed` → the dimmed recipes; subagent red / orange / yellow on Dawn and red on Noon → `app_roles.categorical`.

---

## [0.11.0] - 2026-10-01

Closes [#19](https://github.com/vivid-life-theme/vivid-life-design-system/issues/19): four things every port needed and answered on its own — shell roles, prompt roles, overlay recipes, stricter gates. The answers had drifted: one command line coloured differently in the fish and PowerShell ports of the same theme, Windows Terminal flattened selection at 30% where this repo said 25%, and the Starship port's two variants disagreed with each other.

The stricter gates moved values. Holding every syntax slot at 4.5:1 on `bg` — and on every overlay behind code — turned up seven slots below AA on the canvas and selections that dropped Midnight comments to 2.13:1. Every port regenerates for this release.

### Changed

- ⚠️ **Syntax colours that were below 4.5:1 on `bg`, or indistinct** (`syntax_shade`, `tokens.json5` § 3c):
  - Midnight `regex` `#ef4444` → `#fca5a5` (red.500 → 300) — no headroom left for any overlay at 4.76:1
  - Twilight `parameter` `#f97316` → `#fdba74` (orange.500 → 300, 3.70:1 → 6.15:1); it now shares `number`'s rung, its italic carries the split
  - Dawn `number` / `constant` `#c2410c` → `#9a3412` (3.49:1), `parameter` `#7c2d12` → `#9a3412` (was ΔE 4.6 from `type` — the same brown), `attr` `#4d7c0f` → `#3f6212` (3.37:1), `regex` `#b91c1c` → `#7f1d1d` (4.36:1)
  - Noon `number` / `constant` `#c2410c` → `#7c2d12`, `type` `#713f12` → `#854d0e`, `attr` `#4d7c0f` → `#3f6212` — Noon passed at 4.58:1, but with nothing to spare for an overlay; it now sits at 5.93:1
- ⚠️ **`text.fg_subtle` — the comment colour** — Midnight `#737373` → `#999999` (3.78:1 → 6.29:1, APCA Lc 46), Twilight `#a3a3a3` → `#b8b8b8` (4.11:1 → 5.23:1, Lc 54). Every UI use of `--vl-fg-subtle` (line numbers, descriptions, autosuggestions) gets lighter with it.
- ⚠️ **Midnight ANSI `blue` / `magenta`** `#93c5fd` / `#d8b4fe` → `#3b82f6` / `#a855f7` (300 → 500). They were identical to their bright versions; against `bg_terminal` (`#0a0a0a`) the 500 rung clears at 5.38 / 5.00:1, contrary to the old comment.
- ⚠️ **Selection and every other overlay** change colour — see `overlay` below. Dark flavors now tint with a deep 900 hue instead of lightening toward the text; light flavors tint with a pale 100 / 300 hue.
- **Syntax on `bg` is gated at 4.5:1 as an error**, not 3:1 as a warning. Code is body text.
- ⚠️ **`find_match_other` gains a border** — `yellow.500` on Midnight / Twilight, `yellow.700` on Dawn / Noon (`--vl-overlay-find-match-other-border`). On Midnight/Yellow and Twilight/Yellow the selection and find-match fills are identical, and no rung or alpha separates them by more than ΔE 6.2 within the syntax gate; the borders carry the difference.
- **Gates run before anything is written.** A failing build leaves `tokens.json` and `dist/tokens.js` untouched, so a port on a local-path dependency never picks up rejected values. Shape validation runs first of all.

### Added

- **`overlay`** (§ 3e) — one `{ color, alpha, border? }` recipe per (flavor, overlay): `selection`, `inactive_selection`, `line_highlight`, `find_match` (+ border), `find_match_other`, `word_highlight_read` / `_write`, `diff_{inserted,removed}_{line,text,gutter}`, and `selected` (the issue #14 wash, unchanged at 18%). Resolved into `tokens.json` as `flavors.<flavor>.overlay.<variant>.<name>` = `{ color, alpha, flat, border? }`, and into CSS as `--vl-overlay-<name>` (`#rrggbbaa`) on each `.vl-<flavor>.variant-<variant>` pair. `--vl-selection` and `--vl-state-selected` stay, as aliases.
- **Syntax-on-overlay gate** — every syntax slot, `fg`, `fg_subtle` and the four semantic colours at 4.5:1 on every code overlay, for all 24 themes; overlay borders at 3:1 on `bg`.
- **`shell_roles`** (§ 15) — 32 command-line concepts, each with a colour target and the fish variables / PSReadLine keys it feeds. Where the ports disagreed: option flag → `attr`, plain argument → `fg`, variable → `constant`, selection → `fg` on `overlay.selection`. Gated at 4.5:1 on what each role is drawn on, which moved the selected completion row to the selected-row contract: prefix `fg` + bold/underline, description `fg_muted` (the accent prefix had fallen to 3.53:1 on the wash).
- **`prompt_roles`** (§ 16) — directory, user / host, git branch and every git status, success / error character, duration, time, and `language_hues`, with the Starship settings and fish variables each feeds. The success character is `semantic.success` (an accent ❯ would share a hue with the error ❯ on the red variants); `git_branch` is `fg_muted`.
- **Distinctness gate** (`distinct`, § 3g) — resolved colours compared in OKLab (× 100): syntax slots + `fg` pairwise ≥ 7, same-hue `related` pairs ≥ 5, deliberate `alias` pairs exempt; within each ANSI row ≥ 7; each ANSI colour vs its bright version ≥ 5. Twilight's bright ANSI row (all 100 rung, converging on near-white) is listed pair by pair in `distinct.ansi.exempt` — a known weakness of the issue #7 design, not fixable with any palette rung.
- **APCA report** — `npm run report` prints every gated pair with WCAG ratio and APCA Lc, flagging on-canvas text below `apca_targets` (body 75, syntax 60, comment 45). Informational; the build prints a one-line summary.
- **Overlay distinctness gate** (`distinct.overlay`) — `selection` and `find_match` at least 5 from `bg` in OKLab (and the selection from `bg_terminal`); every selection / find-match pair 7 apart, or separated by a border at 3:1 against both fills. Overlay borders are now also gated against their own fill.
- **Terminal selection contract** — `overlay.roles.{selection,inactive_selection}.terminal_foreground` (`fg`), resolved into `tokens.json` as `overlay.<variant>.<name>.terminal = { flat, foreground }` and gated at 4.5:1. Terminals redraw selected text in that foreground; the ANSI colours can't stay readable under any visible selection on Midnight and Noon.
- **Shape validation** — `validateShapes(tokens)`: allowed keys, known style names, colour targets that resolve on every theme, overlay recipes for every flavor, no fish variable or PSReadLine key fed twice. A typo such as `colour:` now fails the build.
- **Library exports** in `tools/build-tokens.mjs`: `resolveColor()`, `resolveOverlay()`, `expandOverlays()`, `resolveTokens()`, `validateShapes()`, `distinctnessIssues()`, `oklab()`, `deltaE()`, `apcaContrast()`. 30 new self-test cases (44 in total).

### Removed

- ⚠️ **`accent_mix`** — folded into `overlay` (`selection` / `selected`).
- ⚠️ **`flavors.*.state.selection`** and `--vl-state-selection` — a third selection value that matched neither `accent_mix` nor any port. Use `overlay.selection`.
- ⚠️ **`workbench_color_roles.diff`** — the bare alphas are now `overlay.diff_*` recipes, gated like the rest.

### Deprecated

- **`selection()`** — still exported as plain colour math, but it is no longer the foundation's selection. Use `resolveOverlay(tokens, flavor, variant, 'selection')`.

### Port migration

- **fish** — iterate `shell_roles` (and `prompt_roles` for `fish_color_cwd`, `_user`, `_host`, `_status` …). Visible changes: `fish_color_param` → `fg`, `fish_color_selection` / `_search_match` gain a foreground and the new overlay backgrounds, `fish_color_match` moves off its ungated `semantic.info` fill, the selected pager row's prefix and description change. `tokens.accent_mix` no longer exists.
- **PowerShell** — iterate `shell_roles`. `Parameter` → `attr`, `Emphasis` → `fg` on `overlay.find_match`, `ListPrediction` → `fg`, `Selection` / `ListPredictionSelected` backgrounds from the overlay recipes. `tokens.accent_mix` no longer exists.
- **Starship** — read `prompt_roles` and `prompt_roles.language_hues` instead of `LANGUAGE_MODULE_HUE` and the per-variant choices in the template.
- **VS Code** — the editor's selection, inactive selection, line highlight, find match (+ border), find match highlight, word highlight (strong), diff and terminal-selection colours come from `overlay`; the port's own `ALPHA` steps for those go. `editor.findMatchHighlightBorder` / `terminal.findMatchHighlightBorder` come from `find_match_other.border`, and `terminal.selectionForeground` from `selection.terminal.foreground`.
- **Windows Terminal** — `selectionBackground` = `overlay.<variant>.selection.terminal.flat`, replacing the port's 30% `blendFlat`. If Windows Terminal can't set a selection foreground, note in the port's README that ANSI text on a selection is below AA.
- **Terminal selection, every terminal port** — set the selection foreground to `overlay.<variant>.selection.terminal.foreground` (VS Code `terminal.selectionForeground`, Alacritty `selection.text`, kitty `selection_foreground`, WezTerm `selection_fg`).

---

## [0.10.0] - 2026-09-13

Fixes five flavour × variant combinations on which a semantic token was the **same colour** as the accent, found by the Xfce port's phase-4 review ([vivid-life-xfce#3](https://github.com/vivid-life-theme/vivid-life-xfce/pull/3)) and measured here across all 24. Where it happened, the states the two tokens exist to distinguish were not distinguishable: a destructive button read exactly like a suggested one, and error text inside a selected row vanished at 1.00:1.

### Changed

- ⚠️ **Five accents move from shade 900 to 800** — `dawn-red` (`#7f1d1d` → `#991b1b`), `dawn-yellow` (`#713f12` → `#854d0e`), `dawn-green` (`#365314` → `#3f6212`), `noon-yellow` (`#713f12` → `#854d0e`), `noon-green` (`#365314` → `#3f6212`). Each still clears the accent-vs-bg floor (5.61 / 4.62 / 4.77 / 6.28 / 6.49 : 1 — less margin than 900 had, but 800 is the smallest step that clears). The accents moved rather than the semantics because dropping dawn's semantics to 800 would fail the existing semantic-vs-surface gate on `bg_sunk`. Downstream ports regenerate to pick this up; these five themes get a slightly lighter accent and nothing else changes value.
- **The accent-shade rule** (`tokens.json5` § 3) now says to step by the _smallest_ amount that clears — 800 before 900. The 800 rung was added after the rule was written, which is how dawn's warm hues ended up at 900 when 800 already cleared.

### Added

- **Semantic/accent collision gate** — `semanticAccentCollisions(tokens)` in `tools/build-tokens.mjs`, wired into `check()`. For every flavour, `danger`, `warning` and `success` must not share a shade with the accent for their own hue. Shade-index comparison (string-coerced, so `900` and `"900"` collide) against `semantic_shade` and `accent_shade` via the existing `semantic_hues` mapping. `info` is deliberately exempt: sharing the primary blue is conventional and makes nothing unsafe, so the one remaining match (`midnight-blue`) is accepted rather than moved. Two self-test cases, one of which collides on `info` specifically so the exemption cannot silently drop out.

---

## [0.9.0] - 2026-09-07

Closes [#14](https://github.com/vivid-life-theme/vivid-life-design-system/issues/14): selected tabs get an accent wash, and the foundation gets the token that was missing behind the question.

The kitchen sink held two treatments for the same state — tabs used an underline alone, while the app sidebar's active row used `color-mix(in srgb, var(--vl-accent) 18%, transparent)` plus a 3px accent bar. So a port mirroring "the" canonical selected pattern was picking one of two, and the wash percentage lived as a literal in a preview file rather than in the tokens. That's a foundation gap by the README's own rule 4, not a port-side bug.

### Added

- **`accent_mix`** (`tokens.json5` § 3e) — the two accent-derived tints that can't be authored per flavor, because they depend on the variant: `selection` (25% over `bg`) and `selected` (18% over `transparent`). `tools/build-css.mjs` now reads both from here instead of hard-coding 25%, so the recipe lives with the tokens. Emitted into `tokens.json` and `dist/tokens.js`, so ports read the percentages rather than copying them.
- **`--vl-state-selected`** — the selected-item wash, emitted in the variant block beside `--vl-selection`. Translucent on purpose: a selected row may sit on `bg`, `bg_soft` or `bg_inset`, and the tint composites over whichever it lands on.
- **`selectedWash({ surface, accent, mixPct })`**, exported from `tools/build-tokens.mjs` next to `selection()` / `hoverOver()` / `activeOver()`, for ports that bake values at build time. Native toolkits mostly lack `color-mix` — GTK3/4 CSS has `alpha()` and `mix()` but not `color-mix()`.
- **`accent_mix.selected.surfaces`** — the surfaces the wash is sanctioned for (`bg`, `bg_soft`, `bg_sunk`, `bg_overlay`, `bg_terminal`). A translucent tint composites over whatever it lands on, so the contract has to name those surfaces rather than leave a port to guess. `bg_inset` is deliberately excluded: Twilight's `#627084` is already at 4.62:1 for `fg` before any tint, so no percentage clears AA there — a port putting selected rows on it should use the accent bar plus a `state.hover` / `state.active` overlay instead.
- **CI gate for the wash** — `text.fg` must clear 4.5:1 on the resolved tint for all 24 (flavor, variant) combinations on **every** sanctioned surface, not just the canvas (worst case 5.20:1, Twilight/orange on `bg_soft`). On the canvas `text.fg_muted` must clear it too, and that is what pins 18%: Twilight sits at 4.81:1 and fails at 20%. Plus a structural check that `accent_mix` is well-formed and that every named surface exists on every flavor. Two `selectedWash` cases added to the self-test.

### Changed

- **Selected tabs in `preview/01-kitchen-sink.html`** now carry `--vl-state-selected` behind the existing underline and `--vl-fg` label (the sidebar's rows sit on `bg_sunk`; both are sanctioned surfaces). The underline stays load-bearing — at 18% the tint reaches only 1.21:1 against `bg` at worst (midnight/red), well below the 3:1 WCAG 1.4.11 asks of a standalone non-text indicator. The wash reinforces; it never signals alone.
- **The app sidebar's active row** reads `--vl-state-selected` instead of its hard-coded literal. Same rendered value, so nothing there moves visually.

No token value changed and no existing CSS variable was renamed or removed; `--vl-state-selected` is purely additive. The only visual difference anywhere is selected tabs gaining a tint.

Closes [#15](https://github.com/vivid-life-theme/vivid-life-design-system/issues/15): controls get a boundary that clears WCAG 1.4.11.

A user of the Xfce GTK3 port reported that buttons "have no space around them". Measuring it turned up a systematic gap rather than a port bug: on none of the four flavors could a control be given a 3:1 boundary with the tokens that existed. A `bg_soft` fill on a `bg` canvas peaks at 1.73:1 (Midnight) and bottoms out at 1.09:1 (Noon); `border.default` fails against every surface on every flavor, three of those combinations being the same hex as the surface behind them; `border.strong` tops out at 2.53:1 on Twilight. Only `text.fg_muted` cleared 3:1 everywhere, and a text-weight value as a 1px outline reads as a wireframe. Every toolkit port would have invented its own workaround — the Xfce port already had one precedent, its scrollbar slider on `text.fg_subtle`.

### Added

- **`control_boundary`** (`tokens.json5` § 3f) — the ruleset behind the new token: `min` (3, per WCAG 1.4.11) plus `surfaces`, the four a control actually lands on (`bg`, `bg_soft`, `bg_sunk`, `bg_overlay`). Emitted into `tokens.json` and `dist/tokens.js`, so a port reads the contract rather than rediscovering it. `bg_inset` is deliberately excluded — clearing 3:1 on Twilight's `#627084` would take ≈`#c9c9c9`, the text ramp — the same exemption it already carries from the semantic-vs-surface gate and the selected-item wash; controls on docked chrome take a `bg_soft` fill instead. `bg_scrim` is a backdrop and `bg_terminal` hosts no toolkit controls.
- **`border.control` / `--vl-border-control`** — the control-boundary outline, per flavor: Midnight `#8f8f8f`, Twilight `#a6a6a6`, Dawn `#636363`, Noon `#737373` (`gray.500`, the one flavor whose rule lands on a value it already had). Each is the grey closest to the surfaces it separates from that still clears 3:1 with headroom, so the line reads as chrome rather than text; all four sit at ≈3.2:1 on their tightest surface. The other three needed a dedicated literal because the palette has no rung in the range the criterion allows.
- **CI gate for control boundaries** — `tools/build-tokens.mjs` verifies `border.control` against every surface in `control_boundary.surfaces` on all four flavors (16 cells), the way it already verifies the accent-shade table, plus a structural check that the ruleset is well-formed, that every named surface exists on every flavor, and that no flavor is missing `border.control`.

### Changed

- **`preview/01-kitchen-sink.html`** draws its interactive controls — secondary button, text input, select, textarea, toggle, and the flavor/variant pills in the page chrome — with `--vl-border-control` instead of `--vl-border`, and the Borders reference row gained a fourth swatch for it. Dividers, cards, and panel edges keep `--vl-border`: that token's job is unchanged.

No token value changed and no existing CSS variable was renamed or removed; `border.control` is purely additive. The visual difference is the one the issue asked for — control outlines are now visible on every flavor.

---

## [0.8.0] - 2026-09-04

### Added

- **Five window-button glyphs** in the vendored Lucide subset (`assets/glyphs/`): `chevron-up` (shade), `square` (maximize), `copy` (restore, maximize-toggled), `pin` (stick) and `pin-off` (unstick, stick-toggled). Path data is Lucide 1.40.0 verbatim, ISC-licensed. They complete the nine-glyph set an Xfwm4 window-title-button port needs — `menu`, `minus`, `x` and `chevron-down` were already vendored — so the port draws from the subset rather than hand-encoding path data. Additive only: no token, build or packaging change, and `assets/glyphs/` was already covered by the `files` array and the `./assets/*` exports entry (27 glyph files → 32).

## [0.7.0] - 2026-09-01

Closes [#7](https://github.com/vivid-life-theme/vivid-life-design-system/issues/7): the four flavors are now distinguishable in a standalone terminal emulator.

`bg_terminal`'s two dark values sat ΔL\* 5.0 apart and its two light values ΔL\* 3.5 apart — invisible in a port that shows no other surface. The cause ran deeper than one token: the 16-color ANSI palette was a 2-set system (one dark set shared by Midnight and Twilight, one light set shared by Dawn and Noon), so the pairs differed in 2 and 3 of 16 slots respectively. Giving each flavor its own shade rung fixes the palette and frees `bg_terminal` to spread to ΔL\* 18.5 / 15.1 — at or above the editor-canvas spread that already reads as flavor identity. No contrast guarantee was relaxed: every `ansi.*` slot still clears 4.5:1 against its flavor's `bg_terminal`, minus the same reverse-video anchors as before.

Also closes [#9](https://github.com/vivid-life-theme/vivid-life-design-system/issues/9): `flavors.*.syntax` and `flavors.*.semantic` are derived rather than hand-authored.

Both were pure hue + shade lookups — 16 values per flavor, 64 across the four — and the README already stated that the hue half never varies by flavor. It was nonetheless re-typed in each flavor block, with nothing gating that the four stayed in agreement. They now follow the same shape `accent_shade` and `ansi_shade` already use: one shared hue map plus a per-flavor shade row.

The win is not a smaller value count (a flavor's 16 authored colors become 15 shade numbers). It is that the hue map is now declared **once** instead of being re-implied four times, so cross-flavor hue drift is structurally impossible rather than hand-checked, and the per-slot decision shrinks from "pick a hue and a shade" to "pick a shade". **No token value changed** by the syntax/semantic refactor itself — `colors_and_type.css` is byte-identical to the pre-refactor state and the `flavors` subtree of `tokens.json` is unchanged down to key order.

### Added

- **`800` palette tier** for all 7 hues plus the cyan extension — Tailwind v3 defaults (`#991b1b`, `#9a3412`, `#854d0e`, `#3f6212`, `#1e40af`, `#6b21a8`, `#262626`, `#155e75`). Purely additive: no existing palette value moved. It exists because Dawn's ANSI normal set needs a rung that clears 4.5:1 on a `#d4d4d4` canvas while leaving `900` free for the bright set.
- **`ansi_shade`, `ansi_hues`, `ansi_exempt`** — the terminal counterpart of `accent_shade`: flavor × ANSI hue → normal / bright shade, resolved against `surface.bg_terminal`. `ansi_hues` maps ANSI slot names (`magenta`, `cyan`) onto palette hues; `ansi_exempt` lists the reverse-video anchors excused from the contrast gate.
- **`syntax_hues` + `syntax_shade`** — flavor × syntax slot → shade. Keyed by slot rather than hue, because `number`/`parameter` (both orange) and `string`/`attr` (both green) share a hue but not a rung. `comment` is not shade-driven: its hue entry is the text-ramp alias `fg_subtle`, which is where comment grey already lived on all four flavors (two of them sit on values deliberately outside the palette).
- **`semantic_hues` + `semantic_shade`** — flavor × role → shade, same shape, four roles.
- **`expandShadeTables(tokens)`**, exported from `tools/build-tokens.mjs` and applied inside `loadTokens()`. Ports using `loadTokens` see the derived groups exactly as before; ports reading `tokens.json` see no change at all.
- **CI gates in `tools/build-tokens.mjs`** for all three shade rulesets: the ANSI gate fails the build if any `flavors.*.ansi` entry drifts from `ansi_shade`, or if any non-exempt `ansi.*` color drops below 4.5:1 against its flavor's `bg_terminal`; the syntax/semantic gates fail on a shade entry for a slot that resolves from the text ramp instead, a shade entry for a slot its hue map no longer has, or a `syntax_tokens.core` slot missing from `syntax_hues`. Nothing checked the 16-color ANSI set before — the "verified ≥4.5:1" claims from #5 were hand-computed and would have gone stale silently on the next shade edit.

### Changed

- **`twilight.surface.bg_terminal`** `#171717` → `#333333`. A dedicated literal between `bg_sunk` and `bg`, so the embedded terminal panel keeps a fill distinct from the editor canvas (`#404040`) while the standalone case gains ΔL\* 18.5 from Midnight.
- **`dawn.surface.bg_terminal`** `#f5f5f5` → `#d4d4d4` (now `bg`, was `bg_soft`). Inherits the accent-shade table's own contrast guarantee, since this is the surface that table is verified against. Trade-off: on Dawn the embedded terminal panel no longer differs from the editor canvas by fill — it reads from its `bg_inset` chrome and border instead. Dawn's ANSI can't go lighter than `#d2d2d2` without dropping below AA, and everything above that collides with Noon.
- **`twilight.ansi`** — chromatic normals `500` → `300`, brights `300` → `100`. Twilight is now the pastel dark flavor to Midnight's vivid one, and its `bright_*` slots stop duplicating their normal counterparts.
- **`dawn.ansi`** — chromatic normals `700` → `800`. Brights stay at `900`.
- **`twilight.ansi.bright_black`** `#878787` → `#a3a3a3`, and **`dawn.ansi.bright_black`** `#656565` → `#525252`. The #5 literals were tuned to the old `bg_terminal` values and cleared only 3.5:1 / 3.9:1 against the new ones. Both replacements are values the flavor already uses for `fg_subtle` / `syntax.comment`, and both clear 5.0:1+.
- **`midnight.border.subtle`** is now `$palette.gray.800` instead of the literal `#262626` — same color, but no longer "below palette" now that the `800` tier exists.

Ports that read `flavors[flavor].ansi` and `surface.bg_terminal` from the token data pick this up on a rebuild. Ports that hard-coded terminal colors need to re-read.

---

## [0.6.0] - 2026-08-26

Closes [#5](https://github.com/vivid-life-theme/vivid-life-design-system/issues/5): terminal-emulator backgrounds now have a verified-safe surface token.

### Added

- New `surface.bg_terminal` token, one per flavor — the first surface tier proven (by exhaustive contrast check, not just hex equality) to clear 4.5:1 against every `ansi.*` color on that flavor, except the slot(s) every real terminal scheme leaves near-invisible against its background by convention: `ansi.black` on dark flavors; `ansi.bright_white` on light flavors; and, on dawn specifically, `ansi.white` too (already close to `bg_soft` before this change). It's an alias — `bg_sunk` on midnight/twilight, `bg_soft` on dawn/noon — not a new hue.

### Changed

- `ansi.bright_black` on `midnight`, `twilight`, and `dawn` — was a `$palette.gray.*` reference that only cleared 1.9–4.4:1 against the flavor's now-designated `bg_terminal`. Replaced with a dedicated literal value (`#878787` for midnight/twilight, `#656565` for dawn) chosen to clear ≥4.9:1, without moving the shared `gray.500`/`gray.700` steps used elsewhere (borders, muted text, other surfaces). `noon`'s `ansi.bright_black` already cleared AA (4.7:1) and is unchanged.

---

## [0.5.0] - 2026-08-26

New surface token for docked structural chrome (sidebar, panel, terminal, status bar), so ports can visually separate it from the editor canvas instead of the two reading as the same background.

### Added

- New `surface.bg_inset` token, one per flavor — a fixed, low-saturation cool-slate tint (not accent-derived, so it doesn't shift per variant and doesn't compete with syntax/ANSI hues). Exempt from the semantic-vs-surface WCAG gate: alert/banner colors keep rendering on `bg`/`bg_soft`, never directly on `bg_inset` — see README § Caveats.

### Changed

- `tools/build-tokens.mjs` — the semantic-vs-surface contrast check now excludes `bg_inset` alongside `bg_scrim`.

---

## [0.4.0] - 2026-06-27

IDE port guidance: semantic tokens, workbench color roles, and comprehensive scope recommendations sourced from syntax-highlighting best practices.

### Added

- New `semantic_token_recommendations` section in `tokens.json5` / `tokens.json` — maps all 23 LSP semantic token types and 10 modifiers to design-system slots. Ports should define `semanticTokenColors` alongside `tokenColors`; semantic rules take precedence when a language server is active.
- New `workbench_color_roles` section — maps severity signals (error/warning/info/success), git decorations, diff editor alpha values, and bracket-pair colorization cycle to design-system tokens. Use `alphaOver()` from `tools/build-tokens.mjs` to bake diff background hex values at port build time.
- `scope_recommendations` expanded from 5 to 37 entries — all 12 core slots and all 25 extended tokens now have canonical TextMate scope lists for VS Code `tokenColors`.
- New extended tokens: `event` (named events/signals → `function`) and `label` (goto/break labels → `fg` italic).

### Fixed

- `decorator` extended token: was plain `"function"`, now `{ color: "function", style: ["italic"] }` — decorators are meta-layer annotations, not runtime calls.
- `builtin` extended token: was plain `"function"`, now `{ color: "function", style: ["italic"] }` — built-ins are provided, not authored ("not yours").
- `heading` extended token: was plain `"keyword"`, now `{ color: "keyword", style: ["bold"] }` — headings are structural anchors; bold is the right signal.

---

## [0.3.0] - 2026-05-27

Resolves [#2](https://github.com/vivid-life-theme/vivid-life-design-system/issues/2) — syntax-highlighting semantics restructure observed against established themes (Dracula).

### Added

- ⚠️ New core syntax slot: `parameter` (emits `--syn-parameter` per flavor, italic via extended map). Total core slots: 11 → 12.
- New extended-map entries: `lang_var` (this/self/super), `emphasis` (tinted italic), `strong` (tinted bold), `invalid`, `invalid_deprecated`, `doc_keyword`, `doc_type`, `doc_param`.
- New `scope_recommendations` block in `tokens.json5` — machine-readable TextMate-scope guidance for ports (covers issue #2 items 5, 6, 9).
- Markdown / asciidoc / rst `emphasis` and `strong` now ship with both color and style (yellow + italic, orange + bold respectively), matching the Dracula tinted-emphasis pattern.

### Changed

- ⚠️ `attr` slot color reassigned in all four flavors: was yellow (collided with `type`), now green family (`green.300` on dark, `green.700` on light). Ports that rendered against `--syn-attr` will now show green instead of yellow.
- ⚠️ `decorator` extended-map target changed from `type` → `function`. Decorators are call-site annotations, not type declarations.
- ⚠️ `property` extended-map target changed from `tag` → `fg`. `obj.foo` now reads as a plain identifier rather than colliding with function/tag blue.
- `syntax_tokens.extended` map shape expanded: entries may now be either a string (color target shorthand) or an object `{ color?, style? }`. Short string form remains valid (back-compat).
- Extended-map target vocabulary expanded: `fg_muted`, `fg_subtle`, `fg_disabled`, `semantic.success|warning|danger|info` are valid targets alongside core-slot names.

### Notes for ports

- Item 6 (`variable.other.constant.{js,ts,tsx}` should fall through to `fg`, not `constant`) is a port-side TextMate-scope concern. See `scope_recommendations.fg_fallthrough_jsts` in `tokens.json` for the recommended scope list.
- The new `parameter` slot's italic styling is delivered via `syntax_tokens.extended.parameter.style` — ports that resolve only `flavors.*.syntax.parameter` get the color, but must read the extended map for the italic.

---

## [0.2.1] - 2026-05-26

### Fixed

- Semantic colors (`--vl-success`, `--vl-warning`, `--vl-error`, `--vl-info`) are now WCAG AA compliant on all four flavor surfaces

### Changed

- Added Prettier pre-commit hook; reformatted codebase with default settings
- Harmonized README badges with organization profile
- Added `npm install` command to downstream-ports documentation
- Documented `publish.yml` workflow in CLAUDE.md config table

---

## [0.2.0] - 2026-05-26

Initial npm release. The token system existed before this version; this is the first release published to the registry.

### Added

- 4-flavor × 6-variant color system — 24 themes (Midnight · Twilight · Dawn · Noon × Red · Orange · Yellow · Green · Blue · Purple), all WCAG AA (≥ 4.5:1)
- Syntax token map — 11 core slots + 15 extended tokens with fallback resolution
- UI tokens — surfaces, text, borders, interactive states, semantic roles, accent-on
- Typography — Atkinson Hyperlegible Next + Mono (OFL-1.1, locally bundled), 11-style type scale
- Spacing, radii, shadows, motion tokens
- Build toolchain — `tokens.json5` → `tokens.json` + `dist/tokens.js` + `colors_and_type.css`; WCAG check on every build
- Reference preview cards — kitchen sink + 5 topic pages, live across all 24 themes
- Brand assets — logo, wordmark, icon set (6 sizes, 4 per-flavor variants)
- Handoff skill (`handoff/SKILL.md`) for downstream ports

---

[unreleased]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.15.1...HEAD
[0.15.1]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.14.2...v0.15.0
[0.14.2]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.14.1...v0.14.2
[0.14.1]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.13.1...v0.14.0
[0.13.1]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/vivid-life-theme/vivid-life-design-system/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/vivid-life-theme/vivid-life-design-system/releases/tag/v0.2.0
