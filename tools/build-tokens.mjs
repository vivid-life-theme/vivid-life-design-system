#!/usr/bin/env node
/**
 * build-tokens.mjs
 * ────────────────────────────────────────────────────────────────────
 * Two roles in one file:
 *
 * 1.  CLI — when run directly:
 *       node tools/build-tokens.mjs           → gate, then emit
 *       node tools/build-tokens.mjs --check   → gate, exit 1 if outputs would change
 *       node tools/build-tokens.mjs --report  → print WCAG + APCA for every gated pair
 *       node tools/build-tokens.mjs --test    → self-test
 *     Reads `tokens.json5`, validates its shape, runs every gate, and
 *     only then emits:
 *       tokens.json     — flat JSON with all $palette.x.y refs resolved
 *                         and the derived token groups filled in
 *       dist/tokens.js  — ES module that exports the resolved object
 *     A failing gate leaves both files untouched, so a port on a
 *     local-path dependency never picks up rejected values.
 *
 * 2.  Library — imported by downstream ports:
 *       import { loadTokens, resolveColor, resolveOverlay, alphaOver,
 *                contrast } from
 *         '@vivid-life-theme/design-system/tools/build-tokens';
 *     Color-math helpers are centralised here so a GTK port and a
 *     VS Code port can't drift from each other or from the web.
 *
 * No npm dependencies. Tiny JSON5 subset: line/block comments,
 * single-quoted strings, unquoted keys, trailing commas.
 * ────────────────────────────────────────────────────────────────────
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve, relative } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

/* =====================================================================
   COLOR MATH  (exported)
   ===================================================================== */

/** Parse "#rrggbb" or "#rrggbbaa" → [r, g, b, a] all 0..255 (a defaults 255). */
export function parseHex(hex) {
  const h = hex.replace("#", "");
  if (h.length !== 6 && h.length !== 8) {
    throw new Error(`Bad hex color: ${hex}`);
  }
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [r, g, b, a];
}

/** [r, g, b, a?] → "#rrggbb" or "#rrggbbaa". */
export function toHex([r, g, b, a]) {
  const h2 = (n) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  let out = "#" + h2(r) + h2(g) + h2(b);
  if (a !== undefined && a < 255) out += h2(a);
  return out;
}

/**
 * Mix two hex colors in sRGB space.
 *   mix('#d8b4fe', '#171717', 0.25)
 *     → A at 25%, B at 75%   →   '#473e51'
 *
 * Matches CSS `color-mix(in srgb, A 25%, B)`. Interpolation happens in
 * gamma-encoded sRGB (the same space the channel values live in) — NOT
 * in linear-light, NOT in OKLch. If you need perceptual mixing, write
 * a separate helper.
 *
 * @param {string} a     hex (#rgb pair)
 * @param {string} b     hex (#rgb pair)
 * @param {number} p     0..1 — weight of `a`; `b` gets (1 - p)
 * @returns {string}     "#rrggbb"
 */
export function mix(a, b, p) {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex([
    ar * p + br * (1 - p),
    ag * p + bg * (1 - p),
    ab * p + bb * (1 - p),
  ]);
}

/**
 * Composite a semi-transparent foreground over a known opaque background.
 * Use when a target format doesn't support alpha overlays (most native
 * theme formats) and you need a concrete hex equivalent.
 *
 *   alphaOver('#ffffff', '#171717', 0.08)
 *     → 8% white over Midnight bg  →  '#2a2a2a'
 *
 * @param {string} fg    foreground hex
 * @param {string} bg    background hex (opaque)
 * @param {number} alpha 0..1
 * @returns {string}     "#rrggbb"
 */
export function alphaOver(fg, bg, alpha) {
  const [fr, fg2, fb] = parseHex(fg);
  const [br, bg2, bb] = parseHex(bg);
  return toHex([
    fr * alpha + br * (1 - alpha),
    fg2 * alpha + bg2 * (1 - alpha),
    fb * alpha + bb * (1 - alpha),
  ]);
}

/** Relative luminance per WCAG 2.1. */
export function relLum(hex) {
  const [r, g, b] = parseHex(hex)
    .slice(0, 3)
    .map((v) => v / 255);
  const lin = (v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two hex colors. */
export function contrast(fg, bg) {
  const L1 = relLum(fg),
    L2 = relLum(bg);
  const [a, b] = L1 > L2 ? [L1, L2] : [L2, L1];
  return (a + 0.05) / (b + 0.05);
}

/**
 * Pick gray-900 or gray-100 for text on a given background — whichever
 * has the higher contrast. The old cut at luminance 0.5 sat far from the
 * real crossover (≈ 0.18) and picked light text on six accents, down to
 * 1.76:1 on Midnight's yellow.500 (issue #22). For text on the accent,
 * prefer the gated token: `flavors[flavor].accent_on`.
 */
export function readableOn(bg) {
  return contrast("#171717", bg) >= contrast("#f5f5f5", bg) ? "#171717" : "#f5f5f5";
}

/** hex → [L, a, b] in OKLab (Björn Ottosson's matrices, sRGB D65). */
export function oklab(hex) {
  const [r, g, b] = parseHex(hex)
    .slice(0, 3)
    .map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * Perceptual distance between two colours: Euclidean in OKLab, × 100.
 * ≈ 2 is a just-noticeable difference; the distinctness gate asks 7
 * for colours that must not look alike (tokens.json5 § 3g).
 */
export function deltaE(a, b) {
  const [L1, a1, b1] = oklab(a);
  const [L2, a2, b2] = oklab(b);
  return 100 * Math.hypot(L1 - L2, a1 - a2, b1 - b2);
}

/**
 * APCA lightness contrast (Lc), APCA-W3 0.0.98G-4g constants. Signed:
 * positive for dark text on light, negative for light on dark — compare
 * `Math.abs()` against a target. Informational only: the gates enforce
 * WCAG 2.x, the build prints this beside it (`--report`).
 */
export function apcaContrast(txt, bg) {
  const Y = (hex) => {
    const [r, g, b] = parseHex(hex)
      .slice(0, 3)
      .map((v) => Math.pow(v / 255, 2.4));
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    return y < 0.022 ? y + Math.pow(0.022 - y, 1.414) : y;
  };
  const Yt = Y(txt),
    Yb = Y(bg);
  if (Math.abs(Yb - Yt) < 0.0005) return 0;
  if (Yb > Yt) {
    const s = (Math.pow(Yb, 0.56) - Math.pow(Yt, 0.57)) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (Math.pow(Yb, 0.65) - Math.pow(Yt, 0.62)) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}

/* =====================================================================
   FOUNDATION RECIPES  (exported)
   ─────────────────────────────────────────────────────────────────────
   Same color math we apply in CSS via color-mix, but exposed as plain
   functions for ports that bake values at build time.
   ===================================================================== */

/**
 * 25 % of the accent over bg: the selection recipe on the dark flavors
 * (tokens.json5 § 3e, THE EXCEPTION), but not on Dawn and Noon. Read the
 * real value for any flavor with
 * `resolveOverlay(tokens, flavor, variant, 'selection')`, or from
 * `tokens.flavors[flavor].overlay[variant].selection` in tokens.json.
 * Kept as plain colour math so existing callers don't break.
 *
 *   selection({ bg: '#171717', accent: '#d8b4fe' })  → '#473e51'
 */
export function selection({ bg, accent, mixPct = 0.25 } = {}) {
  if (!bg || !accent) throw new Error("selection: bg and accent required");
  return mix(accent, bg, mixPct);
}

/**
 * Selected-item wash for a (surface, variant) combo.
 * Equivalent to `color-mix(in srgb, var(--vl-accent) 18%, transparent)`
 * composited over `surface` — a translucent tint mixes to the same
 * value as an opaque mix against whatever sits behind it.
 *
 * Same result as `resolveOverlay(tokens, flavor, variant, 'selected',
 * { surface })`, which reads the percentage from tokens.json5 instead
 * of taking it as an argument; prefer that in new code.
 *
 * Unlike `selection()`, which always lands on the flavor canvas, this
 * one takes the surface explicitly: a selected row can sit on `bg`,
 * `bg_soft` or the frame, and the wash reads differently on each.
 *
 *   selectedWash({ surface: '#171717', accent: '#d8b4fe' })  → '#3a3341'
 *
 * The wash reinforces a selection signal; it never carries one alone.
 * Keep the underline / accent bar beside it. See issue #14.
 */
export function selectedWash({ surface, accent, mixPct = 0.18 } = {}) {
  if (!surface || !accent)
    throw new Error("selectedWash: surface and accent required");
  return mix(accent, surface, mixPct);
}

/**
 * Hover overlay baked against a known bg.
 *   hoverOver({ flavor: 'dark', bg: '#171717' })  → '#2a2a2a'
 *   hoverOver({ flavor: 'light', bg: '#f5f5f5' }) → '#e9e9e9'
 *
 * Dark flavors lighten by 8% white; light flavors darken by 5% black —
 * matches the values in `tokens.json5 → flavors.*.state`.
 */
export function hoverOver({ flavor, bg } = {}) {
  if (!flavor || !bg) throw new Error("hoverOver: flavor and bg required");
  return flavor === "dark"
    ? alphaOver("#ffffff", bg, 0.08)
    : alphaOver("#000000", bg, 0.05);
}

/** Active-state overlay; slightly stronger than hover. */
export function activeOver({ flavor, bg } = {}) {
  if (!flavor || !bg) throw new Error("activeOver: flavor and bg required");
  return flavor === "dark"
    ? alphaOver("#ffffff", bg, 0.12)
    : alphaOver("#000000", bg, 0.08);
}

/**
 * Resolve the accent hex for a (flavor, variant) pair using the
 * accent-shade ruleset from tokens.json5.
 *
 *   resolveAccent(tokens, 'midnight', 'purple') → '#d8b4fe'
 */
export function resolveAccent(tokens, flavor, variant) {
  const shade = tokens.accent_shade?.[flavor]?.[variant];
  if (!shade) throw new Error(`No accent shade for ${flavor}/${variant}`);
  const hex = tokens.palette?.[variant]?.[shade];
  if (!hex) throw new Error(`No palette entry for ${variant}-${shade}`);
  return hex;
}

const TEXT_ALIASES = ["fg", "fg_muted", "fg_subtle", "fg_faint", "fg_disabled", "fg_frame_dim"];

/**
 * Resolve a colour target — the vocabulary shared by `overlay`,
 * `shell_roles`, `prompt_roles`, `app_roles` and `workbench_color_roles`
 * — to a hex for one (flavor, variant):
 *
 *   accent              the (flavor, variant) accent
 *   accent.<rung>       the variant's hue at another rung
 *   accent_on           text on an accent fill (flavors.*.accent_on)
 *   hue.<hue>           <hue> at its own accent rung on this flavor
 *   <hue>.<rung>        any palette entry, e.g. "cyan.900"
 *   fg | fg_muted | fg_subtle | fg_faint | fg_disabled | fg_frame_dim
 *   semantic.<role>     success | warning | danger | info
 *   <syntax core slot>  comment, keyword, …, punct
 *   ansi.<slot>         the flavor's 16-colour terminal palette
 *   border.<weight>     subtle | default | strong | control
 *   overlay.<name>      that overlay flattened over `surface`
 *   emphasis.<target>   <target>'s emphasis step (tokens.json5 § 3h),
 *                       one rung further from `surface`
 *
 *   resolveColor(tokens, 'midnight', 'purple', 'accent.900')  → '#581c87'
 *
 * Works on loadTokens() output (flavors.*.syntax already derived).
 * `surface` names the surface an "overlay.*" target composites over, and
 * the one an "emphasis.*" step moves away from; defaults to `bg`. Throws
 * on anything it can't resolve.
 */
export function resolveColor(tokens, flavor, variant, target, opts = {}) {
  const f = tokens.flavors?.[flavor];
  if (!f) throw new Error(`resolveColor: unknown flavor "${flavor}"`);
  if (typeof target !== "string" || !target) {
    throw new Error(`resolveColor: colour target must be a non-empty string`);
  }
  const fail = () => {
    throw new Error(`resolveColor: can't resolve "${target}" on ${flavor}`);
  };
  if (target === "accent") return resolveAccent(tokens, flavor, variant);
  if (target === "accent_on") return f.accent_on ?? fail();
  if (TEXT_ALIASES.includes(target)) return f.text[target] ?? fail();
  if (f.syntax && Object.hasOwn(f.syntax, target)) return f.syntax[target];
  const dot = target.indexOf(".");
  if (dot < 0) fail();
  const head = target.slice(0, dot),
    tail = target.slice(dot + 1);
  switch (head) {
    case "accent":
      return tokens.palette?.[variant]?.[tail] ?? fail();
    case "hue":
      return tokens.palette?.[tail]?.[tokens.accent_shade?.[flavor]?.[tail]] ?? fail();
    case "semantic":
      return f.semantic?.[tail] ?? fail();
    case "ansi":
      return f.ansi?.[tail] ?? fail();
    case "border":
      return f.border?.[tail] ?? fail();
    case "overlay":
      return resolveOverlay(tokens, flavor, variant, tail, opts).flat;
    case "emphasis":
      return emphasisStep(tokens, flavor, variant, tail, opts);
    default:
      return tokens.palette?.[head]?.[tail] ?? fail();
  }
}

/**
 * The emphasis step (tokens.json5 § 3h) for a colour target: the
 * highlight a spinner or shimmer sweeps a label to. Same hue, one rung
 * further from `surface` (default `bg`), so the sweep only gains
 * contrast; at the end of the ramp, one rung back if that still clears
 * `emphasis_step.min`. Greys step along `emphasis_step.text_ramp`.
 *
 *   emphasisStep(tokens, 'dawn', 'orange', 'accent')  → '#9a3412'  (900 → 800)
 *
 * Also reachable as the colour target "emphasis.<target>". Throws when
 * the target is neither a palette rung nor on the text ramp, or when no
 * neighbouring rung clears.
 */
export function emphasisStep(tokens, flavor, variant, target, opts = {}) {
  const f = tokens.flavors[flavor];
  const rule = tokens.emphasis_step;
  const surfaceName = opts.surface ?? "bg";
  const surface = f?.surface?.[surfaceName];
  if (!rule || !surface) {
    throw new Error(`emphasisStep: no emphasis_step rule or surface "${surfaceName}" on ${flavor}`);
  }
  if (String(target).startsWith("overlay.")) {
    throw new Error(`emphasisStep: "${target}" is a background, not a colour to emphasise`);
  }
  const clears = (hex) => contrast(hex, surface) >= rule.min;

  const ramp = rule.text_ramp ?? [];
  const rampStep = (r) => {
    for (const j of [r + 1, r - 1]) {
      const step = f.text[ramp[j]];
      if (step && clears(step)) return step;
    }
    throw new Error(`emphasisStep: no text-ramp step beside "${ramp[r]}" clears ${rule.min}:1 on ${flavor}.${surfaceName}`);
  };
  if (ramp.includes(target)) return rampStep(ramp.indexOf(target));

  const hex = resolveColor(tokens, flavor, variant, target, opts).toLowerCase();
  for (const [hue, rungs] of Object.entries(tokens.palette)) {
    // light → dark. The ramp ends at 900: the 950 tier exists for the
    // frame colour (§ 3i), and stepping a dark accent into it would move
    // every emphasis value that used to step back to 800.
    const order = Object.keys(rungs)
      .filter((k) => Number(k) <= 900)
      .sort((a, b) => a - b);
    const i = order.findIndex((k) => rungs[k].toLowerCase() === hex);
    if (i < 0) continue;
    // Further from the surface: lighter on a dark surface, darker on a light one.
    const out = relLum(hex) > relLum(surface) ? -1 : 1;
    for (const j of [i + out, i - out]) {
      const step = rungs[order[j]];
      if (step && clears(step)) return step;
    }
    throw new Error(`emphasisStep: no ${hue} rung beside ${hex} clears ${rule.min}:1 on ${flavor}.${surfaceName}`);
  }
  // A slot that resolves to a ramp grey by value (syntax.comment →
  // fg_subtle) steps along the ramp too.
  const r = ramp.findIndex((k) => f.text[k]?.toLowerCase() === hex);
  if (r >= 0) return rampStep(r);
  throw new Error(`emphasisStep: "${target}" (${hex}) is neither a palette rung nor on emphasis_step.text_ramp`);
}

/**
 * Resolve one overlay recipe (tokens.json5 § 3e) for a (flavor,
 * variant), composited over `surface` (default `bg`; "frame" for the
 * variant's frame colour):
 *
 *   resolveOverlay(tokens, 'midnight', 'purple', 'selection')
 *     → { color: '#581c87', alpha: 0.5, flat: '#37194f' }
 *
 * `color` + `alpha` are for targets that blend; `flat` is the same
 * colour, pre-composited, for targets that can't. `border` is present
 * when the recipe has one.
 */
export function resolveOverlay(tokens, flavor, variant, name, opts = {}) {
  const recipe = tokens.overlay?.recipes?.[flavor]?.[name];
  if (!recipe) throw new Error(`resolveOverlay: no recipe ${flavor}.${name}`);
  if (String(recipe.color).startsWith("overlay.")) {
    throw new Error(`resolveOverlay: ${flavor}.${name} may not target another overlay`);
  }
  const surfaceName = opts.surface ?? "bg";
  // "frame" is the variant's frame (§ 3i), not a flavor surface.
  const base = surfaceName === "frame" ? resolveFrame(tokens, flavor, variant) : tokens.flavors[flavor].surface[surfaceName];
  if (!base) throw new Error(`resolveOverlay: unknown surface "${surfaceName}"`);
  const color = resolveColor(tokens, flavor, variant, recipe.color);
  const [r, g, b] = parseHex(color);
  const hexa = toHex([r, g, b]) + Math.round(recipe.alpha * 255).toString(16).padStart(2, "0");
  const out = { color, alpha: recipe.alpha, flat: alphaOver(color, base, recipe.alpha), hexa };
  if (recipe.border) out.border = resolveColor(tokens, flavor, variant, recipe.border);
  return out;
}

/**
 * An OKLCH colour as sRGB hex. `hue` is in radians. Chroma is reduced in
 * 0.002 steps until the colour fits the sRGB gamut, so a pale or very
 * light colour keeps its hue and lightness and gives up saturation.
 */
export function oklchToHex(l, c, hue) {
  const delin = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  for (let ch = c; ch >= 0; ch -= 0.002) {
    const A = ch * Math.cos(hue),
      B = ch * Math.sin(hue);
    const L_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const M_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const S_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [
      4.0767416621 * L_ - 3.3077115913 * M_ + 0.2309699292 * S_,
      -1.2684380046 * L_ + 2.6097574011 * M_ - 0.3413193965 * S_,
      -0.0041960863 * L_ - 0.7034186147 * M_ + 1.707614701 * S_,
    ];
    if (rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)) return toHex(rgb.map((v) => delin(Math.max(0, v)) * 255));
  }
  return toHex([l, l, l].map((v) => delin(v ** 3) * 255));
}

/**
 * The frame colour (tokens.json5 § 3i) for a (flavor, variant): the
 * flavor's recipe, with the variant supplying the hue.
 *
 *   resolveFrame(tokens, 'twilight', 'purple') → '#3b0764'
 */
export function resolveFrame(tokens, flavor, variant) {
  const recipe = tokens.frame?.recipes?.[flavor];
  if (!recipe) throw new Error(`resolveFrame: no frame recipe for ${flavor}`);
  if (recipe.surface) return tokens.flavors[flavor].surface[recipe.surface];
  if (recipe.hue_of) {
    const [, a, b] = oklab(resolveColor(tokens, flavor, variant, recipe.hue_of));
    return oklchToHex(recipe.l, recipe.c, Math.atan2(b, a));
  }
  const color = resolveColor(tokens, flavor, variant, recipe.color);
  if (!recipe.mix) return color;
  return mix(color, resolveColor(tokens, flavor, variant, recipe.mix), recipe.ratio);
}

/**
 * Accent-hued text that stays readable on the frame: the accent when it
 * clears 4.5:1 there, otherwise the nearest rung of the variant's hue
 * further from the frame (lighter on a dark frame, darker on a light
 * one). Throws when no rung of the hue clears.
 *
 *   frameAccentText(tokens, 'midnight', 'red') → '#fca5a5'  (500 → 300)
 */
export function frameAccentText(tokens, flavor, variant, frame = resolveFrame(tokens, flavor, variant)) {
  const accent = resolveAccent(tokens, flavor, variant);
  if (contrast(accent, frame) >= 4.5) return accent;
  const rungs = tokens.palette[variant];
  const order = Object.keys(rungs).sort((a, b) => a - b); // light → dark
  const i = order.indexOf(String(tokens.accent_shade[flavor][variant]));
  const step = relLum(accent) > relLum(frame) ? -1 : 1;
  for (let j = i + step; j >= 0 && j < order.length; j += step) {
    if (contrast(rungs[order[j]], frame) >= 4.5) return rungs[order[j]];
  }
  throw new Error(`frameAccentText: no ${variant} rung clears 4.5:1 on ${flavor}/${variant} frame ${frame}`);
}

/**
 * Fill in `flavors.<flavor>.frame.<variant> = { bg, accent_text }` from
 * the frame recipes (tokens.json5 § 3i). Emitted after `overlay`.
 * Mutates and returns `tokens`.
 */
export function expandFrames(tokens) {
  for (const fName of Object.keys(tokens.flavors)) {
    const byVariant = {};
    for (const variant of tokens.variant_hues) {
      const bg = resolveFrame(tokens, fName, variant);
      byVariant[variant] = { bg, accent_text: frameAccentText(tokens, fName, variant, bg) };
    }
    tokens.flavors[fName].frame = byVariant;
  }
  return tokens;
}

/**
 * Roles whose semantic colour is the same palette shade as the accent for
 * that role's own hue. Shade-index comparison (string-coerced, so `900`
 * and `"900"` collide) against the two shade rulesets — no colour math —
 * so it is exact, not approximate.
 *
 * See docs/superpowers/specs/2026-09-13-semantic-accent-collision-design.md.
 */
const COLLISION_GATED_ROLES = ["danger", "warning", "success"];

/**
 * Semantic roles deliberately exempt from the collision gate.
 *
 * `info`: sharing the primary blue is the convention across most design
 * systems and makes nothing unsafe: an info banner that matches the
 * primary is redundant, whereas a destructive button that matches it is
 * misleading. Both fixes for the one existing info collision
 * (midnight-blue) carry a real aesthetic cost, so the rule is stated for
 * the three roles that must read differently from the primary.
 *
 * Every key in `semantic_hues` must appear in exactly one of this list or
 * `COLLISION_GATED_ROLES` — `check()` enforces that below.
 */
const COLLISION_EXEMPT_ROLES = ["info"];

export function semanticAccentCollisions(tokens) {
  const out = [];
  for (const [flavor, roles] of Object.entries(tokens.semantic_shade ?? {})) {
    for (const role of COLLISION_GATED_ROLES) {
      const hue = tokens.semantic_hues?.[role];
      const semShade = roles?.[role];
      const accShade = tokens.accent_shade?.[flavor]?.[hue];
      if (hue == null || semShade == null || accShade == null) continue;
      if (String(semShade) === String(accShade)) {
        out.push({ flavor, role, hue, shade: String(semShade) });
      }
    }
  }
  return out;
}

/* =====================================================================
   JSON5 → JSON  (exported, used both by main() and the CSS generator)
   ===================================================================== */

export function json5ToJson(src) {
  let out = "";
  let i = 0;
  const n = src.length;

  while (i < n) {
    const c = src[i];
    const c2 = src.slice(i, i + 2);

    if (c2 === "//") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c2 === "/*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) throw new Error("Unterminated block comment");
      i = end + 2;
      continue;
    }
    if (c === '"') {
      out += c;
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + src[i + 1];
          i += 2;
          continue;
        }
        if (src[i] === '"') {
          out += src[i];
          i++;
          break;
        }
        out += src[i];
        i++;
      }
      continue;
    }
    if (c === "'") {
      out += '"';
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + src[i + 1];
          i += 2;
          continue;
        }
        if (src[i] === "'") {
          out += '"';
          i++;
          break;
        }
        if (src[i] === '"') {
          out += '\\"';
          i++;
          continue;
        }
        out += src[i];
        i++;
      }
      continue;
    }
    out += c;
    i++;
  }

  out = out.replace(/,(\s*[}\]])/g, "$1");
  out = out.replace(
    /([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*|[0-9]+)\s*:/g,
    (m, pre, key) => `${pre}"${key}":`,
  );
  return out;
}

export function resolveRefs(node, root) {
  if (typeof node === "string") {
    if (!node.startsWith("$")) return node;
    const path = node.slice(1).split(".");
    let cur = root;
    for (const part of path) {
      if (cur == null || !(part in cur)) {
        throw new Error(`Unknown reference: ${node}`);
      }
      cur = cur[part];
    }
    if (typeof cur === "string" && cur.startsWith("$"))
      return resolveRefs(cur, root);
    return cur;
  }
  if (Array.isArray(node)) return node.map((v) => resolveRefs(v, root));
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = resolveRefs(v, root);
    return out;
  }
  return node;
}

/**
 * Fill in the token groups that are derived rather than authored:
 * `flavors.*.semantic` from `semantic_shade`, `flavors.*.syntax` from
 * `syntax_shade` (issue #9). Both are the same shape as `ansi_shade` —
 * one shared hue map plus a per-flavor shade row.
 *
 * A slot whose hue names a palette hue resolves to `palette[hue][shade]`.
 * A slot whose hue names an entry of the flavor's own `text` ramp (only
 * `syntax.comment` today, → `fg_subtle`) resolves to that instead and
 * carries no shade.
 *
 * Mutates and returns `tokens`. Runs after `resolveRefs`, so `palette`
 * and `text` already hold literal hexes. Key order follows the hue maps,
 * and the derived groups are reinserted between `state` and `ansi` so
 * the emitted flavor shape is unchanged.
 */
export function expandShadeTables(tokens) {
  const groups = [
    ["semantic", tokens.semantic_hues, tokens.semantic_shade],
    ["syntax", tokens.syntax_hues, tokens.syntax_shade],
  ];

  for (const [fName, f] of Object.entries(tokens.flavors)) {
    for (const [group, hues, shades] of groups) {
      const out = {};
      for (const [slot, hue] of Object.entries(hues)) {
        if (hue in f.text) {
          out[slot] = f.text[hue];
          continue;
        }
        const shade = shades?.[fName]?.[slot];
        const hex = tokens.palette?.[hue]?.[shade];
        if (!hex) {
          throw new Error(
            `${group}_shade: no palette entry for ${fName}.${slot} → ${hue}-${shade}`,
          );
        }
        out[slot] = hex;
      }
      f[group] = out;
    }
    // Reinsert in authored order so tokens.json keeps its shape.
    const order = [
      "label",
      "type",
      "surface",
      "text",
      "accent_on",
      "border",
      "state",
      "semantic",
      "syntax",
      "ansi",
    ];
    const rebuilt = {};
    for (const k of order) if (k in f) rebuilt[k] = f[k];
    for (const k of Object.keys(f)) if (!(k in rebuilt)) rebuilt[k] = f[k];
    tokens.flavors[fName] = rebuilt;
  }
  return tokens;
}

/**
 * Fill in `flavors.<flavor>.overlay.<variant>.<name>` from the overlay
 * recipes (tokens.json5 § 3e): every recipe resolved for every variant
 * and flattened over the flavor's `bg`. Emitted after `ansi`, so the
 * existing flavor shape is unchanged up to that point.
 *
 * A role with a `terminal_foreground` also gets `terminal: { flat,
 * foreground }` — the recipe flattened over `bg_terminal`, and the
 * colour a terminal redraws selected text in.
 *
 * Mutates and returns `tokens`. Runs after expandShadeTables, because
 * recipes may name syntax slots and semantic roles.
 */
export function expandOverlays(tokens) {
  for (const fName of Object.keys(tokens.flavors)) {
    const byVariant = {};
    for (const variant of tokens.variant_hues) {
      const out = {};
      for (const [name, role] of Object.entries(tokens.overlay.roles)) {
        out[name] = resolveOverlay(tokens, fName, variant, name);
        if (role.terminal_foreground) {
          out[name].terminal = {
            flat: resolveOverlay(tokens, fName, variant, name, { surface: "bg_terminal" }).flat,
            foreground: resolveColor(tokens, fName, variant, role.terminal_foreground),
          };
        }
      }
      byVariant[variant] = out;
    }
    tokens.flavors[fName].overlay = byVariant;
  }
  return tokens;
}

/** Parsed tokens.json5 → fully resolved token object (refs, shade tables, overlays, frames). */
export function resolveTokens(parsed) {
  return expandFrames(expandOverlays(expandShadeTables(resolveRefs(parsed, parsed))));
}

/**
 * Convenience for downstream ports: load + parse + resolve in one call.
 *
 *   const tokens = await loadTokens();  // defaults to ../tokens.json5
 *   const accent = resolveAccent(tokens, 'midnight', 'purple');
 *   const sel    = tokens.flavors.midnight.overlay.purple.selection.flat;
 */
export async function loadTokens(path = join(ROOT, "tokens.json5")) {
  const src = await readFile(path, "utf8");
  return resolveTokens(JSON.parse(json5ToJson(src)));
}

/* =====================================================================
   SHAPE VALIDATION  (exported; run before anything is resolved further)
   ─────────────────────────────────────────────────────────────────────
   Role objects are free-form JSON5, so a typo such as `colour:` or
   `style: ["italics"]` used to pass silently and leave a port to fall
   back to whatever its own default was. Every role map is checked for
   allowed keys, known style names, and colour targets that resolve.
   ===================================================================== */

const STYLES = ["italic", "bold", "underline", "reverse"];
// Overlay gate classes (tokens.json5 § 3e): behind code, behind a label
// ("ui"), a surface wash, a non-text mark, a solid fill under accent_on.
const OVERLAY_CLASSES = ["code", "ui", "surface", "mark", "fill"];
const APP_GATES = ["text", "ui", "surface"];

/**
 * Structural check of the authored token maps. Takes tokens after
 * resolveRefs + expandShadeTables (overlays need not be expanded) and
 * returns a list of error strings, empty when everything is well-formed.
 */
export function validateShapes(tokens) {
  const errs = [];
  const flavors = Object.keys(tokens.flavors ?? {});
  const variants = tokens.variant_hues ?? [];
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const keysOk = (where, obj, allowed) => {
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) {
        errs.push(`✗ ${where}: unknown key "${k}" (allowed: ${allowed.join(", ")})`);
      }
    }
  };
  const stylesOk = (where, style) => {
    if (style === undefined) return;
    if (!Array.isArray(style)) {
      errs.push(`✗ ${where}.style must be an array`);
      return;
    }
    for (const st of style) {
      if (!STYLES.includes(st)) {
        errs.push(`✗ ${where}.style: unknown style "${st}" (known: ${STYLES.join(", ")})`);
      }
    }
  };
  // A target must resolve on every (flavor, variant) — a palette rung
  // that exists for one hue may be missing for another.
  const targetOk = (where, target, opts = {}) => {
    if (opts.noOverlay && String(target).startsWith("overlay.")) {
      errs.push(`✗ ${where}: "${target}" — overlay targets aren't allowed here`);
      return;
    }
    for (const fl of flavors) {
      for (const v of variants) {
        try {
          resolveColor(tokens, fl, v, target, opts);
        } catch {
          errs.push(`✗ ${where}: colour target "${target}" doesn't resolve on ${fl}/${v}`);
          return;
        }
      }
    }
  };
  const stringList = (where, list) => {
    if (list === undefined) return [];
    if (!Array.isArray(list) || list.some((x) => typeof x !== "string")) {
      errs.push(`✗ ${where} must be an array of strings`);
      return [];
    }
    return list;
  };
  const surfaceOk = (where, s) => {
    for (const fl of flavors) {
      if (!(s in tokens.flavors[fl].surface)) {
        errs.push(`✗ ${where} lists "${s}", missing from ${fl}.surface`);
      }
    }
  };

  // ── overlay (§ 3e) ──────────────────────────────────────────────────
  const ov = tokens.overlay;
  if (!isObj(ov?.roles) || !isObj(ov?.recipes)) {
    errs.push(`✗ overlay needs both "roles" and "recipes"`);
  } else {
    keysOk("overlay", ov, ["roles", "recipes"]);
    for (const [name, role] of Object.entries(ov.roles)) {
      const w = `overlay.roles.${name}`;
      if (!isObj(role)) {
        errs.push(`✗ ${w} must be an object`);
        continue;
      }
      keysOk(w, role, ["behind", "use", "text", "text_on_bg", "text_on", "surfaces", "terminal_foreground", "text_min", "contrast_min"]);
      if (role.text_min !== undefined) {
        if (typeof role.text_min !== "number" || !(role.text_min > 1 && role.text_min <= 21)) {
          errs.push(`✗ ${w}.text_min must be a number in (1, 21]`);
        } else if (role.behind !== "code") {
          errs.push(`✗ ${w}.text_min only applies to a "code" overlay`);
        }
      }
      if (role.terminal_foreground !== undefined && !TEXT_ALIASES.includes(role.terminal_foreground)) {
        errs.push(`✗ ${w}.terminal_foreground: "${role.terminal_foreground}" is not a text role`);
      }
      // Every role has exactly one gate class (spec: overlay recipes).
      if (!OVERLAY_CLASSES.includes(role.behind)) {
        errs.push(`✗ ${w}.behind is "${role.behind}" — expected one of ${OVERLAY_CLASSES.map((c) => `"${c}"`).join(", ")}`);
      }
      if (role.contrast_min !== undefined && (role.behind !== "mark" || typeof role.contrast_min !== "number" || !(role.contrast_min > 1))) {
        errs.push(`✗ ${w}.contrast_min: a number > 1, on a "mark" overlay only`);
      }
      // A fill's label is accent_on; every other class gates text roles.
      const textOk = (t) => TEXT_ALIASES.includes(t) || (role.behind === "fill" && t === "accent_on");
      if (["ui", "surface", "fill"].includes(role.behind)) {
        const text = stringList(`${w}.text`, role.text);
        if (!text.length) errs.push(`✗ ${w}: a "${role.behind}" overlay needs a non-empty text list`);
        for (const t of [...text, ...stringList(`${w}.text_on_bg`, role.text_on_bg)]) {
          if (!textOk(t)) errs.push(`✗ ${w}: "${t}" is not a text role here (accent_on only on a "fill")`);
        }
      }
      if (role.text_on !== undefined) {
        if (!isObj(role.text_on) || !["ui", "surface"].includes(role.behind)) {
          errs.push(`✗ ${w}.text_on: an object, on a "ui" or "surface" overlay only`);
        } else {
          for (const [t, list] of Object.entries(role.text_on)) {
            if (!TEXT_ALIASES.includes(t)) errs.push(`✗ ${w}.text_on: "${t}" is not a text role`);
            for (const sName of stringList(`${w}.text_on.${t}`, list)) {
              if (!(role.surfaces ?? []).includes(sName)) errs.push(`✗ ${w}.text_on.${t}: "${sName}" is not in surfaces`);
            }
          }
        }
      }
      if (["ui", "surface", "mark"].includes(role.behind)) {
        const surfaces = stringList(`${w}.surfaces`, role.surfaces);
        if (!surfaces.length) {
          errs.push(`✗ ${w}: a "${role.behind}" overlay needs a non-empty surfaces list`);
        }
        // "frame" is the variant's frame colour (§ 3i), not a flavor surface.
        for (const sName of surfaces) if (sName !== "frame") surfaceOk(`${w}.surfaces`, sName);
      }
    }
    for (const fl of Object.keys(ov.recipes)) {
      if (!flavors.includes(fl)) errs.push(`✗ overlay.recipes.${fl}: no such flavor`);
    }
    for (const fl of flavors) {
      const rows = ov.recipes[fl];
      if (!isObj(rows)) {
        errs.push(`✗ overlay.recipes.${fl} missing`);
        continue;
      }
      for (const name of Object.keys(ov.roles)) {
        if (!(name in rows)) errs.push(`✗ overlay.recipes.${fl}.${name} missing`);
      }
      for (const [name, r] of Object.entries(rows)) {
        const w = `overlay.recipes.${fl}.${name}`;
        if (!(name in ov.roles)) {
          errs.push(`✗ ${w}: no overlay.roles entry of that name`);
          continue;
        }
        if (!isObj(r)) {
          errs.push(`✗ ${w} must be an object`);
          continue;
        }
        keysOk(w, r, ["color", "alpha", "border"]);
        if (typeof r.alpha !== "number" || !(r.alpha > 0 && r.alpha <= 1)) {
          errs.push(`✗ ${w}.alpha must be a number in (0, 1]`);
        }
        if (r.color === undefined) errs.push(`✗ ${w}.color missing`);
        else targetOk(`${w}.color`, r.color, { noOverlay: true });
        if (r.border !== undefined) targetOk(`${w}.border`, r.border, { noOverlay: true });
      }
    }
  }

  // ── frame (§ 3i) ────────────────────────────────────────────────────
  const fr = tokens.frame;
  if (!isObj(fr)) {
    errs.push(`✗ frame missing`);
  } else {
    keysOk("frame", fr, ["min_step", "step_exempt", "recipes"]);
    if (typeof fr.min_step !== "number" || !(fr.min_step > 1)) errs.push(`✗ frame.min_step must be a number > 1`);
    if (fr.step_exempt === undefined) errs.push(`✗ frame.step_exempt missing (use [] for none)`);
    for (const fl of stringList("frame.step_exempt", fr.step_exempt)) {
      if (!flavors.includes(fl)) errs.push(`✗ frame.step_exempt: no such flavor "${fl}"`);
    }
    if (!isObj(fr.recipes)) {
      errs.push(`✗ frame.recipes missing`);
    } else {
      for (const fl of Object.keys(fr.recipes)) {
        if (!flavors.includes(fl)) errs.push(`✗ frame.recipes.${fl}: no such flavor`);
      }
      for (const fl of flavors) {
        const r = fr.recipes[fl];
        const w = `frame.recipes.${fl}`;
        if (!isObj(r)) {
          errs.push(`✗ ${w} missing`);
          continue;
        }
        keysOk(w, r, ["surface", "color", "mix", "ratio", "hue_of", "l", "c"]);
        const forms = ["surface", "color", "hue_of"].filter((k) => r[k] !== undefined);
        if (forms.length !== 1) {
          errs.push(`✗ ${w}: needs exactly one of "surface", "color" or "hue_of"`);
        }
        if (r.hue_of !== undefined) {
          targetOk(`${w}.hue_of`, r.hue_of, { noOverlay: true });
          if (!(typeof r.l === "number" && r.l > 0 && r.l < 1)) errs.push(`✗ ${w}.l must be an OKLCH lightness in (0, 1)`);
          if (!(typeof r.c === "number" && r.c >= 0 && r.c <= 0.4)) errs.push(`✗ ${w}.c must be an OKLCH chroma in [0, 0.4]`);
          if (r.mix !== undefined || r.ratio !== undefined) errs.push(`✗ ${w}: a "hue_of" recipe takes no mix or ratio`);
        } else if (r.l !== undefined || r.c !== undefined) {
          errs.push(`✗ ${w}: "l" and "c" only go with "hue_of"`);
        }
        if (r.surface !== undefined) {
          surfaceOk(`${w}.surface`, r.surface);
          // A frame is an opaque fill; bg_scrim is a translucent backdrop.
          if (r.surface === "bg_scrim") errs.push(`✗ ${w}.surface: "bg_scrim" is translucent, not a fill`);
          if (r.mix !== undefined || r.ratio !== undefined) errs.push(`✗ ${w}: a "surface" recipe takes no mix or ratio`);
        }
        if (r.color !== undefined) targetOk(`${w}.color`, r.color, { noOverlay: true });
        if (r.mix !== undefined) targetOk(`${w}.mix`, r.mix, { noOverlay: true });
        if ((r.mix === undefined) !== (r.ratio === undefined)) {
          errs.push(`✗ ${w}: "mix" and "ratio" go together`);
        } else if (r.ratio !== undefined && !(typeof r.ratio === "number" && r.ratio > 0 && r.ratio < 1)) {
          errs.push(`✗ ${w}.ratio must be a number in (0, 1)`);
        }
      }
    }
  }

  // ── control_boundary (§ 3f) ─────────────────────────────────────────
  const cb = tokens.control_boundary;
  if (!cb || typeof cb.min !== "number") {
    errs.push(`✗ control_boundary missing or has no numeric min`);
  }
  if (!Array.isArray(cb?.surfaces) || cb.surfaces.length === 0) {
    errs.push(`✗ control_boundary.surfaces missing or empty`);
  } else {
    for (const sName of cb.surfaces) surfaceOk("control_boundary.surfaces", sName);
  }
  for (const fl of flavors) {
    if (!tokens.flavors[fl].border?.control) errs.push(`✗ ${fl}.border.control missing`);
  }

  // ── distinct + apca_targets (§ 3g) ──────────────────────────────────
  const d = tokens.distinct;
  if (!isObj(d) || typeof d.min !== "number" || typeof d.related_min !== "number") {
    errs.push(`✗ distinct needs numeric "min" and "related_min"`);
  } else {
    keysOk("distinct", d, ["min", "related_min", "syntax", "ansi", "overlay", "app"]);
    if (d.overlay !== undefined) {
      keysOk("distinct.overlay", d.overlay, ["visible", "apart"]);
      const names = Object.keys(tokens.overlay?.roles ?? {});
      for (const n of stringList("distinct.overlay.visible", d.overlay.visible)) {
        if (!names.includes(n)) errs.push(`✗ distinct.overlay.visible: "${n}" is not an overlay`);
      }
      for (const pr of d.overlay.apart ?? []) {
        if (!Array.isArray(pr) || pr.length !== 2 || pr.some((x) => !names.includes(x))) {
          errs.push(`✗ distinct.overlay.apart: ${JSON.stringify(pr)} is not a pair of overlays`);
        }
      }
    }
    const slots = [...Object.keys(tokens.syntax_hues ?? {}), "fg"];
    for (const kind of ["alias", "related"]) {
      for (const pr of d.syntax?.[kind] ?? []) {
        if (!Array.isArray(pr) || pr.length !== 2 || pr.some((x) => !slots.includes(x))) {
          errs.push(`✗ distinct.syntax.${kind}: ${JSON.stringify(pr)} is not a pair of syntax slots`);
        }
      }
    }
    for (const [fl, pairs] of Object.entries(d.ansi?.exempt ?? {})) {
      if (!flavors.includes(fl)) {
        errs.push(`✗ distinct.ansi.exempt.${fl}: no such flavor`);
        continue;
      }
      for (const pr of pairs) {
        const ansi = tokens.flavors[fl].ansi;
        if (!Array.isArray(pr) || pr.length !== 2 || pr.some((x) => !(x in ansi))) {
          errs.push(`✗ distinct.ansi.exempt.${fl}: ${JSON.stringify(pr)} is not a pair of ansi slots`);
        }
      }
    }
  }
  for (const k of ["body", "syntax", "comment"]) {
    if (typeof tokens.apca_targets?.[k] !== "number") {
      errs.push(`✗ apca_targets.${k} missing or not a number`);
    }
  }

  // ── syntax_tokens.extended / semantic_token_recommendations ─────────
  // Targets here are the syntax vocabulary only: core slot, text alias,
  // semantic.<role>.
  const syntaxTarget = (where, target) => {
    const ok =
      target in (tokens.syntax_hues ?? {}) ||
      TEXT_ALIASES.includes(target) ||
      (typeof target === "string" &&
        target.startsWith("semantic.") &&
        target.slice(9) in (tokens.semantic_hues ?? {}));
    if (!ok) errs.push(`✗ ${where}: "${target}" is not a syntax slot, text alias or semantic.<role>`);
  };
  const syntaxEntry = (where, e, { allowNone = false } = {}) => {
    if (typeof e === "string") {
      if (allowNone && e === "none") return;
      syntaxTarget(where, e);
      return;
    }
    if (!isObj(e)) {
      errs.push(`✗ ${where} must be a string or { color?, style? }`);
      return;
    }
    keysOk(where, e, ["color", "style"]);
    if (e.color === undefined && e.style === undefined) {
      errs.push(`✗ ${where} has neither color nor style`);
    }
    if (e.color !== undefined) syntaxTarget(`${where}.color`, e.color);
    stylesOk(where, e.style);
  };
  for (const [k, e] of Object.entries(tokens.syntax_tokens?.extended ?? {})) {
    syntaxEntry(`syntax_tokens.extended.${k}`, e);
  }
  const str = tokens.semantic_token_recommendations ?? {};
  for (const [k, e] of Object.entries(str.types ?? {})) {
    syntaxEntry(`semantic_token_recommendations.types.${k}`, e);
  }
  for (const [k, e] of Object.entries(str.modifiers ?? {})) {
    syntaxEntry(`semantic_token_recommendations.modifiers.${k}`, e, { allowNone: true });
  }

  // ── workbench_color_roles (§ 13) ────────────────────────────────────
  const wb = tokens.workbench_color_roles ?? {};
  for (const group of ["signals", "git"]) {
    for (const [k, target] of Object.entries(wb[group] ?? {})) {
      targetOk(`workbench_color_roles.${group}.${k}`, target);
    }
  }
  for (const target of wb.bracket_pairs ?? []) {
    targetOk(`workbench_color_roles.bracket_pairs`, target);
  }
  if (wb.bracket_unexpected !== undefined) {
    targetOk(`workbench_color_roles.bracket_unexpected`, wb.bracket_unexpected);
  }

  // ── shell_roles / prompt_roles (§ 15–16) ────────────────────────────
  // fish reads one theme file, so a variable may be fed by one role
  // across both maps; likewise one PSReadLine key.
  const fed = { fish: new Map(), psreadline: new Map(), starship: new Map() };
  for (const [mapName, allowed, sinks] of [
    ["shell_roles", ["color", "background", "style", "fish", "psreadline"], ["fish", "psreadline"]],
    ["prompt_roles", ["color", "style", "starship", "fish"], ["starship", "fish"]],
  ]) {
    const m = tokens[mapName];
    if (!isObj(m?.roles)) {
      errs.push(`✗ ${mapName}.roles missing`);
      continue;
    }
    keysOk(mapName, m, mapName === "prompt_roles" ? ["surface", "roles", "language_hues"] : ["surface", "roles"]);
    if (typeof m.surface !== "string") errs.push(`✗ ${mapName}.surface missing`);
    else surfaceOk(`${mapName}.surface`, m.surface);
    for (const [name, role] of Object.entries(m.roles)) {
      const w = `${mapName}.roles.${name}`;
      if (!isObj(role)) {
        errs.push(`✗ ${w} must be an object`);
        continue;
      }
      keysOk(w, role, allowed);
      if (role.color === undefined && role.background === undefined && role.style === undefined) {
        errs.push(`✗ ${w} has no color, background or style`);
      }
      if (role.color !== undefined) targetOk(`${w}.color`, role.color, { surface: m.surface });
      if (role.background !== undefined) {
        targetOk(`${w}.background`, role.background, { surface: m.surface });
      }
      stylesOk(w, role.style);
      for (const sink of sinks) {
        for (const key of stringList(`${w}.${sink}`, role[sink])) {
          if (fed[sink].has(key)) {
            errs.push(`✗ ${w}.${sink}: "${key}" is already fed by ${fed[sink].get(key)}`);
          } else fed[sink].set(key, w);
        }
      }
    }
  }
  for (const [mod, hue] of Object.entries(tokens.prompt_roles?.language_hues ?? {})) {
    if (!variants.includes(hue)) {
      errs.push(`✗ prompt_roles.language_hues.${mod}: "${hue}" is not a variant hue`);
    }
  }

  // ── accent_on, fg_faint, fg_frame_dim, faint_text, emphasis_step (§ 3f, 3h, 3i)
  for (const fl of flavors) {
    if (typeof tokens.flavors[fl].accent_on !== "string") errs.push(`✗ ${fl}.accent_on missing`);
    if (!tokens.flavors[fl].text?.fg_faint) errs.push(`✗ ${fl}.text.fg_faint missing`);
    if (!tokens.flavors[fl].text?.fg_frame_dim) errs.push(`✗ ${fl}.text.fg_frame_dim missing`);
  }
  const ft = tokens.faint_text;
  if (!isObj(ft) || typeof ft.min !== "number") {
    errs.push(`✗ faint_text missing or has no numeric min`);
  } else {
    keysOk("faint_text", ft, ["min", "surfaces"]);
    const ss = stringList("faint_text.surfaces", ft.surfaces);
    if (!ss.length) errs.push(`✗ faint_text.surfaces missing or empty`);
    for (const sName of ss) surfaceOk("faint_text.surfaces", sName);
  }
  const es = tokens.emphasis_step;
  if (!isObj(es) || typeof es.min !== "number") {
    errs.push(`✗ emphasis_step missing or has no numeric min`);
  } else {
    keysOk("emphasis_step", es, ["min", "text_ramp"]);
    for (const k of stringList("emphasis_step.text_ramp", es.text_ramp)) {
      if (!TEXT_ALIASES.includes(k)) errs.push(`✗ emphasis_step.text_ramp: "${k}" is not a text role`);
    }
  }

  // ── app_roles (§ 17) ────────────────────────────────────────────────
  const app = tokens.app_roles;
  const appRoles = isObj(app?.roles) ? app.roles : {};
  const categoricalNames = new Set();
  if (!isObj(app?.roles)) {
    errs.push(`✗ app_roles.roles missing`);
  } else {
    keysOk("app_roles", app, ["surface", "roles", "mode_hues", "categorical"]);
    const surface = app.surface;
    if (typeof surface !== "string") errs.push(`✗ app_roles.surface missing`);
    else surfaceOk("app_roles.surface", surface);
    for (const [name, role] of Object.entries(app.roles)) {
      const w = `app_roles.roles.${name}`;
      if (!isObj(role)) {
        errs.push(`✗ ${w} must be an object`);
        continue;
      }
      keysOk(w, role, ["color", "background", "style", "gate", "emphasis", "use", "text_min"]);
      // An app surface may take its overlay's looser floor (§ 3e, the
      // selection exception) only by saying so, and only that floor.
      if (role.text_min !== undefined) {
        const ovName = String(role.background ?? "").startsWith("overlay.") ? role.background.slice(8) : undefined;
        const ovMin = tokens.overlay?.roles?.[ovName]?.text_min;
        if (role.gate !== "surface" || ovMin === undefined || role.text_min !== ovMin) {
          errs.push(`✗ ${w}.text_min: only a "surface" role on an overlay with the same text_min may set it`);
        }
      }
      if (!APP_GATES.includes(role.gate)) {
        errs.push(`✗ ${w}.gate is "${role.gate}" — expected ${APP_GATES.map((g) => `"${g}"`).join(", ")}`);
      }
      if (role.gate === "surface") {
        if (role.background === undefined) errs.push(`✗ ${w}: a "surface" role needs a background`);
        if (role.color !== undefined) errs.push(`✗ ${w}: a "surface" role takes no color — it gates every text colour on its background`);
      } else if (role.color === undefined) {
        errs.push(`✗ ${w}: a "${role.gate}" role needs a color`);
      }
      if (role.color !== undefined) targetOk(`${w}.color`, role.color, { surface });
      if (role.background !== undefined) targetOk(`${w}.background`, role.background, { surface });
      if (role.emphasis !== undefined) {
        if (typeof role.emphasis !== "boolean") errs.push(`✗ ${w}.emphasis must be true or false`);
        else if (role.emphasis) {
          if (role.gate !== "text" || role.color === undefined) {
            errs.push(`✗ ${w}: emphasis needs a "text" role with a color`);
          } else targetOk(`${w}.emphasis`, `emphasis.${role.color}`, { surface });
        }
      }
      stylesOk(w, role.style);
      if (role.use !== undefined && typeof role.use !== "string") errs.push(`✗ ${w}.use must be a string`);
    }
    for (const [mode, hue] of Object.entries(app.mode_hues ?? {})) {
      if (!variants.includes(hue)) errs.push(`✗ app_roles.mode_hues.${mode}: "${hue}" is not a variant hue`);
    }
    // Named colours are fixed per flavor: same names on every flavor,
    // and no target that changes with the variant (accent, overlay …).
    const cat = app.categorical;
    if (!isObj(cat)) {
      errs.push(`✗ app_roles.categorical missing`);
    } else {
      for (const fl of Object.keys(cat)) {
        if (!flavors.includes(fl)) errs.push(`✗ app_roles.categorical.${fl}: no such flavor`);
      }
      for (const fl of flavors) {
        if (!isObj(cat[fl])) {
          errs.push(`✗ app_roles.categorical.${fl} missing`);
          continue;
        }
        for (const n of Object.keys(cat[fl])) categoricalNames.add(n);
      }
      for (const fl of flavors) {
        if (!isObj(cat[fl])) continue;
        for (const n of categoricalNames) {
          if (!(n in cat[fl])) errs.push(`✗ app_roles.categorical.${fl}.${n} missing — every flavor names the same colours`);
        }
        for (const [n, target] of Object.entries(cat[fl])) {
          const w = `app_roles.categorical.${fl}.${n}`;
          if (String(target).startsWith("overlay.")) {
            errs.push(`✗ ${w}: "${target}" — overlay targets aren't allowed here`);
            continue;
          }
          let hexes;
          try {
            hexes = new Set(variants.map((v) => resolveColor(tokens, fl, v, target).toLowerCase()));
          } catch {
            errs.push(`✗ ${w}: colour target "${target}" doesn't resolve on ${fl}`);
            continue;
          }
          if (hexes.size > 1) errs.push(`✗ ${w}: "${target}" changes with the variant — a named colour must not`);
        }
      }
    }
  }
  const da = tokens.distinct?.app;
  if (da !== undefined) {
    if (!isObj(da)) errs.push(`✗ distinct.app must be an object`);
    else {
      keysOk("distinct.app", da, ["visible", "categorical_exempt"]);
      for (const n of stringList("distinct.app.visible", da.visible)) {
        if (appRoles[n]?.background === undefined) {
          errs.push(`✗ distinct.app.visible: "${n}" is not an app_roles role with a background`);
        }
      }
      for (const [fl, pairs] of Object.entries(da.categorical_exempt ?? {})) {
        if (!flavors.includes(fl)) {
          errs.push(`✗ distinct.app.categorical_exempt.${fl}: no such flavor`);
          continue;
        }
        for (const pr of pairs) {
          if (!Array.isArray(pr) || pr.length !== 2 || pr.some((x) => !categoricalNames.has(x))) {
            errs.push(`✗ distinct.app.categorical_exempt.${fl}: ${JSON.stringify(pr)} is not a pair of categorical colours`);
          }
        }
      }
    }
  }

  return errs;
}

/* =====================================================================
   GATES  (used by main(); every one runs before anything is written)
   ===================================================================== */

/**
 * Every contrast gate, plus the distinctness gate. Takes fully resolved
 * tokens (loadTokens / resolveTokens output). Returns failure strings.
 *
 * `onPair(row)` — optional — is called for every contrast pair a gate
 * evaluates, pass or fail: { group, where, fg, bg, ratio, min, apca? }.
 * That is what `--report` prints.
 */
function check(tokens, { onPair } = {}) {
  const warns = [];
  const pair = (group, where, fg, bg, min, apcaTarget) => {
    const ratio = contrast(fg, bg);
    onPair?.({ group, where, fg, bg, ratio, min, apcaTarget });
    if (ratio < min) {
      warns.push(`✗ ${where} (${fg} on ${bg}): ${ratio.toFixed(2)}:1 < ${min}`);
    }
  };

  // The collision gate below is an allowlist (COLLISION_GATED_ROLES), so a
  // role rename or a new semantic_hues entry that lands in neither list
  // would otherwise silently stop being checked. Keep the two lists in
  // lockstep with semantic_hues before trusting the gate.
  for (const role of COLLISION_GATED_ROLES) {
    if (!(role in (tokens.semantic_hues ?? {}))) {
      warns.push(
        `✗ collision gate names role "${role}" but semantic_hues has no such role — the gate is silently not checking it`,
      );
    }
  }
  for (const key of Object.keys(tokens.semantic_hues ?? {})) {
    if (
      !COLLISION_GATED_ROLES.includes(key) &&
      !COLLISION_EXEMPT_ROLES.includes(key)
    ) {
      warns.push(
        `✗ semantic role "${key}" is neither collision-gated nor explicitly exempt — add it to one list in tools/build-tokens.mjs`,
      );
    }
  }
  // No danger/warning/success token may be the same shade as the accent for
  // its own hue, or the states the two exist to distinguish are not
  // distinguishable. Shade-index comparison (string-coerced, so `900` and
  // `"900"` collide); see semanticAccentCollisions.
  for (const c of semanticAccentCollisions(tokens)) {
    warns.push(
      `✗ ${c.flavor}.semantic.${c.role} is ${c.hue}.${c.shade}, the same shade as accent_shade.${c.flavor}.${c.hue} — the two states are indistinguishable`,
    );
  }
  if (warns.length) return warns;

  const t = tokens.apca_targets;
  for (const [fName, f] of Object.entries(tokens.flavors)) {
    const bg = f.surface.bg;
    for (const hue of tokens.variant_hues) {
      const shade = tokens.accent_shade[fName][hue];
      pair("accent", `${fName}/${hue}-${shade} accent on bg`, tokens.palette[hue][shade], bg, 4.5);
    }
    pair("text", `${fName}.text.fg on bg`, f.text.fg, bg, 4.5, t.body);
    pair("text", `${fName}.text.fg_subtle on bg`, f.text.fg_subtle, bg, 4.5, t.comment);

    // Code is body text: the old 3:1 warning here was the large-text
    // threshold. Every slot clears 4.5:1 on the canvas (issue #19).
    for (const [slot, color] of Object.entries(f.syntax)) {
      pair("syntax", `${fName}.syntax.${slot} on bg`, color, bg, 4.5, slot === "comment" ? t.comment : t.syntax);
    }

    // Overlays (§ 3e). A "code" overlay sits behind whole lines of code,
    // so every syntax slot, fg, fg_subtle and the semantic colours must
    // stay readable on it — people read code while it is selected, on
    // the current line, inside a find match. The other classes ("ui",
    // "surface", "mark", "fill") are described in tokens.json5 § 3e.
    const codeText = {
      ...Object.fromEntries(Object.entries(f.syntax).map(([k, v]) => [`syntax.${k}`, v])),
      "text.fg": f.text.fg,
      "text.fg_subtle": f.text.fg_subtle,
      ...Object.fromEntries(Object.entries(f.semantic).map(([k, v]) => [`semantic.${k}`, v])),
    };
    for (const [name, role] of Object.entries(tokens.overlay.roles)) {
      for (const hue of tokens.variant_hues) {
        // The emitted overlay, or resolved here for a role added after expansion.
        const res = f.overlay[hue][name] ?? resolveOverlay(tokens, fName, hue, name);
        if (role.behind === "code") {
          const o = res;
          for (const [k, c] of Object.entries(codeText)) {
            pair("overlay", `${fName}/${hue} ${k} on overlay.${name}`, c, o.flat, role.text_min ?? 4.5);
          }
        } else if (role.behind === "fill") {
          const o = res;
          for (const k of role.text) {
            const c = k === "accent_on" ? f.accent_on : f.text[k];
            pair("overlay", `${fName}/${hue} ${k} on overlay.${name}`, c, o.flat, 4.5);
          }
        } else {
          for (const sName of role.surfaces) {
            const o = resolveOverlay(tokens, fName, hue, name, { surface: sName });
            const base = sName === "frame" ? f.frame[hue].bg : f.surface[sName];
            const where = `${fName}/${hue} overlay.${name} over ${sName}`;
            if (role.behind === "mark") {
              const dist = deltaE(o.flat, base);
              if (dist < tokens.distinct.related_min) warns.push(`✗ ${where} is ${dist.toFixed(1)} from it in OKLab, need ${tokens.distinct.related_min}`);
              if (role.contrast_min) pair("overlay", where, o.flat, base, role.contrast_min);
              continue;
            }
            const text = [...role.text, ...Object.entries(role.text_on ?? {}).filter(([, l]) => l.includes(sName)).map(([k]) => k)];
            for (const k of text) {
              pair("overlay", `${fName}/${hue} text.${k} on overlay.${name} over ${sName}`, f.text[k], o.flat, 4.5);
            }
            if (role.behind === "surface") {
              const dist = deltaE(o.flat, base);
              if (dist < tokens.distinct.related_min) warns.push(`✗ ${where} is ${dist.toFixed(1)} from it in OKLab, need ${tokens.distinct.related_min}`);
            }
          }
          for (const k of role.text_on_bg ?? []) {
            pair("overlay", `${fName}/${hue} text.${k} on overlay.${name} over bg`, f.text[k], res.flat, 4.5);
          }
        }
        const border = res.border;
        if (border) {
          pair("overlay", `${fName}/${hue} overlay.${name} border vs bg`, border, bg, tokens.control_boundary.min);
          pair("overlay", `${fName}/${hue} overlay.${name} border vs its fill`, border, res.flat, tokens.control_boundary.min);
        }
        // Behind terminal output the recipe composites over bg_terminal,
        // and the terminal redraws selected text in `terminal_foreground`.
        const term = res.terminal;
        if (term) {
          pair("overlay", `${fName}/${hue} text.${role.terminal_foreground} on overlay.${name} over bg_terminal`, term.foreground, term.flat, 4.5);
        }
      }
    }

    // Control boundaries: WCAG 1.4.11 (issue #15). `border.control` is
    // the one token a port can outline a control with and know the
    // component's boundary is identifiable. It has to hold on every
    // surface a control lands on, not just the canvas — a dialog button
    // sits on `bg`, a card button on `bg_soft`, a menu item on
    // `bg_overlay`, an input well on `bg_sunk`. The frame is not on the
    // list, for the reason given in tokens.json5 § 3f.
    for (const sName of tokens.control_boundary.surfaces) {
      pair("control", `${fName}.border.control on ${sName}`, f.border.control, f.surface[sName], tokens.control_boundary.min);
    }

    // ANSI slots must match the ansi_shade ruleset, and must clear
    // 4.5:1 against this flavor's bg_terminal — the one surface a
    // standalone terminal emulator shows. Both checks exist because
    // nothing else gates the 16-color palette: before issue #7 the
    // "verified ≥4.5:1" claims in tokens.json5 were hand-computed and
    // would have gone stale silently on the next shade edit.
    const bgTerm = f.surface.bg_terminal;
    const exempt = new Set(tokens.ansi_exempt?.[fName] ?? []);
    for (const [slot, hue] of Object.entries(tokens.ansi_hues)) {
      for (const [row, name] of [
        ["normal", slot],
        ["bright", `bright_${slot}`],
      ]) {
        const shade = tokens.ansi_shade?.[fName]?.[row]?.[slot];
        const expected = tokens.palette[hue][shade];
        if (f.ansi[name] !== expected) {
          warns.push(
            `✗ ${fName}.ansi.${name} is ${f.ansi[name]}, but ansi_shade says ${hue}-${shade} (${expected})`,
          );
        }
      }
    }
    for (const slot of exempt) {
      if (!(slot in f.ansi)) {
        warns.push(
          `✗ ${fName}: ansi_exempt lists "${slot}", which is not an ansi slot`,
        );
      }
    }
    for (const [slot, color] of Object.entries(f.ansi)) {
      if (exempt.has(slot)) continue;
      pair("ansi", `${fName}.ansi.${slot} on bg_terminal`, color, bgTerm, 4.5);
    }

    // The derived groups must cover their hue map exactly once per
    // flavor: a palette-hue slot needs a shade row entry, a text-alias
    // slot must not have one. expandShadeTables() throws on the missing
    // half, so what is left to catch here is the surplus — a stale shade
    // entry for a slot that resolves from the text ramp, or one for a
    // slot the hue map no longer has.
    for (const [group, hues, shades] of [
      ["semantic", tokens.semantic_hues, tokens.semantic_shade],
      ["syntax", tokens.syntax_hues, tokens.syntax_shade],
    ]) {
      const row = shades?.[fName] ?? {};
      for (const [slot, hue] of Object.entries(hues)) {
        if (hue in f.text && slot in row) {
          warns.push(
            `✗ ${group}_shade.${fName}.${slot} is set, but ${slot} resolves from text.${hue} and takes no shade`,
          );
        }
      }
      for (const slot of Object.keys(row)) {
        if (!(slot in hues)) {
          warns.push(
            `✗ ${group}_shade.${fName}.${slot} has no entry in ${group}_hues`,
          );
        }
      }
    }

    // Semantic colors must be readable (≥4.5:1) on every surface token
    // except bg_scrim (a translucent overlay, not a fill). The frame
    // gates below cover them on the frame.
    const semanticSurfaces = Object.entries(f.surface).filter(([k]) => k !== "bg_scrim");
    for (const [role, color] of Object.entries(f.semantic)) {
      for (const [sName, sColor] of semanticSurfaces) {
        pair("semantic", `${fName}.semantic.${role} on ${sName}`, color, sColor, 4.5);
      }
    }

    // Shell and prompt roles (§ 15–16): every role with a colour must
    // stay readable on what it is drawn on — its own background if it
    // has one, otherwise the map's surface (bg_terminal) — for every
    // variant, since `accent` and "overlay.*" vary with it.
    for (const mapName of ["shell_roles", "prompt_roles"]) {
      const m = tokens[mapName];
      const surface = m.surface;
      for (const [name, role] of Object.entries(m.roles)) {
        if (role.color === undefined) continue;
        for (const hue of tokens.variant_hues) {
          const fg = resolveColor(tokens, fName, hue, role.color, { surface });
          const back = role.background
            ? resolveColor(tokens, fName, hue, role.background, { surface })
            : f.surface[surface];
          pair(mapName, `${fName}/${hue} ${mapName}.${name}`, fg, back, 4.5);
        }
      }
    }
    for (const [mod, hue] of Object.entries(tokens.prompt_roles.language_hues)) {
      const fg = resolveColor(tokens, fName, hue, `hue.${hue}`);
      pair("prompt_roles", `${fName} prompt_roles.language_hues.${mod}`, fg, f.surface[tokens.prompt_roles.surface], 4.5);
    }

    // Text on an accent fill (issue #22): every accent of this flavor,
    // and the semantic colours, which apps use as badge fills too.
    for (const hue of tokens.variant_hues) {
      pair("accent_on", `${fName}/${hue} accent_on on accent`, f.accent_on, resolveAccent(tokens, fName, hue), 4.5);
    }
    for (const [role, color] of Object.entries(f.semantic)) {
      pair("accent_on", `${fName} accent_on on semantic.${role}`, f.accent_on, color, 4.5);
    }

    // fg_faint (§ 3f): the 3:1 floor on its surfaces, and fainter than
    // fg_subtle on each — otherwise it isn't the step below it.
    for (const sName of tokens.faint_text.surfaces) {
      const sColor = f.surface[sName];
      pair("faint", `${fName}.text.fg_faint on ${sName}`, f.text.fg_faint, sColor, tokens.faint_text.min);
      if (contrast(f.text.fg_faint, sColor) >= contrast(f.text.fg_subtle, sColor)) {
        warns.push(`✗ ${fName}.text.fg_faint (${f.text.fg_faint}) is not fainter than fg_subtle (${f.text.fg_subtle}) on ${sName}`);
      }
    }

    // fg_disabled: a disabled button's label sits on bg_soft. WCAG exempts
    // it, but it still has to be findable — and stay below fg_subtle.
    pair("text", `${fName}.text.fg_disabled on bg_soft`, f.text.fg_disabled, f.surface.bg_soft, 3);
    if (contrast(f.text.fg_disabled, f.surface.bg_soft) >= contrast(f.text.fg_subtle, f.surface.bg_soft)) {
      warns.push(`✗ ${fName}.text.fg_disabled (${f.text.fg_disabled}) is not dimmer than fg_subtle (${f.text.fg_subtle}) on bg_soft`);
    }

    // App roles (§ 17), on what each is drawn on — its background, or
    // the map's surface (bg_terminal) — for every variant.
    const app = tokens.app_roles;
    const appSurface = app.surface;
    const panelText = {
      ...Object.fromEntries(Object.entries(f.syntax).map(([k, v]) => [`syntax.${k}`, v])),
      "text.fg": f.text.fg,
      "text.fg_muted": f.text.fg_muted,
      "text.fg_subtle": f.text.fg_subtle,
      ...Object.fromEntries(Object.entries(f.semantic).map(([k, v]) => [`semantic.${k}`, v])),
    };
    for (const [name, role] of Object.entries(app.roles)) {
      for (const hue of tokens.variant_hues) {
        const opts = { surface: appSurface };
        const back = role.background
          ? resolveColor(tokens, fName, hue, role.background, opts)
          : f.surface[appSurface];
        const where = `${fName}/${hue} app_roles.${name}`;
        if (role.gate === "surface") {
          // An app's selection is the same signal as the editor's and
          // opts into its 3:1 floor (§ 3e); every other surface keeps 4.5:1.
          for (const [k, c] of Object.entries(panelText)) pair("app_roles", `${where}: ${k} on it`, c, back, role.text_min ?? 4.5);
          continue;
        }
        const min = role.gate === "ui" ? tokens.control_boundary.min : 4.5;
        pair("app_roles", where, resolveColor(tokens, fName, hue, role.color, opts), back, min);
        if (role.emphasis) {
          pair("app_roles", `${where} emphasis`, resolveColor(tokens, fName, hue, `emphasis.${role.color}`, opts), back, 4.5);
        }
      }
    }
    // Mode hues and named colours are variant-independent (validated),
    // so one variant stands for all six.
    const v0 = tokens.variant_hues[0];
    for (const [mode, hue] of Object.entries(app.mode_hues ?? {})) {
      const opts = { surface: appSurface };
      pair("app_roles", `${fName} app_roles.mode_hues.${mode}`, resolveColor(tokens, fName, v0, `hue.${hue}`), f.surface[appSurface], 4.5);
      pair("app_roles", `${fName} app_roles.mode_hues.${mode} emphasis`, resolveColor(tokens, fName, v0, `emphasis.hue.${hue}`, opts), f.surface[appSurface], 4.5);
    }
    for (const [n, target] of Object.entries(app.categorical[fName])) {
      pair("app_roles", `${fName} app_roles.categorical.${n}`, resolveColor(tokens, fName, v0, target), f.surface[appSurface], 4.5);
    }

    // Frame (§ 3i): the text a port may put on it, the semantic colours,
    // the git roles (file names in a sidebar), the accent as a non-text mark,
    // accent-hued text, the selected-item wash, and a lightness step
    // from bg.
    const selRole = tokens.overlay.roles.selected;
    const selRecipe = tokens.overlay.recipes[fName].selected;
    for (const hue of tokens.variant_hues) {
      const fr = f.frame[hue];
      const w = `${fName}/${hue}`;
      for (const k of ["fg", "fg_muted"]) pair("frame", `${w} text.${k} on frame`, f.text[k], fr.bg, 4.5);
      for (const [role, color] of Object.entries(f.semantic)) pair("frame", `${w} semantic.${role} on frame`, color, fr.bg, 4.5);
      for (const [role, target] of Object.entries(tokens.workbench_color_roles.git)) {
        pair("frame", `${w} workbench_color_roles.git.${role} on frame`, resolveColor(tokens, fName, hue, target), fr.bg, 4.5);
      }
      // fg_frame_dim: readable on every row state, and dimmer than fg_muted.
      const dim = f.text.fg_frame_dim;
      pair("frame", `${w} text.fg_frame_dim on frame`, dim, fr.bg, 4.5);
      for (const n of ["hover", "active", "selected"]) {
        pair("frame", `${w} text.fg_frame_dim on overlay.${n} over frame`, dim, resolveOverlay(tokens, fName, hue, n, { surface: "frame" }).flat, 4.5);
      }
      if (contrast(dim, fr.bg) >= contrast(f.text.fg_muted, fr.bg)) {
        warns.push(`✗ ${w} text.fg_frame_dim (${dim}) is not dimmer than fg_muted (${f.text.fg_muted}) on frame`);
      }
      pair("frame", `${w} accent on frame`, resolveAccent(tokens, fName, hue), fr.bg, tokens.control_boundary.min);
      pair("frame", `${w} frame.accent_text on frame`, fr.accent_text, fr.bg, 4.5);
      const wash = alphaOver(resolveColor(tokens, fName, hue, selRecipe.color), fr.bg, selRecipe.alpha);
      for (const k of selRole.text) pair("frame", `${w} text.${k} on overlay.selected over frame`, f.text[k], wash, 4.5);
      // The accent bar beside a selected row (WCAG 1.4.11): on the frame
      // it is accent_text, because the accent drops to 2.7:1 against the
      // wash on Midnight-red and Noon-orange.
      pair("frame", `${w} frame.accent_text vs overlay.selected over frame`, fr.accent_text, wash, tokens.control_boundary.min);
      if (!tokens.frame.step_exempt.includes(fName)) {
        pair("frame", `${w} frame vs bg`, fr.bg, bg, tokens.frame.min_step);
      }
    }
  }

  // The 12 core slots are the contract ports build against, so the hue
  // map has to stay in lockstep with syntax_tokens.core. Flavor-
  // independent, hence outside the loop above.
  for (const slot of tokens.syntax_tokens.core) {
    if (!(slot in tokens.syntax_hues)) {
      warns.push(
        `✗ syntax_tokens.core lists "${slot}", missing from syntax_hues`,
      );
    }
  }

  warns.push(...distinctnessIssues(tokens));
  return warns;
}

/**
 * The distinctness gate (tokens.json5 § 3g): resolved colours that must
 * not look alike, measured in OKLab. Returns failure strings.
 */
export function distinctnessIssues(tokens) {
  const out = [];
  const d = tokens.distinct;
  const key = (a, b) => [a, b].sort().join("|");
  const alias = new Set((d.syntax?.alias ?? []).map(([a, b]) => key(a, b)));
  const related = new Set((d.syntax?.related ?? []).map(([a, b]) => key(a, b)));
  const base = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];

  for (const [fName, f] of Object.entries(tokens.flavors)) {
    const colors = { ...f.syntax, fg: f.text.fg };
    const slots = Object.keys(colors);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const k = key(slots[i], slots[j]);
        if (alias.has(k)) continue;
        const min = related.has(k) ? d.related_min : d.min;
        const dist = deltaE(colors[slots[i]], colors[slots[j]]);
        if (dist < min) {
          out.push(
            `✗ ${fName}: syntax ${slots[i]} (${colors[slots[i]]}) and ${slots[j]} (${colors[slots[j]]}) are ${dist.toFixed(1)} apart in OKLab, need ${min} — alias them in distinct.syntax if that's on purpose`,
          );
        }
      }
    }
    const exempt = new Set((d.ansi?.exempt?.[fName] ?? []).map(([a, b]) => key(a, b)));
    for (const prefix of ["", "bright_"]) {
      const row = base.map((s) => prefix + s);
      for (let i = 0; i < row.length; i++) {
        for (let j = i + 1; j < row.length; j++) {
          if (exempt.has(key(row[i], row[j]))) continue;
          const dist = deltaE(f.ansi[row[i]], f.ansi[row[j]]);
          if (dist < d.min) {
            out.push(
              `✗ ${fName}: ansi ${row[i]} (${f.ansi[row[i]]}) and ${row[j]} (${f.ansi[row[j]]}) are ${dist.toFixed(1)} apart in OKLab, need ${d.min}`,
            );
          }
        }
      }
    }
    // Overlays (§ 3e): visible against what they sit on, and apart from
    // the overlays they share the screen with — by fill, or by a border.
    const ov = d.overlay ?? {};
    for (const variant of tokens.variant_hues) {
      const o = f.overlay[variant];
      for (const name of ov.visible ?? []) {
        const dist = deltaE(o[name].flat, f.surface.bg);
        if (dist < d.related_min) {
          out.push(`✗ ${fName}/${variant}: overlay.${name} (${o[name].flat}) is ${dist.toFixed(1)} from bg in OKLab, need ${d.related_min}`);
        }
        if (o[name].terminal) {
          const tDist = deltaE(o[name].terminal.flat, f.surface.bg_terminal);
          if (tDist < d.related_min) {
            out.push(`✗ ${fName}/${variant}: overlay.${name} over bg_terminal (${o[name].terminal.flat}) is ${tDist.toFixed(1)} from it in OKLab, need ${d.related_min}`);
          }
        }
      }
      for (const [a, b] of ov.apart ?? []) {
        const dist = deltaE(o[a].flat, o[b].flat);
        if (dist >= d.min) continue;
        const bordered = [o[a].border, o[b].border].some(
          (bc) => bc && contrast(bc, o[a].flat) >= tokens.control_boundary.min && contrast(bc, o[b].flat) >= tokens.control_boundary.min,
        );
        if (!bordered) {
          out.push(`✗ ${fName}/${variant}: overlay.${a} (${o[a].flat}) and ${b} (${o[b].flat}) are ${dist.toFixed(1)} apart in OKLab, need ${d.min} — or a border on one that clears ${tokens.control_boundary.min}:1 against both`);
        }
      }
    }
    // App roles (§ 17): named colours and mode hues pairwise apart,
    // and the `visible` surfaces showing against app_roles.surface.
    const app = tokens.app_roles;
    if (app) {
      const da = d.app ?? {};
      const v0 = tokens.variant_hues[0];
      const sets = [
        ["categorical", Object.entries(app.categorical?.[fName] ?? {}), da.categorical_exempt?.[fName] ?? []],
        ["mode_hues", Object.entries(app.mode_hues ?? {}).map(([m, h]) => [m, `hue.${h}`]), []],
      ];
      for (const [label, entries, ex] of sets) {
        const skip = new Set(ex.map(([a, b]) => key(a, b)));
        const hex = entries.map(([n, target]) => [n, resolveColor(tokens, fName, v0, target)]);
        for (let i = 0; i < hex.length; i++) {
          for (let j = i + 1; j < hex.length; j++) {
            if (skip.has(key(hex[i][0], hex[j][0]))) continue;
            const dist = deltaE(hex[i][1], hex[j][1]);
            if (dist < d.min) {
              out.push(`✗ ${fName}: app_roles.${label} ${hex[i][0]} (${hex[i][1]}) and ${hex[j][0]} (${hex[j][1]}) are ${dist.toFixed(1)} apart in OKLab, need ${d.min}`);
            }
          }
        }
      }
      const surface = f.surface[app.surface];
      for (const name of da.visible ?? []) {
        for (const variant of tokens.variant_hues) {
          const back = resolveColor(tokens, fName, variant, app.roles[name].background, { surface: app.surface });
          const dist = deltaE(back, surface);
          if (dist < d.related_min) {
            out.push(`✗ ${fName}/${variant}: app_roles.${name} (${back}) is ${dist.toFixed(1)} from ${app.surface} in OKLab, need ${d.related_min}`);
          }
        }
      }
    }
    for (const s of base) {
      if (exempt.has(key(s, `bright_${s}`))) continue;
      const dist = deltaE(f.ansi[s], f.ansi[`bright_${s}`]);
      if (dist < d.related_min) {
        out.push(
          `✗ ${fName}: ansi ${s} (${f.ansi[s]}) and bright_${s} (${f.ansi[`bright_${s}`]}) are ${dist.toFixed(1)} apart in OKLab, need ${d.related_min}`,
        );
      }
    }
  }
  return out;
}

/* =====================================================================
   Tiny self-test  (run when invoked as CLI with --test)
   ===================================================================== */

async function selfTest() {
  const real = await loadTokens();
  // A structural clone with one mutation — for the cases that prove a
  // gate or validator actually rejects something.
  const mutated = (fn) => {
    const t = structuredClone(real);
    fn(t);
    return t;
  };
  const has = (list, needle) => list.some((m) => m.includes(needle));

  const cases = [
    // mix
    [() => mix("#000000", "#ffffff", 0.5), "#808080", "mix 50/50 black+white"],
    [() => mix("#ffffff", "#000000", 0), "#000000", "mix p=0 returns B"],
    [() => mix("#ffffff", "#000000", 1), "#ffffff", "mix p=1 returns A"],
    [
      () => mix("#d8b4fe", "#171717", 0.25),
      "#473e51",
      "midnight selection (purple)",
    ],

    // selectedWash — issue #14
    [
      () => selectedWash({ surface: "#171717", accent: "#d8b4fe" }),
      "#3a3341",
      "midnight selected wash (purple) on bg",
    ],
    [
      () => selectedWash({ surface: "#404040", accent: "#d8b4fe" }),
      "#5b5562",
      "midnight selected wash (purple) on bg_soft",
    ],

    // alphaOver
    [
      () => alphaOver("#ffffff", "#171717", 0.08),
      "#2a2a2a",
      "8% white over midnight",
    ],
    [
      () => alphaOver("#000000", "#f5f5f5", 0.05),
      "#e9e9e9",
      "5% black over noon",
    ],

    // contrast (just sanity-check)
    [
      () => Math.round(contrast("#ffffff", "#000000")),
      21,
      "pure black/white = 21:1",
    ],
    [() => Math.round(contrast("#171717", "#171717")), 1, "same colour = 1:1"],

    // readableOn
    [() => readableOn("#171717"), "#f5f5f5", "readable on midnight"],
    [() => readableOn("#f5f5f5"), "#171717", "readable on noon"],
    [() => readableOn("#eab308"), "#171717", "readable on yellow.500 is dark text (was #f5f5f5 at 1.76:1, issue #22)"],
    [() => readableOn("#ef4444"), "#171717", "readable on red.500 picks the higher-contrast side"],

    // semanticAccentCollisions — a role whose semantic_shade equals the
    // accent_shade for its own hue is a collision; info is excluded by rule.
    [
      () =>
        semanticAccentCollisions({
          semantic_hues: {
            success: "green",
            warning: "yellow",
            danger: "red",
            info: "blue",
          },
          semantic_shade: {
            x: { success: 900, warning: 900, danger: 900, info: 300 },
          },
          accent_shade: { x: { red: 900, yellow: 700, green: 700, blue: 300 } },
        })
          .map((c) => `${c.flavor}.${c.role}`)
          .join(","),
      "x.danger",
      "collision: danger matches accent, info excluded even when it matches",
    ],
    [
      () =>
        semanticAccentCollisions({
          semantic_hues: {
            success: "green",
            warning: "yellow",
            danger: "red",
            info: "blue",
          },
          semantic_shade: {
            x: { success: 900, warning: 900, danger: 900, info: 900 },
          },
          accent_shade: { x: { red: 800, yellow: 800, green: 800, blue: 900 } },
        }).length,
      0,
      "no collision when every gated role differs from its accent",
    ],

    // perceptual helpers
    [() => deltaE("#123456", "#123456"), 0, "deltaE of a colour with itself is 0"],
    [() => Math.round(deltaE("#000000", "#ffffff")), 100, "deltaE black/white = 100"],
    [() => Math.round(apcaContrast("#000000", "#ffffff")), 106, "APCA black on white ≈ Lc 106"],
    [() => Math.round(apcaContrast("#ffffff", "#000000")), -108, "APCA white on black ≈ Lc -108"],

    // resolveColor / resolveOverlay — issue #19
    [() => resolveColor(real, "midnight", "purple", "accent.900"), "#581c87", "accent.<rung> follows the variant hue"],
    [() => resolveColor(real, "dawn", "red", "hue.green"), "#3f6212", "hue.<hue> resolves at that hue's accent rung"],
    [() => resolveColor(real, "dawn", "red", "semantic.danger"), "#7f1d1d", "semantic.<role>"],
    [() => resolveColor(real, "noon", "red", "keyword"), real.flavors.noon.syntax.keyword, "core syntax slot"],
    [
      () => resolveColor(real, "midnight", "purple", "overlay.selected"),
      "#3a3341",
      "overlay.selected over bg = the old 18% wash",
    ],
    [
      () => resolveOverlay(real, "midnight", "purple", "selected", { surface: "bg_soft" }).flat,
      selectedWash({ surface: "#404040", accent: "#d8b4fe" }),
      "resolveOverlay over another surface matches selectedWash()",
    ],
    [
      () => {
        try {
          resolveColor(real, "midnight", "red", "purple");
          return "resolved";
        } catch {
          return "threw";
        }
      },
      "threw",
      "a bare hue name is not a colour target",
    ],

    // app_roles vocabulary — issue #22
    [() => resolveColor(real, "midnight", "yellow", "accent_on"), "#171717", "accent_on is gray.900 on a dark flavor"],
    [() => resolveColor(real, "noon", "yellow", "accent_on"), "#f5f5f5", "accent_on is gray.100 on a light flavor"],
    [() => resolveColor(real, "dawn", "red", "border.control"), real.flavors.dawn.border.control, "border.<weight>"],
    [() => resolveColor(real, "dawn", "red", "fg_faint"), "#737373", "fg_faint is a text alias"],
    [() => resolveColor(real, "midnight", "purple", "emphasis.accent"), "#f3e8ff", "emphasis steps a dark-flavor accent lighter (300 → 100)"],
    [() => resolveColor(real, "noon", "red", "emphasis.accent"), "#991b1b", "emphasis steps a light-flavor accent darker (700 → 800)"],
    [() => resolveColor(real, "dawn", "orange", "emphasis.accent", { surface: "bg_terminal" }), "#9a3412", "at the end of the ramp emphasis steps back (dawn orange 900 → 800)"],
    [() => resolveColor(real, "midnight", "red", "emphasis.fg_subtle"), real.flavors.midnight.text.fg_muted, "emphasis on a grey steps along the text ramp"],
    [() => resolveColor(real, "noon", "red", "emphasis.fg"), real.flavors.noon.text.fg_muted, "emphasis.fg steps back to fg_muted"],
    [() => resolveColor(real, "twilight", "red", "emphasis.comment"), real.flavors.twilight.text.fg_muted, "a slot that is a ramp grey by value steps along the ramp"],
    [
      () => {
        try {
          resolveColor(real, "midnight", "red", "emphasis.overlay.panel");
          return "resolved";
        } catch {
          return "threw";
        }
      },
      "threw",
      "an overlay has no emphasis step",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.app_roles.roles.brand.gate = "texts"))), 'gate is "texts"'),
      true,
      "an unknown app_roles gate is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.app_roles.roles.message.color = "fg"))), "takes no color"),
      true,
      "a surface role with a color is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.app_roles.categorical.noon.red = "accent"))), "changes with the variant"),
      true,
      "a categorical colour that follows the variant is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => delete t.app_roles.categorical.dawn.pink)), "categorical.dawn.pink missing"),
      true,
      "a flavor missing a named colour is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.distinct.app.visible = ["brand"]))), "is not an app_roles role with a background"),
      true,
      "distinct.app.visible must name a surface role",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.accent_on = "#f5f5f5"))), "midnight/yellow accent_on on accent"),
      true,
      "light text on Midnight's yellow accent is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.noon.text.fg_faint = "#d4d4d4"))), "noon.text.fg_faint on bg"),
      true,
      "an fg_faint below 3:1 is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.noon.text.fg_faint = "#404040"))), "is not fainter than fg_subtle"),
      true,
      "an fg_faint stronger than fg_subtle is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.text.fg_disabled = "#525252"))), "midnight.text.fg_disabled on bg_soft"),
      true,
      "an fg_disabled below 3:1 on a button is caught (Midnight's old value: 1.33:1)",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.twilight.text.fg_disabled = "#b8b8b8"))), "twilight.text.fg_disabled (#b8b8b8) is not dimmer than fg_subtle"),
      true,
      "an fg_disabled as strong as fg_subtle is caught",
    ],
    [
      () => has(check(mutated((t) => (t.app_roles.roles.hint.color = "border.default"))), "midnight/red app_roles.hint"),
      true,
      "a ui role below 3:1 on bg_terminal is caught (border.default on Midnight)",
    ],
    [
      () => has(check(mutated((t) => (t.app_roles.roles.message_hover.background = "overlay.selected"))), "dawn/red app_roles.message_hover: text.fg_subtle on it"),
      true,
      "a message on the selected-item wash fails the surface gate (fg_subtle 3.94:1 on Dawn)",
    ],
    [
      () =>
        has(
          distinctnessIssues(mutated((t) => {
            for (const n of ["red", "orange", "yellow"]) t.app_roles.categorical.dawn[n] = `hue.${n}`;
          })),
          "dawn: app_roles.categorical red",
        ),
      true,
      "the categorical set at the accent rungs collides on Dawn (red/orange ΔE 6.3)",
    ],
    [
      () =>
        has(
          distinctnessIssues(mutated((t) => {
            for (const n of ["red", "orange", "yellow"]) t.app_roles.categorical.dawn[n] = `hue.${n}`;
            t.distinct.app.categorical_exempt = { dawn: [["red", "orange"]] };
          })),
          "dawn: app_roles.categorical red (#991b1b) and orange",
        ),
      false,
      "an exempt categorical pair is skipped",
    ],
    [
      () => has(distinctnessIssues(mutated((t) => (t.overlay.recipes.midnight.panel = { color: "gray.800", alpha: 0.5 }))), "midnight/red: app_roles.message"),
      true,
      "the old Midnight panel (ΔE 3.5 from bg_terminal) is caught",
    ],

    // validateShapes — typos fail instead of passing silently
    [() => validateShapes(real).length, 0, "real tokens are well-formed"],
    [
      () => has(validateShapes(mutated((t) => (t.shell_roles.roles.command = { colour: "accent" }))), 'unknown key "colour"'),
      true,
      "shell role with `colour:` is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.syntax_tokens.extended.label = { color: "fg", style: ["italics"] }))), 'unknown style "italics"'),
      true,
      "unknown style name is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.prompt_roles.roles.time.color = "fg_mutted"))), '"fg_mutted" doesn\'t resolve'),
      true,
      "unresolvable colour target is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => delete t.overlay.recipes.noon.find_match)), "overlay.recipes.noon.find_match missing"),
      true,
      "a flavor missing an overlay recipe is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => t.shell_roles.roles.keyword.fish.push("fish_color_command"))), "already fed by"),
      true,
      "two roles feeding one fish variable is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.overlay.roles.selection.terminal_foreground = "accent"))), "is not a text role"),
      true,
      "a terminal_foreground outside the text ramp is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => t.distinct.overlay.apart.push(["selection", "find_matches"]))), "is not a pair of overlays"),
      true,
      "an unknown overlay in distinct.overlay.apart is rejected",
    ],

    // gates — the real tokens pass, and each gate bites
    [() => check(real).length, 0, "real tokens pass every gate"],
    [
      () => has(check(mutated((t) => (t.overlay.recipes.midnight.selection = { color: "accent", alpha: 0.6 }))), "midnight/blue app_roles.selection: syntax.comment on it"),
      true,
      "an app selection below 3:1 is caught (it follows the overlay's text_min)",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.dawn.syntax.number = "#c2410c"))), "dawn.syntax.number on bg"),
      true,
      "syntax below 4.5:1 on bg is an error, not a 3:1 warning",
    ],
    [() => distinctnessIssues(real).length, 0, "real tokens pass the distinctness gate"],
    [
      () =>
        has(
          distinctnessIssues(mutated((t) => {
            for (const v of t.variant_hues) delete t.flavors.midnight.overlay[v].find_match_other.border;
          })),
          "midnight/yellow: overlay.inactive_selection",
        ),
      true,
      "without its border, find_match_other collides with the inactive selection on yellow",
    ],
    [
      () => has(distinctnessIssues(mutated((t) => (t.flavors.noon.overlay.red.selection.flat = t.flavors.noon.surface.bg))), "noon/red: overlay.selection"),
      true,
      "a selection indistinguishable from bg is caught",
    ],
    [
      () =>
        has(
          check(mutated((t) => (t.flavors.dawn.overlay.blue.find_match_other.border = t.flavors.dawn.overlay.blue.find_match_other.flat))),
          "find_match_other border vs its fill",
        ),
      true,
      "an overlay border that vanishes into its own fill is caught",
    ],
    [
      () => real.flavors.noon.overlay.blue.selection.terminal.flat,
      resolveOverlay(real, "noon", "blue", "selection", { surface: "bg_terminal" }).flat,
      "overlay.selection.terminal.flat is the recipe over bg_terminal",
    ],
    [
      () =>
        has(
          check(mutated((t) => (t.flavors.midnight.overlay.red.selection.terminal.foreground = t.flavors.midnight.ansi.magenta))),
          "midnight/red text.fg on overlay.selection over bg_terminal",
        ),
      true,
      "a terminal selection foreground below 4.5:1 is caught (ANSI magenta: 3.39:1)",
    ],
    [
      () => has(distinctnessIssues(mutated((t) => (t.flavors.dawn.syntax.parameter = "#7c2d12"))), "dawn: syntax parameter (#7c2d12) and type"),
      true,
      "dawn's old parameter/type browns (ΔE 4.6) are caught",
    ],
    [
      () => has(distinctnessIssues(mutated((t) => (t.flavors.midnight.ansi.blue = t.flavors.midnight.ansi.bright_blue))), "ansi blue"),
      true,
      "an ANSI colour identical to its bright version is caught",
    ],

    // Frame colours (docs/superpowers/specs/2026-11-16-frame-colours-design.md)
    [() => real.palette.purple[950], "#3b0764", "palette has the 950 rung"],
    [() => resolveColor(real, "twilight", "green", "accent.950"), "#1a2e05", "accent.950 follows the variant"],
    [
      () => ["red", "orange", "yellow", "green", "blue", "purple", "gray", "cyan"].every((h) => /^#[0-9a-f]{6}$/.test(real.palette[h][950])),
      true,
      "every palette row has a 950",
    ],
    [() => real.flavors.midnight.surface.bg_sunk, real.palette.gray[950], "midnight bg_sunk is gray.950"],
    [() => Object.values(real.flavors).every((f) => f.surface.bg_terminal === f.surface.bg), true, "bg_terminal is bg on every flavor"],
    [() => real.flavors.twilight.ansi.bright_black, "#adadad", "twilight bright_black clears 4.5:1 on #404040"],
    [() => real.flavors.noon.ansi.bright_black, "#6f6f6f", "noon bright_black clears 4.5:1 on #f5f5f5"],
    [() => real.flavors.twilight.overlay.orange.selection.flat, alphaOver(real.palette.orange[300], "#404040", 0.25), "twilight selection is 25% accent over bg"],
    [() => real.flavors.midnight.overlay.blue.inactive_selection.flat, alphaOver(real.palette.blue[300], "#171717", 0.15), "midnight inactive selection is 15% accent over bg"],
    [
      () => has(check(mutated((t) => (t.flavors.twilight.overlay.orange.selection.flat = "#5c5c5c"))), "twilight/orange syntax.comment on overlay.selection"),
      false,
      "a selection at 3.37:1 passes the 3:1 class",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.twilight.overlay.orange.find_match.flat = "#5c5c5c"))), "twilight/orange syntax.comment on overlay.find_match"),
      true,
      "a find match at 3.37:1 still fails 4.5:1",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.twilight.overlay.orange.selection.flat = "#7a7a7a"))), "twilight/orange syntax.comment on overlay.selection"),
      true,
      "a selection below 3:1 is caught",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.overlay.roles.selection.text_min = "3"))), "text_min must be a number"),
      true,
      "a non-numeric text_min is rejected",
    ],
    [() => resolveFrame(real, "midnight", "red"), "#621414", "midnight frame is the 50/50 mix of 900 and 950"],
    [() => resolveFrame(real, "midnight", "blue"), "#1b306f", "midnight blue frame"],
    [() => resolveFrame(real, "twilight", "purple"), "#3b0764", "twilight frame is 950"],
    [() => resolveFrame(real, "dawn", "red"), "#ffd6d2", "dawn frame is a pastel brighter than its canvas"],
    [() => resolveFrame(real, "dawn", "green"), "#d6e9c6", "dawn green frame"],
    // Issue #37: at L 0.98 the gamut clamped red, blue and purple to C 0.009.
    [
      () => real.variant_hues.every((v) => Math.hypot(...oklab(resolveFrame(real, "dawn", v)).slice(1)) >= 0.04),
      true,
      "every dawn frame carries visible colour (OKLCH C ≥ 0.04)",
    ],
    [() => resolveFrame(real, "noon", "blue"), "#bed2f3", "noon frame is a pastel darker than its canvas"],
    [() => resolveFrame(real, "noon", "yellow"), "#e0cfac", "noon yellow frame"],
    [() => real.frame.step_exempt.join(), "dawn", "only dawn is exempt from the frame step"],
    // Overlay gate classes and hexa (docs/superpowers/specs/2026-11-16-overlay-recipes-design.md)
    [() => real.flavors.midnight.overlay.purple.selection.hexa, "#d8b4fe40", "overlays publish hexa (#rrggbbaa)"],
    [() => real.flavors.midnight.overlay.purple.line_highlight.hexa, "#262626ff", "an opaque recipe's hexa ends in ff"],
    [() => has(validateShapes(mutated((t) => (t.overlay.roles.selection.behind = "glow"))), "overlay.roles.selection.behind"), true, "an unknown gate class is rejected"],
    [
      () => validateShapes(mutated((t) => t.overlay.roles.selected.surfaces.push("frame"))).length,
      0,
      "frame is a valid overlay surface",
    ],
    [
      () =>
        has(
          check(
            mutated((t) => {
              t.overlay.roles.test_mark = { behind: "mark", surfaces: ["bg", "frame"], contrast_min: 3 };
              for (const fl of Object.keys(t.flavors)) t.overlay.recipes[fl].test_mark = { color: "fg_subtle", alpha: 0.05 };
            }),
          ),
          "overlay.test_mark",
        ),
      true,
      "a mark below its visibility and contrast_min is caught",
    ],
    [
      () =>
        has(
          check(
            mutated((t) => {
              t.overlay.roles.test_fill = { behind: "fill", text: ["accent_on"] };
              for (const fl of Object.keys(t.flavors)) t.overlay.recipes[fl].test_fill = { color: "accent", alpha: 0.2 };
            }),
          ),
          "accent_on on overlay.test_fill",
        ),
      true,
      "a fill too weak for accent_on is caught",
    ],
    [() => has(validateShapes(mutated((t) => (t.overlay.roles.selected.text = ["accent_on"]))), "accent_on"), true, "accent_on is only a fill's text"],
    [() => real.flavors.twilight.overlay.orange.highlight?.flat, alphaOver("#fdba74", "#404040", 0.15), "highlight is 15% accent over bg"],
    [() => real.flavors.dawn.overlay.red.merge_current?.flat, real.palette.blue[100], "dawn merge_current is blue.100"],
    [
      () => real.flavors.midnight.overlay.red.validation_error?.flat,
      alphaOver(real.flavors.midnight.semantic.danger, "#171717", 0.06),
      "validation_error is 6% danger over bg",
    ],
    [
      () => has(check(mutated((t) => (t.overlay.recipes.midnight.slider_active = { color: "fg_subtle", alpha: 0.7 }))), "midnight/yellow overlay.slider_active over frame"),
      true,
      "slider_active at 70% falls below 3:1 on Midnight's frame",
    ],
    [() => has(check(mutated((t) => (t.overlay.recipes.twilight.hover = { color: "gray.100", alpha: 0.04 }))), "overlay.hover over"), true, "an invisible hover is caught"],
    [() => real.flavors.noon.overlay.blue.button_hover?.flat, real.palette.blue[800], "button_hover is the accent's emphasis step (noon blue 700 → 800)"],
    [
      () => has(check(mutated((t) => (t.overlay.recipes.twilight.hover = { color: "gray.100", alpha: 0.2 }))), "twilight/red text.fg_muted on overlay.hover over bg"),
      true,
      "text_on gates fg_muted on the surfaces it lists",
    ],
    [
      () => has(check(mutated((t) => (t.overlay.recipes.twilight.hover = { color: "gray.100", alpha: 0.2 }))), "text.fg_muted on overlay.hover over bg_soft"),
      false,
      "text_on leaves fg_muted ungated on the other surfaces",
    ],
    [
      () =>
        Object.values(real.flavors).every((f) =>
          Object.values(f.overlay).every((byName) =>
            Object.values(byName).every((o) => {
              const [r, g, b, a] = parseHex(o.hexa);
              const back = alphaOver(toHex([r, g, b]), f.surface.bg, a / 255);
              return parseHex(back).every((c, i) => Math.abs(c - parseHex(o.flat)[i]) <= 1);
            }),
          ),
        ),
      true,
      "every hexa composited over bg lands on flat (±1 per channel)",
    ],
    [() => real.flavors.dawn.overlay.yellow.warning_hover?.flat, real.palette.yellow[800], "warning_hover is semantic.warning's emphasis step (dawn 900 → 800)"],
    [
      () => resolveOverlay(real, "midnight", "red", "selected", { surface: "frame" }).flat,
      alphaOver("#ef4444", "#621414", 0.18),
      "resolveOverlay composites over the variant's frame",
    ],
    [
      () => resolveColor(real, "noon", "blue", "overlay.selected", { surface: "frame" }),
      alphaOver(real.palette.blue[700], "#bed2f3", 0.18),
      "overlay.<name> resolves over the frame too",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.frame.red.accent_text = "#ef4444"))), "midnight/red frame.accent_text vs overlay.selected over frame"),
      true,
      "an accent bar below 3:1 against the selected wash on the frame is caught (midnight red accent: 2.74:1)",
    ],
    [() => real.flavors.twilight.frame?.green?.bg, "#1a2e05", "frames are emitted per variant"],
    [() => frameAccentText(real, "midnight", "red"), "#fca5a5", "midnight red accent text steps to red.300 (accent is 3.42:1)"],
    [() => frameAccentText(real, "midnight", "blue"), real.palette.blue[300], "an accent that clears stays the accent"],
    [
      () => {
        try {
          frameAccentText(real, "midnight", "red", "#808080");
          return "resolved";
        } catch (e) {
          return /midnight\/red.*#808080/.test(e.message);
        }
      },
      true,
      "no clearing rung throws with flavor, variant and frame",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.frame.red.bg = t.flavors.midnight.surface.bg))), "midnight/red frame vs bg"),
      true,
      "a frame too close to bg is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.noon.frame.red.bg = t.flavors.noon.surface.bg))), "noon/red frame vs bg"),
      true,
      "a light-flavor frame too close to bg is caught",
    ],
    [
      () => has(check(mutated((t) => (t.frame.step_exempt = []))), "dawn/red frame vs bg"),
      true,
      "dawn's frame needs its step exemption",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.dawn.frame.green.bg = "#a9bb9a"))), "dawn/green semantic.success on frame"),
      true,
      "a darker dawn pastel drops the git colours below 4.5:1",
    ],
    [
      () => has(check(mutated((t) => (t.workbench_color_roles.git.ignored = "comment"))), "midnight/yellow workbench_color_roles.git.ignored on frame"),
      true,
      "a git role below 4.5:1 on the frame is caught (comment on Midnight: 3.96:1)",
    ],
    [() => resolveColor(real, "twilight", "red", "fg_frame_dim"), "#b0b0b0", "fg_frame_dim is a text alias"],
    [() => has(validateShapes(mutated((t) => delete t.flavors.dawn.text.fg_frame_dim)), "dawn.text.fg_frame_dim missing"), true, "a missing fg_frame_dim is rejected"],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.text.fg_frame_dim = "#999999"))), "midnight/yellow text.fg_frame_dim on frame"),
      true,
      "an fg_frame_dim below 4.5:1 on the frame is caught",
    ],
    // One grey step dimmer than each value: only the tightest wash fails.
    [
      () => has(check(mutated((t) => (t.flavors.midnight.text.fg_frame_dim = "#c3c3c3"))), "text.fg_frame_dim on overlay.selected over frame"),
      true,
      "midnight's fg_frame_dim is the dimmest the selected row allows",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.noon.text.fg_frame_dim = "#474747"))), "text.fg_frame_dim on overlay.active over frame"),
      true,
      "noon's fg_frame_dim is the dimmest a pressed row allows",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.noon.text.fg_frame_dim = "#5a5a5a"))), "text.fg_frame_dim on overlay.hover over frame"),
      true,
      "an fg_frame_dim below 4.5:1 on a hovered row is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.dawn.text.fg_frame_dim = "#404040"))), "is not dimmer than fg_muted"),
      true,
      "an fg_frame_dim as strong as fg_muted is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.frame.red.accent_text = "#ef4444"))), "midnight/red frame.accent_text on frame"),
      true,
      "accent text below 4.5:1 on the frame is caught",
    ],
    [
      () => has(check(mutated((t) => (t.flavors.midnight.frame.red.bg = "#7a7a7a"))), "midnight/red text.fg_muted on frame"),
      true,
      "fg_muted below 4.5:1 on the frame is caught",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.twilight = { color: "accent.975" }))), "frame.recipes.twilight.color"),
      true,
      "a frame rung some hue lacks is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.dawn = { surface: "bg_sunk", color: "accent" }))), "frame.recipes.dawn"),
      true,
      "surface and color together are rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.midnight = { color: "accent.900", mix: "accent.950" }))), "ratio"),
      true,
      "mix without ratio is rejected",
    ],
    [() => Object.values(real.flavors).some((f) => "bg_inset" in f.surface), false, "bg_inset is gone"],
    [
      () => has(check(mutated((t) => (t.app_roles.roles.message_hover.background = "overlay.inactive_selection"))), "twilight/orange app_roles.message_hover: syntax.comment on it"),
      true,
      "an app surface on a selection overlay keeps 4.5:1 unless it opts in (message_hover)",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.app_roles.roles.message.text_min = 3))), "text_min"),
      true,
      "app text_min is rejected unless the role's background overlay carries the same text_min",
    ],
    [() => has(validateShapes(mutated((t) => delete t.frame.step_exempt)), "frame.step_exempt"), true, "a missing frame.step_exempt is rejected"],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.noon = { hue_of: "accent.500", l: 1.2, c: 0.05 }))), "frame.recipes.noon.l"),
      true,
      "an OKLCH lightness outside (0, 1) is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.noon = { hue_of: "accent.500", color: "accent", l: 0.86, c: 0.05 }))), "frame.recipes.noon"),
      true,
      "hue_of and color together are rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.noon = { hue_of: "accent.550", l: 0.86, c: 0.05 }))), "frame.recipes.noon.hue_of"),
      true,
      "a hue_of rung that doesn't exist is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.dawn = { surface: "bg_sunk", mix: "accent.950", ratio: 0.5 }))), "frame.recipes.dawn"),
      true,
      "a surface recipe with mix is rejected",
    ],
    [
      () => has(validateShapes(mutated((t) => (t.frame.recipes.dawn = { surface: "bg_scrim" }))), "frame.recipes.dawn.surface"),
      true,
      "a translucent frame surface is rejected",
    ],
  ];

  let pass = 0,
    fail = 0;
  for (const [fn, expected, name] of cases) {
    const got = fn();
    if (got === expected) {
      console.log(`  ✓ ${name}`);
      pass++;
    } else {
      console.log(
        `  ✗ ${name} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`,
      );
      fail++;
    }
  }
  console.log(`\n  ${pass}/${pass + fail} passed.`);
  return fail === 0;
}

/* =====================================================================
   CLI entry
   ===================================================================== */

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--test")) {
    console.log("Self-test:");
    process.exit((await selfTest()) ? 0 : 1);
  }

  const opts = Object.fromEntries(
    args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
  );

  const checkMode = args.includes("--check");
  const reportMode = args.includes("--report");

  const srcPath = join(ROOT, "tokens.json5");
  const outPath = opts.out || join(ROOT, "tokens.json");
  const jsOutPath = join(ROOT, "dist", "tokens.js");

  // Shape first: a typo'd role key would otherwise surface as a
  // confusing resolution error, or not at all.
  const parsed = JSON.parse(json5ToJson(await readFile(srcPath, "utf8")));
  const partial = expandShadeTables(resolveRefs(parsed, parsed));
  const shapeErrs = validateShapes(partial);
  if (shapeErrs.length) {
    console.error("Shape errors in tokens.json5 (nothing written):");
    for (const e of shapeErrs) console.error("  " + e);
    process.exit(1);
  }
  const tokens = expandFrames(expandOverlays(partial));

  // Gates run BEFORE anything is written, so a failing build leaves the
  // previous tokens.json / dist/tokens.js on disk untouched — a port on
  // a local-path dependency never picks up rejected values.
  const rows = [];
  const warns = check(tokens, { onPair: (r) => rows.push(r) });

  if (reportMode) {
    printReport(rows);
    process.exit(warns.length ? 1 : 0);
  }

  if (warns.length) {
    console.error("Gate failures (nothing written):");
    for (const w of warns) console.error("  " + w);
    process.exit(1);
  }

  const jsonOut = JSON.stringify(tokens, null, 2);
  const jsOut =
    `// AUTO-GENERATED from tokens.json5 — do not edit.\n` +
    `export default ${jsonOut};\n`;

  if (checkMode) {
    const drift = [];
    for (const [path, expected] of [
      [outPath, jsonOut],
      [jsOutPath, jsOut],
    ]) {
      let existing = "";
      try {
        existing = await readFile(path, "utf8");
      } catch {}
      if (existing !== expected) drift.push(relative(ROOT, path));
    }
    if (drift.length) {
      console.error(
        `✗ ${drift.join(", ")} out of date — run \`node tools/build-tokens.mjs\`.`,
      );
      process.exit(1);
    }
    console.log(`✓ ${relative(ROOT, outPath)} matches tokens.json5`);
    console.log(`✓ ${relative(ROOT, jsOutPath)} matches tokens.json5`);
  } else {
    await writeFile(outPath, jsonOut);
    await mkdir(join(ROOT, "dist"), { recursive: true });
    await writeFile(jsOutPath, jsOut);
    console.log(`✓ ${relative(ROOT, outPath)}`);
    console.log(`✓ ${relative(ROOT, jsOutPath)}`);
  }

  console.log(`\n✓ ${rows.length} contrast pairs gated, all pass:`);
  console.log("  accents on bg · text and every syntax slot on bg at 4.5:1");
  console.log("  every syntax slot, fg, fg_subtle and semantic colour on every code overlay (3:1 on the selections)");
  console.log("  the selected-item wash on every sanctioned surface · overlay borders at 3:1 on bg and fill");
  console.log("  the terminal selection foreground on selection over bg_terminal");
  console.log("  border.control at 3:1 on every control surface (WCAG 1.4.11)");
  console.log("  ansi.* on bg_terminal · semantic colours on every surface");
  console.log("  shell_roles, prompt_roles and app_roles on what they're drawn on");
  console.log("  accent_on on every accent and semantic fill · fg_faint at 3:1 on bg and bg_terminal · fg_disabled at 3:1 on bg_soft");
  console.log("  on every frame: fg, fg_muted, fg_frame_dim, semantic colours, git roles, accent text, the selected wash · accent at 3:1 · the step from bg");
  console.log("✓ Resolved colours and overlays pass the OKLab distinctness gate.");
  console.log("✓ Shade tables, overlay recipes and role maps are well-formed.");
  const below = rows.filter((r) => r.apcaTarget && Math.abs(apcaContrast(r.fg, r.bg)) < r.apcaTarget);
  console.log(
    `ℹ APCA (informational): ${below.length} of ${rows.filter((r) => r.apcaTarget).length} on-canvas text pairs below their Lc target — \`npm run report\` for detail.`,
  );
}

/** `--report`: every gated pair with its WCAG ratio and APCA Lc. */
function printReport(rows) {
  const groups = [...new Set(rows.map((r) => r.group))];
  for (const group of groups) {
    console.log(`\n── ${group} ${"─".repeat(Math.max(0, 60 - group.length))}`);
    for (const r of rows.filter((x) => x.group === group)) {
      printRow(r);
    }
  }
}

function printRow(r) {
  const lc = Math.abs(apcaContrast(r.fg, r.bg));
  const wcagMark = r.ratio < r.min ? "✗" : " ";
  const apcaNote = r.apcaTarget
    ? `Lc ${lc.toFixed(0).padStart(3)}${lc < r.apcaTarget ? ` < ${r.apcaTarget}` : ""}`
    : `Lc ${lc.toFixed(0).padStart(3)}`;
  console.log(
    `${wcagMark} ${r.ratio.toFixed(2).padStart(5)}:1  ${apcaNote.padEnd(12)}  ${r.where}`,
  );
}

// Only run the CLI when invoked directly (not when imported as a module).
const isMain = import.meta.url === pathToFileURL(process.argv[1] || "").href;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
