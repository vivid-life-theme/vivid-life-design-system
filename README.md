<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/wordmark-dark.svg" />
    <img src="assets/wordmark.svg" height="48" alt="Vivid Life Theme" />
  </picture><br>
  Design System
</p>
<p align="center">
  <img src="https://img.shields.io/badge/WCAG-AA%20%E2%9C%93-22c55e" alt="WCAG AA" />
  <img src="https://img.shields.io/badge/license-MIT-3b82f6" alt="License: MIT" />
  <img src="https://img.shields.io/npm/v/%40vivid-life-theme%2Fdesign-system?color=a855f7&label=npm" alt="npm" />
  <img src="https://img.shields.io/badge/dependencies-none-737373" alt="No dependencies" />
</p>

> A multi-flavor color scheme system. 4 flavors × 6 variants = 24 themes. WCAG AA verified.

This repository is the **foundation** for a family of themes. It isn't a theme for any one app; think of it as the upstream everyone else pulls from. The ports (VS Code, terminals, shells, the Xfce desktop, Claude Code, and whatever comes next) read their colors, type, spacing and component rules from **this** project and emit native theme files.

```txt
   THIS REPO                                  DOWNSTREAM PORTS
   ─────────                                  ────────────────
   tokens.json5  (single source of truth)
        │                                     vivid-life-vs-code
        ├── tokens.json                       vivid-life-claude-code
        ├── dist/tokens.js                    vivid-life-windows-terminal
        ├── colors_and_type.css               vivid-life-xfce4-terminal
        ├── fonts/                            vivid-life-fish
        └── assets/                           vivid-life-powershell
                                              vivid-life-starship
                                              vivid-life-xfce       …
```

Every port is its own GitHub repo and its own Claude Code project; the [org profile](https://github.com/vivid-life-theme) lists them with install one-liners. **If a port needs a color, type or spacing value that isn't defined here, that's a foundation gap.** Fix it here, regenerate, and the port re-reads. Duct tape in a port is just technical debt with a bow on it. (We've all shipped a gift-wrapped `#ff00ff` at some point. Don't.)

<br />

<p align="center">
  <img src="assets/accent-grid.svg" alt="4 flavors × 6 variants = 24 themes · all WCAG AA" />
</p>

<p align="center"><sub>4 flavors × 6 variants = 24 themes · all WCAG AA</sub></p>

---

## Contents

- [Contents](#contents)
- [Features](#features)
- [Preview](#preview)
- [The system at a glance](#the-system-at-a-glance)
  - [Source palette](#source-palette)
  - [4 flavors (= 4 syntax color schemes)](#4-flavors--4-syntax-color-schemes)
  - [6 accent variants (per flavor)](#6-accent-variants-per-flavor)
  - [Accent-shade ruleset](#accent-shade-ruleset)
  - [`--vl-accent-on`](#--vl-accent-on)
  - [Frame](#frame)
  - [Overlays](#overlays)
  - [Selected-item wash](#selected-item-wash)
  - [Control boundaries](#control-boundaries)
  - [Syntax token map (per flavor)](#syntax-token-map-per-flavor)
  - [ANSI palette (per flavor)](#ansi-palette-per-flavor)
  - [Distinctness and APCA](#distinctness-and-apca)
  - [Shell roles](#shell-roles)
  - [Prompt roles](#prompt-roles)
  - [App roles](#app-roles)
- [Typography](#typography)
- [Build flow](#build-flow)
- [Files](#files)
- [Naming convention](#naming-convention)
- [For downstream ports](#for-downstream-ports)
  - [Claude Code skill (optional)](#claude-code-skill-optional)
- [Brand mark](#brand-mark)
  - [Per-flavor variants](#per-flavor-variants)
- [Iconography](#iconography)
- [Caveats](#caveats)
- [Provenance](#provenance)

---

## Features

- **24 themes** — 4 flavors (Midnight · Twilight · Dawn · Noon) × 6 accent variants (Red · Orange · Yellow · Green · Blue · Purple), all WCAG AA
- **Syntax token map** — 12 core slots + 26 extended, stable shape across all flavors
- **UI tokens** — surfaces, text (with a 3:1 faint step), borders, interactive states, semantic roles, accent-on
- **Overlay recipes** — selection, find match, word highlight, diff, selected-item wash; resolved to hex per theme, with syntax contrast gated on every one (4.5:1, or 3:1 on the short-lived selection and highlights)
- **Shell, prompt & app roles** — one answer for "what colour is an option flag / a staged file / plan mode / the subagent called pink", shared by every shell, prompt and terminal-app port
- **Typography** — [Atkinson Hyperlegible Next + Mono](https://www.brailleinstitute.org/freefont) (OFL-1.1, locally bundled)
- **Spacing · radii · shadows · motion** — complete foundation token set
- **Brand assets** — logo, wordmark, icon set at 6 sizes
- **Reference cards** — kitchen sink + 5 preview pages, live across all 24 themes

---

## Preview

<table align="center">
  <tr>
    <td align="center">
      <img
        src="assets/screenshots/kitchen-sink-midnight.png"
        width="380"
        alt="Midnight · Purple"
      /><br /><sub>Midnight · Purple</sub>
    </td>
    <td align="center">
      <img
        src="assets/screenshots/kitchen-sink-twilight.png"
        width="380"
        alt="Twilight · Yellow"
      /><br /><sub>Twilight · Yellow</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img
        src="assets/screenshots/kitchen-sink-dawn.png"
        width="380"
        alt="Dawn · Blue"
      /><br /><sub>Dawn · Blue</sub>
    </td>
    <td align="center">
      <img
        src="assets/screenshots/kitchen-sink-noon.png"
        width="380"
        alt="Noon · Red"
      /><br /><sub>Noon · Red</sub>
    </td>
  </tr>
</table>

> Open [`preview/01-kitchen-sink.html`](preview/01-kitchen-sink.html) locally to interact with all 24 themes. It has everything except the actual sink.

---

## The system at a glance

### Source palette

Seven hues, six shades each — Tailwind v3 defaults at `900 / 800 / 700 / 500 / 300 / 100`:

<p align="center">
  <img src="assets/palette.svg" alt="Source palette: 7 hues × 6 shades (900–100; the 950 tier is not shown) plus Cyan extension" />
</p>

The `800` tier exists for one job: the light-flavor ANSI normal set (see [ANSI palette](#ansi-palette-per-flavor)). On Dawn's `bg_terminal` the `700` tier can't clear 4.5:1 and `900` is already spoken for by the bright set, so `800` is the only rung that keeps normal and bright distinct. It's a Tailwind v3 default like every other shade here — adding it moved no existing value.

Cyan is reserved for places where the protocol or convention _explicitly_ requires cyan — terminal ANSI `cyan` / `bright-cyan`, diff hunk headers (per `git diff` tradition). Not in the 6-hue variant axis; not in the default syntax-token map.

### 4 flavors (= 4 syntax color schemes)

Each flavor uses one of four greys as its canvas (`900`, `700`, `300` and `100` of the neutral ramp):

<p align="center">
  <img src="assets/flavors-table.svg" alt="4 flavors: Midnight, Twilight, Dawn, Noon" />
</p>

`#737373` was rejected as a background — it fails WCAG AA against any foreground option. It still appears as `border.strong` on Midnight and Noon.

### 6 accent variants (per flavor)

`Red · Orange · Yellow · Green · Blue · Purple` — applied as `<body class="vl-midnight variant-purple">`.

**The variant only sets `--vl-accent`** (cursor, link, focus ring, button fill, badge), the [frame](#frame) colour, and the accent-hued [overlays](#overlays) derived from it. It does **not** repaint syntax tokens. (Catppuccin's model — keeps a file's "shape" identical across variants.)

### Accent-shade ruleset

For each (flavor, hue) the shade is auto-picked:

> _Pick the shade in the opposite half of the lightness scale from the bg, one step in from the extreme (300/700) by default. Step further only when the hue's intrinsic luminance is too close to the background — and step by the smallest amount that clears: 800 before 900 on the dark side._

Resolved table (all 24 combinations ≥ 4.5 : 1 WCAG AA):

<p align="center">
  <img src="assets/accent-shade-table.svg" alt="Accent-shade table: 6 hues x 4 flavors, all WCAG AA" />
</p>

The accent-shade table is verified by `tools/build-tokens.mjs` on every build. Any change that drops a combination below 4.5:1 prints a warning.

### `--vl-accent-on`

The readable text color for use _on_ `--vl-accent` (e.g. a primary button's label). The rule is delightfully clean:

- **Dark flavors** (Midnight, Twilight) → bright accents → **dark text** (`gray-900`)
- **Light flavors** (Dawn, Noon) → deep accents → **light text** (`gray-100`)

Ports read it as `flavors[flavor].accent_on` (or the colour target `accent_on`). The build gates it at 4.5:1 on all six accents of its flavor and on the four semantic colours, which apps use as badge fills. The tightest pair is Midnight / Red at 4.76:1.

Don't compute it with `readableOn(accent)`. Before [issue #22](https://github.com/vivid-life-theme/vivid-life-design-system/issues/22) that helper split at luminance 0.5, far from the real crossover (≈ 0.18), and picked light text on six accents — 1.76:1 on Midnight's `yellow.500`. It now picks whichever side has the higher contrast, but the token is the contract.

### Frame

Vivid Life is a one-strong-colour theme. The work areas — editor and terminal — keep the flavor's grey, and the variant's colour goes into the **frame** around them: title bar, activity bar, tab strip, status bar, sidebar, and the tab row of a bottom panel. `tokens.json5 → frame` holds one recipe per flavor, and the build emits the result per theme as `flavors.<flavor>.frame.<variant>` = `{ bg, accent_text }`, and in CSS as `--vl-frame` / `--vl-frame-accent-text` on each `.vl-<flavor>.variant-<variant>`.

The rule: each flavor takes the frame shade that gives the clearest lightness step from its own editor background. Except Dawn, which is set apart by hue (see below).

| Flavor   | Frame                                                     | Step from `bg`        |
| -------- | --------------------------------------------------------- | --------------------- |
| Midnight | 50/50 mix of the variant's `900` and `950`                | 1.39–1.59:1           |
| Twilight | the variant's `950`                                       | 1.41–1.56:1           |
| Dawn     | pastel, OKLCH L 0.91 / C 0.05, hue of the variant's `500` | 1.12–1.15:1, brighter |
| Noon     | pastel, OKLCH L 0.86 / C 0.05, hue of the variant's `500` | 1.39–1.43:1           |

The light-flavor pastels are computed, not palette shades: they sit near Tailwind's `200`, but the plain `200` is uneven (1.07:1 for yellow and green on Noon). Dawn's frame is the one that goes the other way, brighter than its mid-grey canvas: a darker pastel would drop Dawn's `success` and `warning` (git decorations in a sidebar), and `fg_muted` on a hovered or pressed row, below 4.5:1. It is also the one frame set apart by hue rather than lightness, and is listed in `frame.step_exempt`: a frame bright enough for the 1.35:1 step is near white, where sRGB leaves red, blue and purple almost no colour ([#37](https://github.com/vivid-life-theme/vivid-life-design-system/issues/37)). On a dark flavor the yellow frame is brown; that's what dark yellow is.

**Rules for ports:**

- Text on the frame is `fg`, `fg_muted` or `fg_frame_dim`. Never `fg_subtle`: it measures 3.96–4.52:1 on Midnight's frames, so inactive tab labels and sidebar descriptions take `fg_muted`.
- Gitignored files in a sidebar take `fg_frame_dim`, normal file names `fg`, so ignored ones recede. `text.fg_frame_dim` (`--vl-fg-frame-dim`) is the dimmest grey that clears 4.5:1 on the frame and on a hovered, pressed or selected row over it, for every variant: `#c4c4c4` on Midnight, `#b0b0b0` on Twilight, `#4f4f4f` on Dawn, `#464646` on Noon. It isn't a rung of the text ramp and is gated on the frame only, so don't use it elsewhere.
- Accent-hued _text_ on the frame (a search match in a file tree) uses `frame.<variant>.accent_text`, not the accent. On Midnight-red and Midnight-orange the accent reaches only 3.42 / 4.35:1 there, so `accent_text` steps to the hue's `300`.
- The accent itself is fine on the frame for bars, badges and indicators (≥ 3:1), except next to the selected-item wash: the accent bar of a selected row in a frame-coloured sidebar uses `accent_text`. The plain accent drops to 2.7:1 against the wash on Midnight-red and Noon-orange; `accent_text` is gated at 3:1 there.
- A panel that hosts a terminal draws its tab row in the frame colour and the terminal in `bg_terminal`. That strip of frame is what separates terminal and editor, which share one background.
- Controls on the frame (a search box in a sidebar) take a `bg_soft` fill; `border.control` is not gated against the frame.

The build gates `fg`, `fg_muted`, `fg_frame_dim` (also on the hover, active and selected washes), the four semantic colours, every `workbench_color_roles.git` role, `accent_text` and the selected-item wash at 4.5:1 on every frame, the accent at 3:1, and the step from `bg` at `frame.min_step` (1.35:1) except on flavors in `frame.step_exempt`. Design and rationale: [frame-colours design](docs/superpowers/specs/2026-11-16-frame-colours-design.md).

### Overlays

Everything that sits behind text — selection, the current line, find matches, word highlights, diff tints, the selected-item wash — is a recipe in `tokens.json5 → overlay`: a colour target and an alpha per flavor, optionally a border. The build resolves every recipe for all 24 themes and emits both halves:

```js
tokens.flavors.midnight.overlay.purple.selection;
// → { color: "#d8b4fe", alpha: 0.25, flat: "#473e51", hexa: "#d8b4fe40",
//     terminal: { flat: "#473e51", foreground: "#f5f5f5" } }
```

A target with alpha support (VS Code, CSS) uses `hexa` (`#rrggbbaa`, `color` at `alpha`); one without it (Windows Terminal, fish, PSReadLine) uses `flat`. Both land on the same colour. In CSS each is a `--vl-overlay-<name>` variable on the `.vl-<flavor>.variant-<variant>` pair, written as `#rrggbbaa`; `--vl-selection` and `--vl-state-selected` remain as aliases.

| Overlay                                      | Hue family  | Gated as |
| -------------------------------------------- | ----------- | -------- |
| `selection`, `inactive_selection`            | accent      | code 3:1 |
| `line_highlight`                             | grey        | code     |
| `hover_tint`                                 | accent      | code     |
| `find_match`, `find_match_other` (+ borders) | yellow      | code     |
| `word_highlight_read`, `_write`              | cyan        | code     |
| `diff_{inserted,removed}_{line,text,gutter}` | green / red | code     |
| `diff_{inserted,removed}_dimmed`             | green / red | code     |
| `panel`                                      | grey        | code     |
| `selected`                                   | accent      | ui       |
| the port-side washes below                   | various     | per role |

**Code overlays keep code readable.** Every syntax slot, `fg`, `fg_subtle` and the four semantic colours must clear 4.5:1 on every code overlay, for all six variants. That gate is what decides the recipes, and it forces one rule:

> _Dark flavors tint with the 900 rung — a deep hue at or below the canvas luminance. Light flavors tint with the 100 / 300 rung — a pale hue at or above it._

**The exception is the selection on the dark flavors.** A selection is a short-lived signal: that it shows matters more than how readable the text inside it is at that moment. A 900-rung selection kept 4.5:1 but read as a dark smudge rather than the variant's colour. So on Midnight and Twilight `selection` is 25 % of the accent over `bg` and `inactive_selection` 15 %, and both roles carry `text_min: 3`: every code colour clears 3:1 on them (worst: comment grey at 3.55:1 on Midnight, 3.10:1 on Twilight). `app_roles` surfaces drawn on a selection follow the same minimum. Every other code overlay keeps 4.5:1, and the terminal selection foreground keeps 4.5:1 too. Sepp's Workshop made the same call after its users found a dark selection too hard to see; see the [frame-colours design](docs/superpowers/specs/2026-11-16-frame-colours-design.md).

#### Port-side washes and gate classes

Every translucent colour a port used to decide itself is a recipe too ([issue #28](https://github.com/vivid-life-theme/vivid-life-design-system/issues/28)). A port keeps no alpha table: it maps its keys onto these roles and reads `hexa` or `flat`. Each role has exactly one gate class (`overlay.roles.<name>.behind`), and the build fails on a role without one:

| Class     | Gated                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `code`    | every syntax colour, `fg`, `fg_subtle` and the semantic colours on the flat, at 4.5:1 or the role's `text_min` |
| `ui`      | the roles in `text` on every surface in `surfaces` at 4.5:1; `text_on` limits a role to some surfaces          |
| `surface` | as `ui`, plus visible: ΔE ≥ 5 from every surface                                                               |
| `mark`    | non-text: ΔE ≥ 5 from every surface, and `contrast_min` where set                                              |
| `fill`    | `accent_on` (or a text role) on the solid flat at 4.5:1                                                        |

`surfaces` may name `frame`; `resolveOverlay(…, { surface: "frame" })` composites over the variant's frame.

| Role                                                            | Class    | Recipe                                               | VS Code keys                                                                                                                                                                                                                                    |
| --------------------------------------------------------------- | -------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `find_range`                                                    | code 3:1 | accent 10 %                                          | `editor.findRangeHighlightBackground`                                                                                                                                                                                                           |
| `highlight`                                                     | code 3:1 | accent 15 %                                          | `editor.selectionHighlightBackground`, `editor.hoverHighlightBackground`, `notebook.symbolHighlightBackground`                                                                                                                                  |
| `symbol_highlight`                                              | code 3:1 | accent 20 %                                          | `editor.symbolHighlightBackground`, `editorBracketMatch.background`, `peekView*.matchHighlightBackground`                                                                                                                                       |
| `merge_current`                                                 | code     | blue, direction rule                                 | `merge.currentContentBackground`                                                                                                                                                                                                                |
| `diff_inserted_line` / `line_highlight` (reused)                | code     | —                                                    | `merge.incomingContentBackground` / `merge.commonContentBackground`                                                                                                                                                                             |
| `stack_frame`, `stack_frame_focused`                            | code     | yellow, direction rule                               | `editor.stackFrameHighlightBackground`, `editor.focusedStackFrameHighlightBackground`                                                                                                                                                           |
| `merge_{current,incoming,common}_header`                        | ui       | info / success 15 %, fg_subtle 20 %                  | `merge.*HeaderBackground`                                                                                                                                                                                                                       |
| `validation_{error,warning,info}`                               | ui       | semantic 6 %; the coloured border carries the signal | `inputValidation.*Background`                                                                                                                                                                                                                   |
| `input_option_active`, `slash_command`                          | ui       | accent 9 %, ANSI cyan 8 %                            | `inputOption.activeBackground`, `chat.slashCommandBackground`                                                                                                                                                                                   |
| `hover`, `active`                                               | surface  | `gray.100` (dark) / `gray.950` (light), 9–14 %       | hover and pressed rows, tabs, menus and controls (`list.hoverBackground`, `statusBarItem.hoverBackground` / `activeBackground`, `chat.requestBubbleHoverBackground`, …); supersede `flavors.*.state` for these, but not behind code (see below) |
| `ruler_find`, `mark`, `minimap_selection`, `minimap_occurrence` | mark     | accent 60 / 40 / 25 / 20 %                           | overview-ruler and minimap marks                                                                                                                                                                                                                |
| `mark_inserted`, `mark_removed`                                 | mark     | success / danger 40 %                                | `diffEditorOverview.*Foreground`                                                                                                                                                                                                                |
| `terminal_decoration`                                           | mark     | fg_subtle 40 %                                       | `terminalCommandDecoration.defaultBackground`                                                                                                                                                                                                   |
| `slider`, `slider_hover`, `slider_active`                       | mark     | fg_subtle 30 / 50 / 80 %, active ≥ 3:1               | `scrollbarSlider.*`                                                                                                                                                                                                                             |
| `minimap_slider`, `_hover`, `_active`                           | mark     | fg_subtle 20 / 30 / 50 %                             | `minimapSlider.*`                                                                                                                                                                                                                               |
| `button_hover`                                                  | fill     | the accent's emphasis step, solid                    | `button.hoverBackground`, `extensionButton.prominentHoverBackground`                                                                                                                                                                            |
| `warning_hover`                                                 | fill     | `semantic.warning`'s emphasis step, solid            | `statusBarItem.prominentHoverBackground`                                                                                                                                                                                                        |

**Behind code, no `surface` wash.** A port that used `state.hover` behind code takes a code overlay instead: `editor.rangeHighlightBackground` → `highlight`, `notebook.cellHoverBackground` and `notebook.focusedCellBackground` → `line_highlight`. `hover` over code would drop Dawn's `function` colour to 3.68:1. `activityBar.activeBorder` (accent at 90 % in the VS Code port) takes the plain accent: no recipe.

The short-lived editor highlights follow the selection's 3:1 rule: no accent tint behind code reaches 4.5:1 at any alpha, because syntax colours sit just above 4.5:1 on `bg`. Backgrounds code is read on for longer (merge, stack frames) keep 4.5:1 and the direction rule. Design and measurements: [overlay-recipes design](docs/superpowers/specs/2026-11-16-overlay-recipes-design.md).

#### Telling overlays apart

Contrast for the text on an overlay says nothing about whether the overlay itself shows. `distinct.overlay` gates that in OKLab, per theme:

- `selection` and `find_match` sit at least 5 (`related_min`) from `bg`, and the selection at least 5 from `bg_terminal` too. Dawn is the tightest at 6.96: its selection is already `accent.100` at full opacity, the palette's lightest rung, and the syntax gate leaves no room to darken it.
- A selection (active or inactive) and a find match (current or other) are on screen together, so each pair is either 7 (`min`) apart by fill, or one of the two carries a border that clears 3:1 against both fills.

The border is the only option on the dark flavors. The comment grey caps how far any overlay may lift the canvas, and when the selection was `accent.900`, the Yellow variant's selection had the same hue as the find match: Midnight/Yellow and Twilight/Yellow had **identical** selection and find-match fills. The tinted selection now lightens the canvas while the find match darkens it, but the borders stay. So both find overlays are outlined: the current match in `semantic.warning`, every other match in a quieter yellow rung (`yellow.500` dark, `yellow.700` light) that clears 3:1 against `bg`, its own fill and either selection on every flavor (tightest: Dawn at 3.32:1). Every overlay border is also gated against its own fill, not just `bg`.

#### Terminal selection

`selection` and `inactive_selection` are also drawn behind terminal output, composited over `bg_terminal`, and their role carries a `terminal_foreground` (`fg`): **a terminal redraws selected text in `fg`** rather than leaving its ANSI colours on the tint. The build emits both as `overlay.<variant>.selection.terminal = { flat, foreground }` and gates the pair at 4.5:1 — the worst case is 8.83:1 (Twilight).

Keeping the ANSI colours on the selection instead isn't possible. Midnight's and Noon's normal rows sit just above 4.5:1 on `bg_terminal` (Noon's `bright_black` at 4.61:1, Midnight's `magenta` at 4.53:1), so any tint all sixteen survive is close to invisible. With the current recipes, 86 (ANSI colour, variant) pairs fall below AA on a selection, down to 2.55:1 (Midnight/Blue, `magenta`). Set the selection foreground wherever the target has one — VS Code `terminal.selectionForeground`, Alacritty `selection.text`, kitty `selection_foreground`, WezTerm `selection_fg`. A terminal without one shows ANSI text below AA while it is selected; say so in that port's README.

Terminal find matches (`terminal.findMatchBackground` and friends) have no foreground setting anywhere, and the same arithmetic applies: ANSI text inside a terminal search hit is not gated.

Before [issue #19](https://github.com/vivid-life-theme/vivid-life-design-system/issues/19) each port carried its own alpha table — VS Code ten steps, Windows Terminal a 30% selection where this repo said 25% — and the diff alphas sat as bare numbers in `workbench_color_roles`. `accent_mix` and those numbers are folded into `overlay`.

### Selected-item wash

`--vl-state-selected` (`overlay.selected`) — the background of the one tab, row, or sidebar entry that is currently chosen. Unlike the code overlays it is translucent on purpose and the same recipe on every flavor, 18% of the accent:

```css
--vl-overlay-selected: #d8b4fe2e; /* midnight · purple — accent at 18% */
```

**It reinforces a selection signal; it never carries one alone.** At 18% the tint reaches only 1.21:1 against `bg` at worst (midnight/red), well under the 3:1 WCAG 1.4.11 asks of a non-text indicator that stands on its own. Keep the underline (tabs) or accent bar (sidebar rows) beside it. Pushing the tint to 3:1 means a solid fill, which is a different component and drags `--vl-accent-on` into the label.

**The label on a selected row is `fg`, not `fg_muted`** — both canonical patterns set it, and the gate below is written against that contract.

#### Which surfaces it's sanctioned for

The tint is translucent, so it composites over whichever surface the row lands on, and a gate against the canvas alone would miss most of them. `tokens.json5 → overlay.roles.selected.surfaces` is the sanctioned list — `bg`, `bg_soft`, `bg_sunk`, `bg_overlay`, `bg_terminal` — and `tools/build-tokens.mjs` requires `text.fg` to clear 4.5:1 on the resolved tint for all 24 combinations on **every one of them**. The worst case is 5.20:1 (Twilight / orange on `bg_soft`).

The frame is not on that list because it varies by variant, but the frame gates check the wash over every frame too, so a selected row in a frame-coloured sidebar is covered. `bg_scrim` is excluded; it's a modal backdrop, not a row surface.

#### Why 18%

A ceiling with headroom, not a taste call. On the canvas the wash additionally has to keep `text.fg_muted` readable, and that's the binding constraint: Twilight/orange sits at 4.81:1 at 18%, still clears at 20% (4.63:1) and fails at 21% (4.49:1). So 20% is the hard limit, and 18% keeps a margin for the next recipe tweak. Off-canvas that requirement isn't imposed — no useful percentage achieves it there (it would need ≈8%, faint enough to stop reading as a state at all), and the selected label is `fg` regardless.

The tint still reads as a distinct region — ΔE76 ≥ 10.8 against plain `bg` on every flavor — and stays clearly apart from `state.hover` (ΔE76 ≥ 7.6), so "hovered" and "selected" don't blur together. It's weakest where the accent hue sits close to the surface beneath it: a blue accent on a cool-slate surface moves far less than a yellow or orange one, which is another reason the shape cue beside it carries the signal.

Background: [issue #14](https://github.com/vivid-life-theme/vivid-life-design-system/issues/14).

### Control boundaries

`border.control` — the outline that gives an interactive control (button, input, select, toggle, menu item) an identifiable boundary. WCAG 1.4.11 asks 3:1 for exactly that, and before [issue #15](https://github.com/vivid-life-theme/vivid-life-design-system/issues/15) **no token pair in this system could deliver it on any flavor.**

A control drawn as `bg_soft` on a `bg` canvas — the natural mapping for a GTK or Qt button — carries almost no boundary from its fill:

| Flavor   | fill      | canvas    | ratio  |
| -------- | --------- | --------- | ------ |
| Midnight | `#404040` | `#171717` | 1.73:1 |
| Twilight | `#525252` | `#404040` | 1.33:1 |
| Dawn     | `#f5f5f5` | `#d4d4d4` | 1.36:1 |
| Noon     | `#ffffff` | `#f5f5f5` | 1.09:1 |

And no existing border weight rescued it: `border.default` fails against every surface on every flavor (three combinations are literally invisible — identical hex), and `border.strong` tops out at 2.53:1 on Twilight, whose borders all run _darker_ than its canvas. The only token that already cleared 3:1 everywhere was `text.fg_muted`, and a text-weight value as a 1px outline reads as a wireframe. So every port hit this independently and invented its own workaround — the divergence this repo exists to prevent.

#### The ruleset

> _Take the grey closest to the surfaces it has to separate from — lighter on dark flavors, darker on light ones — that still clears 3:1 against every surface in `control_boundary.surfaces`, with a little headroom._

"Closest" is the whole point: the token spends the minimum contrast the criterion asks for and no more, so the line reads as chrome rather than as text. All four land at ≈3.2:1 on their tightest surface:

| Flavor   | `border.control` | vs `bg` | vs `bg_soft` / `bg_overlay` | vs `bg_sunk` |
| -------- | ---------------- | ------- | --------------------------- | ------------ |
| Midnight | `#8f8f8f`        | 5.54    | **3.21**                    | 6.12         |
| Twilight | `#a6a6a6`        | 4.26    | **3.21**                    | 7.36         |
| Dawn     | `#636363`        | 4.05    | 5.51                        | **3.20**     |
| Noon     | `#737373`        | 4.35    | 4.74                        | **3.20**     |

`tools/build-tokens.mjs` verifies all sixteen cells on every build, the same way it verifies the accent-shade table. Noon is the one flavor whose rule lands on an existing value (`gray.500`, already its `border.strong`); the other three needed a dedicated literal, because the palette has no rung in the range the criterion allows.

#### Why a border and not a control fill

A fill that carried the boundary on its own would have to be `#646464` on Midnight, `#8a8a8a` on Twilight, `#777777` on Dawn and `#8e8e8e` on Noon — a mid-grey button on a near-white canvas. That changes the visual language of every flavor to satisfy a criterion a 1px line already satisfies. **Keep `bg_soft` as the control fill and add the outline.**

#### Which surfaces it's gated on

`control_boundary.surfaces` — `bg`, `bg_soft`, `bg_sunk`, `bg_overlay` — the four a control actually lands on: a dialog button on `bg`, a card button on `bg_soft`, a menu item on `bg_overlay`, an input well on `bg_sunk`.

The frame is **not** on that list: it is coloured and varies by variant, so a grey outline isn't gated against it. **A port drawing controls on the frame should give them a `bg_soft` fill** (which is gated) rather than relying on the outline, or lean on `state.hover` / `state.active`. `bg_scrim` is a modal backdrop and `bg_terminal` hosts no toolkit controls, so neither is gated.

Background: [issue #15](https://github.com/vivid-life-theme/vivid-life-design-system/issues/15).

#### Faint text

`text.fg_faint` (`--vl-fg-faint`) is the same rule applied to the text ramp: the grey closest to `faint_text.surfaces` (`bg`, `bg_terminal`) that still clears 3:1 on both. It's for faint rules, separators and incidental hints — marks that may recede but must not vanish. Before [issue #22](https://github.com/vivid-life-theme/vivid-life-design-system/issues/22) the Claude Code port borrowed `border.control` for this, which on Midnight sits at 5.54:1 and isn't faint at all.

| Flavor   | `fg_faint` | vs `bg` (= `bg_terminal`) |
| -------- | ---------- | ------------------------- |
| Midnight | `#686868`  | **3.22**                  |
| Twilight | `#8f8f8f`  | **3.21**                  |
| Dawn     | `#737373`  | **3.20**                  |
| Noon     | `#898989`  | **3.21**                  |

3:1 is the non-text floor, not body text's 4.5:1: **never use `fg_faint` for a label, a message, or anything a user has to read.** It is only gated on `bg` and `bg_terminal` (on Midnight's `bg_soft` it falls to 1.86:1), and the build also requires it to stay fainter than `fg_subtle` on both. On Noon it is lighter than `fg_disabled` — "faint" means the 3:1 floor, not a rung below disabled.

`text.fg_disabled` is for the label of a disabled control. WCAG exempts it, but the build still holds it to 3:1 on `bg_soft`, where buttons sit, and below `fg_subtle` there. On the dark flavors that makes it well visible on `bg` (5.19:1 on Midnight), so don't use it for marks that should fade into the canvas, such as whitespace dots; those take `fg_faint`.

### Syntax token map (per flavor)

Defined in `tokens.json5` as `syntax_hues` + `syntax_shade`, resolved at build time, and emitted to CSS as `--syn-*`.

| Token       | Hue family       |
| ----------- | ---------------- |
| `comment`   | `text.fg_subtle` |
| `keyword`   | purple           |
| `string`    | green            |
| `number`    | orange           |
| `function`  | blue             |
| `parameter` | orange (italic)  |
| `type`      | yellow           |
| `constant`  | orange           |
| `tag`       | blue             |
| `attr`      | green            |
| `regex`     | red              |
| `punct`     | gray             |

**26 extended tokens** map each logical name to either a string shorthand (a core slot or text/semantic alias) or a `{ color?, style? }` object — supporting font-style hints (`italic`, `bold`, `underline`) alongside color targets:

- _Repurposed:_ `variable`, `parameter`, `property`, `decorator`
- _Unchanged:_ `operator`, `builtin`, `namespace`, `macro`, `lifetime`, `heading`, `link`, `selector`, `unit`, `hex`, `shebang`
- _New:_ `primitive_type` (int/bool/string spelled as keywords), `lang_var` (this/self/super), `emphasis` (tinted italic), `strong` (tinted bold), `invalid`, `invalid_deprecated`, `doc_keyword`, `doc_type`, `doc_param`, `event`, `label`

`primitive_type` covers `int`, `bool`, `string` and their kin where a language spells them as keywords: C# (`keyword.type`), C and C++ (`storage.type.built-in`), Java (`storage.type.primitive`) and Go (`storage.type.*.go`). They take the `type` colour, as TypeScript, Python and Rust primitives already do, so `int count` and `List<int> items` colour their types alike; the keywords around them (`if`, `return`, `static`) keep `keyword`. The `keyword` scope list ends in a bare `keyword` catch-all, so a grammar's own keyword scopes, such as Go's `func`, `var` and `struct`, never fall through to `fg`.

Color targets may resolve to one of the 12 core slots, a text alias (`fg`, `fg_muted`, `fg_subtle`, `fg_faint`, `fg_disabled`, `fg_frame_dim`), or a semantic alias (`semantic.success | .warning | .danger | .info`). Ports may override individual entries.

The token-to-hue mapping is intentionally stable across flavors so a file's "shape" reads the same whether you're in Midnight or Noon. That stability is what makes the block derivable: `syntax_hues` is the one shared map above, and a flavor contributes only which rung of each hue it picks (`syntax_shade`). `flavors.*.syntax` is generated, not hand-authored — the same pattern as [`accent_shade`](#accent-shade-ruleset) and [`ansi_shade`](#ansi-palette-per-flavor).

Slots that share a hue don't always share a rung — `string`/`attr` (green) differ everywhere, `number`/`parameter` (orange) on Midnight — so the table is keyed by slot rather than by hue. On Twilight, Dawn and Noon the canvas affords one usable orange rung, `parameter` shares it with `number`, and its italic carries the split. `comment` is the one slot that isn't shade-driven: its hue entry is the text-ramp alias `fg_subtle`, where comment grey lives on all four flavors (Midnight's `#999999`, Twilight's `#b8b8b8` and Dawn/Noon's `#525252` sit outside the palette on purpose — see [Caveats](#caveats)).

**Every slot clears 4.5:1 on `bg`.** Code is body text; the old 3:1 warning was the large-text threshold, and seven slots sat between the two. Meeting it moved Midnight's comment grey and `regex`, Twilight's comment grey and `parameter`, five Dawn slots and four Noon slots — see the [changelog](CHANGELOG.md).

`flavors.*.semantic` works the same way, via `semantic_hues` + `semantic_shade`: four roles with a fixed hue each (green = success, yellow = warning, red = danger, blue = info) and a per-flavor rung. `tools/build-tokens.mjs` fails the build if either table gains a shade for a slot that resolves from the text ramp, loses a slot that `syntax_tokens.core` still lists, or names a hue/shade pair the palette doesn't have.

### ANSI palette (per flavor)

The 16-color terminal palette is **not** stable across flavors — it's the one place where each flavor deliberately diverges. `ansi_shade` is the terminal counterpart of the accent-shade ruleset: the same "step out from the background" rule, resolved against `surface.bg_terminal` instead of `surface.bg`.

| Flavor   | `bg_terminal` | normal | bright |
| -------- | ------------- | ------ | ------ |
| Midnight | `#171717`     | 500    | 300    |
| Twilight | `#404040`     | 300    | 100    |
| Dawn     | `#d4d4d4`     | 800    | 900    |
| Noon     | `#f5f5f5`     | 700    | 900    |

Why per-flavor: an editor port hides the difference, because the canvas beside the terminal panel carries the flavor identity. A **standalone terminal emulator has no editor pane** — `bg_terminal` plus these 12 slots are the entire theme. Before this ruleset the ANSI palette was a 2-set system (one dark set shared by Midnight and Twilight, one light set shared by Dawn and Noon), so Midnight and Twilight differed in 2 of 16 slots (`black` and `red`) and Dawn and Noon in 3 (all neutrals). Since the [frame-colours design](docs/superpowers/specs/2026-11-16-frame-colours-design.md), `bg_terminal` is the flavor's own `bg` on all four flavors: the editor and the terminal share one background, and in an embedded port the panel's tab row, drawn in the frame colour, separates them. The four canvases are further apart than the old terminal backgrounds (`#0a0a0a` / `#333333` / `#d4d4d4` / `#ffffff`) were, so a standalone emulator still shows its flavor.

ANSI hue names are not variant hues — ANSI has `magenta` and `cyan` where the variant axis has `orange` and `purple`. `ansi_hues` maps each ANSI slot onto the palette hue it draws from. The four neutral slots (`black` / `white` / `bright_black` / `bright_white`) are not shade-driven and stay literal per flavor.

`tools/build-tokens.mjs` gates both halves on every build: the resolved `flavors.*.ansi` entries must match `ansi_shade`, and every `ansi.*` color must clear 4.5:1 against its flavor's `bg_terminal`, minus the reverse-video anchors listed in `ansi_exempt`.

### Distinctness and APCA

Contrast against the background says nothing about whether two foregrounds look alike, and auditing slot _names_ doesn't either: Dawn's `parameter` (orange.900) and `type` (yellow.900) were different slots on different hues and sat 4.6 apart — the same brown. So the build audits resolved colours, in OKLab (distance × 100; ≈ 2 is just noticeable):

- every pair of syntax core slots plus `fg` ≥ 7 — except the pairs in `distinct.syntax.alias`, which share a colour on purpose (`number`/`constant`, `function`/`tag`, `number`/`parameter`), and `distinct.syntax.related`, same hue at a different rung, which need ≥ 5
- every pair within each ANSI row ≥ 7, and each ANSI colour vs its bright version ≥ 5

Listing the aliases is the point: an accidental collision anywhere else still fails. The gate caught Midnight's `blue`/`bright_blue` and `magenta`/`bright_magenta`, which were identical. Their normals now sit at 500, which clears `bg_terminal` at 5.38 and 5.00:1.

**One documented exemption: Twilight's bright ANSI row.** It is the 100 rung of every hue — the only rung lighter than Twilight's 300 normals — and at 100 the hues converge on near-white (`bright_green`/`bright_yellow` are 2.4 apart). No palette rung fixes it without giving up the Twilight/Midnight split from [issue #7](https://github.com/vivid-life-theme/vivid-life-design-system/issues/7), so the twelve pairs are listed in `distinct.ansi.exempt.twilight`.

`npm run report` prints every gated pair with its WCAG ratio and its [APCA](https://github.com/Myndex/apca-w3) Lc beside it, flagging on-canvas text below `apca_targets` (body 75, syntax 60, comments 45). APCA is informational — it's still a draft, and the gates enforce WCAG 2.x.

### Shell roles

`tokens.json5 → shell_roles` says what colour each command-line concept takes — command, option, argument, string, variable, redirection, autosuggestion, error, selection, search match, the completion pager — and which fish variables and PSReadLine keys each feeds. Both shell ports iterate the map instead of choosing for themselves; before [issue #19](https://github.com/vivid-life-theme/vivid-life-design-system/issues/19) they disagreed, and one command line coloured differently in the two shells of one theme.

| Concept     | Colour                      | fish                   | PSReadLine  |
| ----------- | --------------------------- | ---------------------- | ----------- |
| command     | `accent`                    | `fish_color_command`   | `Command`   |
| option flag | `attr`                      | `fish_color_option`    | `Parameter` |
| argument    | `fg`                        | `fish_color_param`     | (`Default`) |
| variable    | `constant`                  | —                      | `Variable`  |
| selection   | `fg` on `overlay.selection` | `fish_color_selection` | `Selection` |

`option` is `attr` rather than `parameter` because `parameter` now shares `number`'s rung on three flavors, so `-n 5` would read as one colour. Shell text renders on `bg_terminal`, so `overlay.*` targets in this map resolve over it, and every role is gated at 4.5:1 on what it's drawn on. That gate moved the selected completion row to the selected-row contract (labels at `fg`, description at `fg_muted`): on the wash, the accent prefix had fallen to 3.53:1.

### Prompt roles

`tokens.json5 → prompt_roles` does the same for prompts: directory, user and host, git branch, every git status entry, the success / error character, command duration, time, plus `language_hues` — one fixed hue per language module, all six variant hues used once, so a prompt's shape doesn't change with the variant. Each role names the Starship settings and fish variables it feeds; an Oh My Posh or Powerlevel10k port reads the same roles.

Git statuses follow `workbench_color_roles.git`, so a file reads the same in the prompt as in the editor's source-control view. The success character is `semantic.success`, not the accent: on the red variants an accent-coloured ❯ would share a hue with the error ❯.

### App roles

`tokens.json5 → app_roles` is the same idea for apps that run _inside_ a terminal — Claude Code, a TUI, a chat client, a status bar — and draw their own chrome on `bg_terminal`, a background they don't own: mode indicators, spinners, badges, message blocks, named colours. The first such port ([vivid-life-claude-code](https://github.com/vivid-life-theme/vivid-life-claude-code)) had to make about 70 of these calls on its own; [issue #22](https://github.com/vivid-life-theme/vivid-life-design-system/issues/22) moved them here. Each port keeps only the mapping from roles to its own token names.

Every role names a colour target, optionally a background, and the **gate** it must pass for all 24 themes:

| Gate      | What the build checks                                                                                                                                                              | Roles                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `text`    | colour ≥ 4.5:1 on its background (or `bg_terminal`)                                                                                                                                | `text`, `inactive`, `brand`, `permission`, `suggestion`, status colours, `merged`, `on_accent` |
| `ui`      | colour ≥ 3:1 on `bg_terminal`                                                                                                                                                      | `input_border` (`border.control`), `hint` and `meter_track` (`fg_faint`), `meter_fill`         |
| `surface` | `fg`, `fg_muted`, `fg_subtle`, every syntax slot and semantic colour ≥ 4.5:1 on the background (3:1 on a selection, for a role that sets `text_min`), flattened over `bg_terminal` | `message`, `message_hover`, `selection`, the diff backgrounds                                  |

A `surface` role does **not** guarantee the accent on it. Noon's orange accent sits at 4.75:1 on its own canvas, and no grey far enough from white to show keeps it there.

#### Mode hues

`app_roles.mode_hues` gives each app state a fixed hue, the way `prompt_roles.language_hues` does for language modules: `plan` blue, `auto_accept` purple, `fast` orange, `shell` green. Resolve each as `hue.<hue>`. They don't change with the variant, so a mode reads the same in all 24 themes; on the variant of the same hue it shares the accent.

#### Named colours

Apps that let users pick from a fixed set of named colours (Claude Code: one per subagent) read `app_roles.categorical[flavor]`. Each is ≥ 4.5:1 on `bg_terminal`, every pair is ≥ 7 apart in OKLab, and none changes with the variant:

| Name   | Midnight                | Twilight                | Dawn                     | Noon                     |
| ------ | ----------------------- | ----------------------- | ------------------------ | ------------------------ |
| red    | `#ef4444`               | `#fca5a5`               | `#7f1d1d` (`red.900`)    | `#7f1d1d` (`red.900`)    |
| orange | `#f97316`               | `#fdba74`               | `#9a3412` (`orange.800`) | `#c2410c`                |
| yellow | `#eab308`               | `#eab308`               | `#713f12` (`yellow.900`) | `#854d0e`                |
| green  | `#84cc16`               | `#84cc16`               | `#3f6212`                | `#3f6212`                |
| blue   | `#93c5fd`               | `#93c5fd`               | `#1d4ed8`                | `#1d4ed8`                |
| purple | `#d8b4fe`               | `#d8b4fe`               | `#7e22ce`                | `#7e22ce`                |
| pink   | `#fca5a5` (`red.300`)   | `#fee2e2` (`red.100`)   | `#581c87` (`purple.900`) | `#581c87` (`purple.900`) |
| cyan   | `#06b6d4` (`ansi.cyan`) | `#67e8f9` (`ansi.cyan`) | `#155e75` (`ansi.cyan`)  | `#0e7490` (`ansi.cyan`)  |

Unmarked cells are the hue at its accent rung. Taking every hue at its accent rung would have put red and orange 6.3 apart on Dawn and 6.1 on Noon, so those rungs move instead of being exempted (`distinct.app.categorical_exempt` exists, and is empty). The palette has no pink: on dark flavors the light red reads pink; on light flavors the deep reds turn brown and land on orange, so pink takes the deep purple. Cyan uses the ANSI slot (`ansi.cyan`), the protocol use cyan is reserved for. A rainbow sweep uses red → purple in table order.

#### Emphasis step

Spinners animate a label between its colour and a highlight. `emphasis.<target>` resolves that highlight with one rule (`tokens.json5 → emphasis_step`, § 3h): **the same hue one rung further from the surface**, so the sweep only gains contrast, stepping one rung back at the end of the ramp if that rung still clears 4.5:1. Greys step along the text ramp (`fg_faint` → `fg_subtle` → `fg_muted` → `fg`, and `fg` back to `fg_muted`). Roles with `emphasis: true` and every mode hue get theirs gated too.

```js
resolveColor(tokens, "dawn", "orange", "emphasis.accent", {
  surface: "bg_terminal",
});
// → "#9a3412"   orange.900 is the end of the ramp on a light surface; 800 clears at 4.93:1
```

#### Panels and dimmed diffs

`overlay.panel` is a raised block — a message, a sidebar, the composer — that has to show on its own over `bg_terminal`. `distinct.app.visible` holds the `message` role at ≥ 5 from `bg_terminal` in OKLab (5.7–6.4 across the flavors); `line_highlight`, which the Claude Code port borrowed, is 3.2 there on Twilight and 3.6 on Noon.

`overlay.diff_{inserted,removed}_dimmed` is a diff that's no longer live — a rejected edit, a superseded proposal: the live line's hue at half its alpha. It is deliberately faint (ΔE 2–3 from `bg_terminal`), and faintest on Dawn's removed side (1.9), where the live line is only 3.6 to begin with.

---

## Typography

| Role                         | Family                         | License | Source                                                                           |
| ---------------------------- | ------------------------------ | ------- | -------------------------------------------------------------------------------- |
| **Sans** (UI, body, display) | **Atkinson Hyperlegible Next** | OFL-1.1 | [Braille Institute](https://www.brailleinstitute.org/freefont) (locally bundled) |
| **Mono** (code, terminal)    | **Atkinson Hyperlegible Mono** | OFL-1.1 | [Braille Institute](https://www.brailleinstitute.org/freefont) (locally bundled) |

Atkinson Hyperlegible was designed by the Braille Institute for readers with low vision. The family ships only Sans + Mono — no serif. We don't pair a third-party serif: brand consistency wins over completeness, and nobody has ever missed serifs in a terminal.

**Mono stack:** `Atkinson Hyperlegible Mono` → [`Cascadia Code`](https://github.com/microsoft/cascadia-code) → `Cascadia Mono` → `ui-monospace` → … The fallback keeps respect for locally-installed coding fonts.

**Nerd Font variant** (`Atkinson Hyperlegible Mono Nerd Font`) is a port-side asset, not bundled here. Terminal ports should recommend downloading it from https://www.nerdfonts.com/font-downloads so icon-using prompts like [Starship](https://starship.rs) and [Powerlevel10k](https://github.com/romkatv/powerlevel10k) render correctly.

**Type scale** (11 styles, defined in `tokens.json5 → typography.scale`): `display_xl · display_lg · display_md · heading · body · body_sm · caption · label · code · code_sm · blockquote`

---

## Build flow

```txt
   ┌──────────────────┐
   │ tokens.json5     │  ← single source of truth (you edit this)
   └──────────────────┘
            │
            ▼  node tools/build-tokens.mjs    (with WCAG check)
   ┌──────────────────────────────────────────┐
   │ tokens.json       (resolved, flat JSON)  │  ← any tool can parse
   │ dist/tokens.js    (ES module export)     │  ← JS/TS imports
   └──────────────────────────────────────────┘

            │  node tools/build-css.mjs
            ▼
   ┌──────────────────────────────────────────┐
   │ colors_and_type.css   (generated)        │  ← consumer-facing CSS
   └──────────────────────────────────────────┘
```

Both generators are deterministic: same input, byte-identical output. The only surprise left in your diff is the one you put there yourself. `build-tokens.mjs` validates the shape of every role map (unknown keys like `colour:`, unknown style names, colour targets that don't resolve) and then runs every gate — contrast, distinctness, overlays, roles — **before** it writes anything, so a failing build leaves the previous `tokens.json` and `dist/tokens.js` on disk for any port on a local-path dependency. All build scripts accept `--check` to fail CI when their outputs drift from `tokens.json5`. `tools/build-previews.mjs --check` additionally validates that every `var(--…)` reference and relative URL in `preview/*.html` still resolves — catches token renames that would silently break the reference cards. `npm run check` runs all three.

**Adding a new token:** edit `tokens.json5`, run both scripts. Both `tokens.json` and `colors_and_type.css` regenerate; nothing is hand-maintained.

---

## Files

```
README.md                       ← you are here
tokens.json5                    Single source of truth (JSON5 + $refs)
tokens.json                     Generated — resolved flat JSON
dist/tokens.js                  Generated — ES module export
colors_and_type.css             CSS implementation of the foundation
tools/
  build-tokens.mjs              JSON5 → JSON converter + WCAG checker
  build-css.mjs                 tokens.json5 → colors_and_type.css generator
  build-previews.mjs            Validates var(--…) refs and URLs in preview/*.html
fonts/
  AtkinsonHyperlegibleNext-*.ttf
  AtkinsonHyperlegibleMono-*.ttf
assets/
  logo.svg                      Primary mark (4 flavor bands × 6-wedge pinwheel)
  logo-{midnight,…,noon}.svg    Per-flavor variants (single bg + pinwheel)
  wordmark.svg                  Mark + "Vivid Life Theme" lockup
  icon-{16,…,256}.png           Primary mark, 6 sizes
  icon-{flavor}-{16,…,256}.png  Per-flavor mark, 4 flavors × 6 sizes
preview/                        Design-system reference cards (open locally)
  _syntax.css                   Shared chrome for syntax cards
  01-kitchen-sink.html          ★ Live foundation PoC — all 24 themes
  02-typography.html            Type families + 11-style scale
  03-iconography.html           Icon system reference + recommendations
  04-ansi-terminal.html         Terminal / ANSI color reference, cyan in use
  05-syntax-reference.html      TS/JSX syntax stress test across flavors
  06-syntax-shell.html          Shell syntax stress test
handoff/                        Artifacts for downstream ports (not active here)
  SKILL.md                      Claude Code skill — copy into a port's .claude/skills/
  README.md                     How to use the handoff artifacts
```

The preview pages are static HTML — clone the repo and open them in a browser, or set up GitHub Pages and swap these paths for rendered URLs.

- [Kitchen sink](preview/01-kitchen-sink.html) — every component across all 24 themes (start here)
- [Typography](preview/02-typography.html) — type families + 11-style scale
- [Iconography](preview/03-iconography.html) — icon system + recommendations
- [ANSI terminal](preview/04-ansi-terminal.html) — terminal colors, cyan in use
- [Syntax — TS/JSX](preview/05-syntax-reference.html) — language syntax across flavors
- [Syntax — Shell](preview/06-syntax-shell.html) — shell-specific syntax

---

## Naming convention

A theme is identified as `vivid-life-{flavor}-{variant}`, e.g. `vivid-life-midnight-purple`. In CSS the equivalent is two classes on the same element: `class="vl-midnight variant-purple"`.

Default variants for marketing screenshots (provisional, easy to change):

- Midnight → Purple
- Twilight → Yellow
- Dawn → Blue
- Noon → Red

---

## For downstream ports

If you're building a port (a VS Code extension, a GTK theme, a marketing site):

1. **Read `dist/tokens.js`** (or `tokens.json`). Don't re-encode the palette or flavor map — the build-tokens script is the contract.
2. **Iterate 24 themes** by `flavor × variant`. The accent is `palette[variant][accent_shade[flavor][variant]]`. The text-on-accent is `flavors[flavor].accent_on`.
3. **Use the syntax map** from `flavors[flavor].syntax` directly for any editor port. Extended tokens fall back per `syntax_tokens.extended.{token}`.
4. **If you need a value not in tokens**, open an issue / PR against this repo. Don't paper over it port-side.
5. **For a terminal-emulator background** (VS Code's `terminal.background` and equivalents), use `surface.bg_terminal`, not `bg`/`bg_sunk`/`bg_soft` directly. It has the same value as `bg` on every flavor, but it is the name the 16 `ansi.*` colors are verified against — see the `bg_terminal` caveat below.
6. **For a selected tab / row / sidebar entry**, use `--vl-state-selected` / `overlay.selected` (bake it over a surface other than `bg` with `resolveOverlay(tokens, flavor, variant, 'selected', { surface })` — native toolkits mostly lack alpha blending; GTK3/4 CSS has `alpha()` and `mix()` but not `color-mix()`). Pair it with an underline or accent bar; don't ship the wash as the only selection cue, keep the selected label at `fg`, and only place it on a surface listed in `overlay.roles.selected.surfaces` or on the frame (both gated). For the frame, pass `{ surface: 'frame' }`: `resolveOverlay(tokens, flavor, variant, 'selected', { surface: 'frame' })` composites over that variant's frame colour. See [Selected-item wash](#selected-item-wash).
7. **For any interactive control** (button, input, select, toggle, menu item), draw its boundary with `border.control` — it is the only value gated at the 3:1 WCAG 1.4.11 asks of a component boundary, on every surface in `control_boundary.surfaces`. `border.default` and `border.strong` are dividers and emphasis lines; neither clears 3:1, and on three flavor/surface pairs `border.default` is the same hex as the surface behind it. Don't reach for a control fill instead — see [Control boundaries](#control-boundaries).
8. **For a standalone terminal port** (xfce4-terminal, Windows Terminal, Alacritty, …), take the whole 16-color set from `flavors[flavor].ansi` — it is flavor-specific, not shared within the dark or light pair. Don't substitute a syntax or accent color for an ANSI slot, and don't reuse one flavor's ANSI block for its pair partner. See [ANSI palette](#ansi-palette-per-flavor).
9. **For any background behind text** — selection, current line, find match, word highlight, diff — read `flavors[flavor].overlay[variant][name]` (`color` + `alpha`, or `flat`). Don't keep a port-side alpha table. For a terminal selection, use `overlay[variant].selection.terminal` — `flat` (the recipe over `bg_terminal`) as the selection background and `foreground` as the selection foreground; the same for `inactive_selection`. Set both: the ANSI colours are not readable on the selection. Draw `find_match_other` with its `border` as well as `find_match`; on the Yellow variant the border is what tells a search hit from the selection. See [Overlays](#overlays).
10. **For a shell or prompt port**, iterate `shell_roles.roles` / `prompt_roles.roles` and write every variable or setting each role lists; resolve colour targets with `resolveColor(tokens, flavor, variant, target, { surface: 'bg_terminal' })`. Drop the parts a target can't express (PSReadLine has no style flags); don't re-decide a role port-side. See [Shell roles](#shell-roles) and [Prompt roles](#prompt-roles).
11. **For an app that draws inside a terminal** (Claude Code, a TUI, a chat client), map your token names onto `app_roles.roles`, `app_roles.mode_hues` and `app_roles.categorical` — the mapping is the only thing the port owns. Resolve with `resolveColor(tokens, flavor, variant, target, { surface: 'bg_terminal' })`; a spinner's highlight is `emphasis.<the role's color>`. Keep accent text off `surface` roles (panels, diffs) — they don't gate it. See [App roles](#app-roles).

A port repo should look like:

```
vivid-life-<target>/
  README.md
  build.mjs                  Reads @vivid-life-theme/design-system (dist/tokens.js)
  src/
    theme-template.mjs       Pure buildTheme(flavor, variant, tokens)
    theme-template.test.mjs  Mapping and contrast tests
  themes/                    Generated output, one per flavor×variant
```

Bring the foundation in via npm (recommended), git submodule, or a hand-copied snapshot:

```bash
npm install @vivid-life-theme/design-system
```

### Claude Code skill (optional)

`handoff/SKILL.md` is a ready-made Claude Code skill that teaches an AI assistant in your port how to consume the foundation. Copy it into your port at `.claude/skills/vivid-life-theme/SKILL.md` to make it invocable as `/vivid-life-theme`. See `handoff/README.md` for details.

---

## Brand mark

`assets/logo.svg` — the primary mark.

The mark literally encodes the system: **4 horizontal bands × 6-wedge pinwheel = 24 themes in one icon**. Bands run Noon → Dawn → Twilight → Midnight (light to dark, sky to earth). The pinwheel runs clockwise from 12 o'clock: red, orange, yellow, green, blue, purple.

Construction rules:

- viewBox 100×100; bands are 25 units tall, pinwheel radius is 38 units.
- Wedge order follows `variant_hues` in `tokens.json5`; do not shuffle.
- Hairline frame (1.5 unit stroke at `#171717`) keeps the mark legible on any background. Remove for monochrome / contained placements.

PNG renders are at `assets/icon-{16,32,48,128,180,256}.png`.

Wordmark: `assets/wordmark.svg` — for header lockups on the future theme website and in marketing.

### Per-flavor variants

`assets/logo-{midnight,twilight,dawn,noon}.svg` — same pinwheel sun on each flavor's single canvas color (instead of the 4-band stack). Use these when the surrounding context is already "in" one specific flavor:

- Per-flavor app icon (e.g. iOS / macOS icon that follows the active flavor when Dynamic / Tinted Icons are available)
- Theme-picker swatches on the future website
- Per-port marketplace tile when shipping a single-flavor product

Light flavors (Dawn, Noon) get a hairline frame for legibility on similar light surfaces; dark flavors don't need it. PNG renders are at `assets/icon-{flavor}-{16,32,48,128,180,256}.png`.

---

## Iconography

Vivid Life Theme does not ship its own icon themes. Building a complete set for IDE + OS + apps would be ~5000+ glyphs of work for a generation-behind result. Instead the system recommends best-in-class existing sets per layer; ports document the recommendation and pull from CDN / package manager.

| Scope                    | Where it shows                      | Recommendation                                                                                                                                                       | License |
| ------------------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **App UI** glyphs        | Buttons, menus, toolbars (web, app) | [**Lucide**](https://lucide.dev) (~1500), via `currentColor`                                                                                                         | ISC     |
| **IDE** (VS Code)        | Sidebar file icons                  | [**Material Icon Theme**](https://marketplace.visualstudio.com/items?itemName=PKief.material-icon-theme)                                                             | MIT     |
| **IDE** (Helix / Neovim) | Modal-editor file icons             | [**Atkinson Mono Nerd Font**](https://www.nerdfonts.com/font-downloads) + native plugin                                                                              | OFL     |
| **IDE** (JetBrains)      | Sidebar file icons                  | Built-in (not user-configurable)                                                                                                                                     | —       |
| **OS** / GTK desktop     | File manager, taskbar, launcher     | [**Papirus**](https://github.com/PapirusDevelopmentTeam/papirus-icon-theme) (~7000) + [`papirus-folders`](https://github.com/PapirusDevelopmentTeam/papirus-folders) | GPL-3.0 |

**Don't recolor file icons.** They encode the file _type_, which has its own visual language users learn across apps. Recolor only folder icons (where the target supports it) and the chrome around the icon.

**Lucide alternative:** if you need rarer glyphs not in Lucide's set, swap to [**Tabler Icons**](https://tabler.io/icons) (MIT, ~5800 unique glyphs). Tabler mixes outline and filled styles, so plan for the design decision per icon.

The design system bundles a small Lucide subset in `assets/glyphs/` for its own previews and the future marketing site. Apps should pull Lucide directly from CDN / npm — the bundled set is not a substitute.

See `preview/03-iconography.html` for the live spec and `tokens.json5 → iconography` for the machine-readable version.

---

## Caveats

- **`bg_sunk`** on Dawn (`#bdbdbd`), and `--vl-fg-subtle` on Midnight (`#999999`) and Twilight (`#b8b8b8`) are _outside_ the strict palette — needed for surface depth and comment readability respectively. Documented choices, not bugs.
- **CONTENT FUNDAMENTALS** / tone-of-voice guidelines are deliberately scoped out for now — themes don't ship copy, so the only writing surface is per-port release notes and the future website. Will revisit when the website exists.
- **ANSI text on a terminal selection is not AA.** Terminals are expected to redraw selected text in `overlay.*.selection.terminal.foreground`; one without a selection-foreground setting falls below 4.5:1 for some ANSI colours. See [Terminal selection](#terminal-selection).
- **Overlays are per (flavor, variant)**, emitted as `#rrggbbaa` CSS variables. Over `bg` they match the `flat` value in `tokens.json` to within one step of 8-bit alpha rounding. Ports targeting a format without alpha should use `flat` (or `resolveOverlay()` for another surface) rather than blending themselves.
- **`surface.bg_inset` is gone.** The fixed slate tint for docked chrome was replaced by the variant-coloured [frame](#frame). Read `flavors.<flavor>.frame.<variant>.bg` / `--vl-frame` instead.
- **`surface.bg_terminal`** is the surface every `ansi.*` color is gated against at 4.5:1 (`bg_sunk`, `bg_soft` and `bg_overlay` each collide with at least one `ansi.*` color on at least one flavor — see [issue #5](https://github.com/vivid-life-theme/vivid-life-design-system/issues/5)). It equals `bg` on all four flavors (`#171717`, `#404040`, `#d4d4d4`, `#f5f5f5`): the editor and the terminal share one background. Until the frame-colours design it was a spread of its own, chosen in [issue #7](https://github.com/vivid-life-theme/vivid-life-design-system/issues/7) so a standalone terminal emulator could tell the flavors apart; the four canvases are further apart still. Keep reading `bg_terminal` for terminal backgrounds: the name is the contract, the value may diverge again. One or two `ansi.*` slots per flavor are deliberately exempt from the 4.5:1 gate: `ansi.black` on dark flavors; `ansi.bright_white` on light flavors (both dawn and noon); and, on dawn specifically, `ansi.white` too (it is exactly `bg_terminal`). These sit intentionally close to (or exactly at) `bg_terminal` — that's the conventional reverse-video / "invisible" slot every real terminal color scheme leaves near-background, not a defect.
- **No flavor's terminal panel has a fill of its own.** In an _embedded_ port (VS Code's panel, an IDE's integrated terminal) the terminal reads as a distinct region because the panel's tab row is drawn in the frame colour, not because of a different background fill.

---

## Provenance

- Underlying ramps: Tailwind CSS v3 defaults — https://tailwindcss.com/docs/customizing-colors
- Concept inspiration: Catppuccin (https://catppuccin.com/) and Dracula (https://draculatheme.com/)
- Type: Atkinson Hyperlegible (https://www.brailleinstitute.org/freefont)
