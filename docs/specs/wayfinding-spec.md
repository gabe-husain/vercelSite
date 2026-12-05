# Spec: Wayfinding — Worn Paths, 必看, Farmer's Corner, and Tint

**Site:** Gabriel's personal site (Next.js 15 app router, Tailwind + shadcn, CSS vars in `src/app/globals.css`)
**Status:** Ready for implementation; items marked **[ASK GABRIEL]** need his input. Stop and ask him rather than guessing.
**Author:** Gabriel + Claude, Nov 2026

---

## 1. Why

Visitors follow stories they build themselves more easily than ones an expert builds for them. So the site shouldn't lead a tour. It should shape the space and let each visitor's own path show up quietly. Four pieces:

1. **Worn paths.** Things a visitor has opened look a little worn, like a stair tread or a thumbed book. There are no badges and no "you've been here" text.
2. **必看 (bìkàn, "must see").** A small, hand-weighted pointer on the home page to the one promoted thing this visitor hasn't opened yet.
3. **Farmer's Corner.** A small, warm block at the bottom of the home page that sends traffic to the Farmer's Almanac and recent posts.
4. **Tint.** A very light purple cast over the existing sepia (light) and gray (dark), plus slight per-page and per-button hue differences that read as "the same color" but aren't.

**Hard constraints:** lightweight, no backend, and nothing leaves the visitor's browser. No new dependencies. No cookie banner should be needed. Vercel Analytics stays as is for aggregate counts.

---

## 2. The trail (shared foundation)

### Data
A single `localStorage` key, `gh-trail-v1`:

```ts
type Trail = {
  v: 1;
  visits: Record<string, { n: number; last: number }>; // id -> count, last-visit epoch ms
};
```

- **IDs:** use `page:/projects`, `page:/myInv/kitchen` and so on for routes. Use `card:<id>` for cards. Cards need a stable `id` field added to every object in `src/app/projects/cardData.tsx`, for example `id: "vowel-lab"`. Don't derive IDs from array index or title.
- Count at most once per page per session (a `sessionStorage` guard). Reloading shouldn't wear things down.
- Cap stored entries at about 200 and drop the oldest `last` first. The whole thing should stay well under 10 KB.
- Wrap every read and write in try/catch. Private mode, blocked storage, or bad JSON means an empty trail, never an error.

### Module
Create `src/lib/trail.ts`, which has no React and is plain functions:
`readTrail()`, `recordVisit(id)`, `visitCount(id)`, `clearTrail()`, and `subscribe(fn)`. `subscribe` fires on writes and on the `storage` event so other tabs stay in sync.

Create `src/hooks/useTrail.ts`, a small client hook using `useSyncExternalStore` over that module.

**Hydration:** the server always renders the state with no trail. Apply wear only after mount using `data-*` attributes. Expect no hydration warnings and no layout shift.

### Recording
- **Pages:** add a tiny client `<TrailRecorder />` to `src/app/layout.tsx` that calls `recordVisit("page:" + pathname)` on route change (`usePathname`).
- **Cards:** `Deck.tsx` is a server component. Add a small client wrapper around the card's link that records `card:<id>` on click, and also on middle-click and cmd-click. Many cards link to external sites, so the click is the only signal.

---

## 3. Worn paths (visual)

Map each visit count to a wear level on the element: `data-wear="0|1|2|3"`, where 0 is unvisited, 1 is one visit, 2 is two or three visits, and 3 is four or more.

Wear should feel physical and subtle, never like a status badge. Starting values, to tune by eye:

| level | effect |
|---|---|
| 0 | as it is today |
| 1 | border about 15% softer, shadow slightly flatter |
| 2 | plus a faint warm patina on the card (about 2–3% overlay of `--patina`), title weight reduced by about 50 (e.g. 600 → 550 if using a variable font, otherwise skip) |
| 3 | plus the top edge looks rubbed: a very soft inner highlight along the top edge, as if pressed many times |

- Apply wear to project cards, the 必看 card, Farmer's Corner links, and navbar items. For navbar items, wear only the underline or border, never the text.
- Use transitions so wear fades in after mount (about 600 ms).
- Respect `prefers-reduced-motion`: no fade, just the final state.
- **Never** lower text contrast below WCAG AA.

### Clear the trail
Add one quiet line at the bottom of the footer, on every page, under the existing GitHub/X row:

> *sweep your path* ·

- Clicking it calls `clearTrail()`. The wear fades back over about 400 ms, and the text briefly becomes *swept* for 2 s.
- No confirmation dialog: it's undoable in the sense that nothing of value is lost.
- Show the line only when the trail is non-empty.

**[ASK GABRIEL]** Final wording. Candidates: "sweep your path", "clear my trail", "rake the garden".

---

## 4. 必看 on the home page

### Promotion weights
Add an optional `weight?: 0 | 1 | 2 | 3` to card data. The default is 0, which means never promoted. Starting suggestion (**[ASK GABRIEL]** to confirm):

- Vowel Lab: 3
- My Inventory / Kitchen Map: 3
- MoBHit: 2
- Gabbsite (blog): 2
- Everything else: 0

The home page can also promote non-card things, like `page:/myInv/kitchen` or a specific essay. Keep one list in `src/lib/promoted.ts`:

```ts
type Promoted = { id: string; title: string; blurb: string; href: string; weight: 1|2|3 };
```

Make the card data the source where possible, and add extra entries for pages or posts.

### Choosing the item
```
candidates = promoted where visitCount(id) == 0
pick = highest weight; tie → stable daily rotation (hash(date + id))
if none left → show nothing (the visitor has seen it all; don't nag)
```
That's the entire "algorithm." No other scoring.

### Presentation
- One card, under the home intro, labeled **必看** in small type with `title="bìkàn — must see"` and `lang="zh"`.
- It must not look like an ad: same card style as the rest of the site, slightly more tint (see §6).
- **Server render:** render nothing (or a skeleton of zero height), then fade in on mount, so there's no flash of the wrong item.
- Once clicked, it's visited, so on the next load it moves on to the next item.

**[ASK GABRIEL]** Label: 必看 (must see) or 参观 (cānguān, "go take a look / visit"). One could also be the label and the other the hover text.

---

## 5. Farmer's Corner (home page, bottom)

A small, warm block just above the footer on the home page only:

- Heading: *Farmer's Corner*
- First line: a link to the **Farmer's Almanac**. **[ASK GABRIEL]** What and where is it? It isn't in this repo or visible on gab-site's home page. Get the URL and a one-line blurb from him.
- Then 3 recent posts from the blog at `gab-site.vercel.app/posts/...`, each showing title and date, opening in a new tab.
- Then 1–2 recent recipes from the local `src/app/blog/recipes`, reusing `getPosts("recipes")`.
- Every link gets trail wear like everything else.

**Data source for gab-site posts:** gab-site has no RSS or JSON feed today.
- **v1:** a hand-maintained list in `src/lib/farmersCorner.ts` (title, date, href). That's about 30 seconds to update.
- **v2, optional:** add a `/posts.json` route to gab-site and fetch it here with `revalidate: 86400`. If the fetch fails, fall back to the static list. Don't scrape HTML.

Visual: slightly deeper sepia than the page (about 3% darker), a hand-drawn feel is welcome, and no images are needed.

---

## 6. Color: sepia and gray, plus a purple aura

### Keep
- Light mode stays sepia, `--background: 30 45% 94%`.
- Dark mode stays warm-gray, `--background: 0 0% 18%`.
- These are the identity. Every change below is a nudge on top of them.

### Perceptual tricks to use (and why)
1. **Simultaneous contrast.** A near-neutral or very slightly cool element on a warm sepia ground *looks* lavender, even when it's barely purple at all. So button and card fills should sit a few hue degrees toward violet at very low chroma, and the sepia around them does the rest. This is the main trick.
2. **Assimilation (the Bezold effect).** Thin lines take over the color of what they surround. A 1 px border in a faint violet makes the whole card read purpler than its fill. That makes borders a cheap way to add aura.
3. **Chromatic adaptation.** The eye "discounts" a uniform page-wide tint within seconds, so a flat purple background just disappears. Make the aura **uneven** instead: a very soft radial or vertical gradient (for example, violet-tinted at the top edge, fading out by 40% of the viewport). Uneven tints resist adaptation and keep reading as an aura.
4. **Equal lightness, different hue** ("they look the same but aren't"). Define tints in `oklch()` with fixed L and C, varying only H by ±6–12°. Side by side they read as one color with a slight shimmer. Only one tint per element, static. A very slow drift (≥ 60 s, ±3°) is allowed at most, off under `prefers-reduced-motion`.
5. **Helmholtz–Kohlrausch.** More saturated colors look brighter at the same lightness. Keep chroma tiny (≤ 0.02 in OKLCH) so tinted buttons don't look lit up.

### Tokens to add (in `globals.css`)
```css
:root {
  --aura-hue: 300;          /* violet; page-overridable */
  --aura-strength: 0.012;   /* OKLCH chroma; ≤ 0.02 */
  --warm-under: 25;         /* orange-red undertone hue */
  --patina: oklch(0.80 0.03 60);  /* used by wear */
}
body {
  background:
    radial-gradient(120% 60% at 50% 0%,
      oklch(0.95 var(--aura-strength) var(--aura-hue) / 0.6), transparent 70%),
    hsl(var(--background));
}
.tinted { /* buttons, cards, 必看 */
  background: oklch(0.94 0.01 calc(var(--aura-hue) + var(--tint-offset, 0)));
  border-color: oklch(0.80 0.03 var(--aura-hue));
}
```

In **dark mode**, the aura is gray with a whisper of violet. In **light mode**, sepia gets a faint orange-red undertone (`--warm-under`) mixed into the base, plus the violet gradient at the top.

The numbers above are starting points. Implement them, take screenshots in light and dark mode at 2x, and show Gabriel before tuning.

### Per-page tints — **[ASK GABRIEL]**
Pages that get their own `--aura-hue` (set via a class on `TextPage` or a `data-page` on `<main>`):

| page | route | proposed hue | Gabriel's pick |
|---|---|---|---|
| Home | `/` | 300 (violet) | ? |
| Projects | `/projects` | 285 (blue-violet) | ? |
| Blog & Recipes | `/blog` | 330 (rose-violet) | ? |
| About | `/about` | 300 | ? |
| Contact | `/contact` | 300 | ? |
| myInv / Kitchen | `/myInv/*` | 40 (stay warm; it's a kitchen) | ? |

Per-card `--tint-offset` on Projects: cycle −8°, 0°, +8° across the grid so neighbors differ slightly.

**If any color clearly changes from what's there today** (not just a tint), stop and ask Gabriel first.

---

## 7. Out of scope
- Tutorials, walkthroughs, tooltips that pop up uninvited
- Any server-side tracking or a database
- Merging the blog into this site (it stays at gab-site; this site only links to it)
- Redesigning Home or About copy (a separate task, but worth doing)

## 8. Acceptance checklist
- [ ] Fresh visitor (empty storage): no wear anywhere, 必看 shows the weight-3 item, no hydration warnings
- [ ] Visit Projects and click Vowel Lab: on returning, the Vowel Lab card shows wear 1 and 必看 moves on to the next item
- [ ] Reload the same page 5×: the count doesn't climb
- [ ] "sweep your path" clears all wear and resets 必看
- [ ] With storage blocked (Safari private mode): the site works, nothing is worn, and there are no console errors
- [ ] `prefers-reduced-motion`: no animations
- [ ] Text contrast still passes AA in light and dark mode
- [ ] Bundle: trail plus hooks add < 2 KB gzipped (check with `npm run analyze`)
- [ ] Screenshots of Home, Projects and Kitchen in light and dark mode sent to Gabriel for tint review

## 9. Open questions for Gabriel (collect before or during build)
1. What is the Farmer's Almanac, and what's its URL?
2. Should the label be 必看 or 参观?
3. Wording for the clear-trail line
4. Confirm the promotion weights in §4
5. Per-page tint hues in §6
