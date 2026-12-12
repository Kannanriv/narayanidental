# Premium "Dental Guide" Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the home page (`/`) as a premium, interactive, education-led "Dental Guide" that pulls researching patients to book a consultation.

**Architecture:**
- `src/app/(public)/page.tsx` stays a server component (`revalidate = 300`) that loads data exactly as today and composes sections.
- New sections live in `src/components/site/home/`. Interactive ones are small `"use client"` islands that receive **mapped, price-free props**.
- All new medical copy sits in one content module.
- Pure helpers (accent parsing, service mapping, concern resolution, content shape) are unit-tested.
- Visual work is verified with headless screenshots.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4 (`@theme` tokens in `src/app/globals.css`), `next/font/google`, lucide-react, Vitest (node env), playwright-core in the scratchpad for screenshots (not a project dependency).

**Spec:** `docs/superpowers/specs/2026-12-12-premium-landing-design.md`

## Global Constraints

- No new runtime dependencies in `package.json`. Motion is CSS + IntersectionObserver + `position: sticky` + scroll-snap + `<details>`. Animate only `transform` and `opacity`.
- No prices on the public site: no "₹", "Free", "EMI", offers, countdowns, pop-ups. The cost line is "a written estimate before any treatment".
- No new statistics or medical claims beyond what the clinic's data already says. New copy is conservative ("usually", "with good care") and never promises outcomes.
- All visible text of the symptom guide, tooth explorer and comparisons lives in `src/components/site/home/guide-content.ts`. Components hold no copy of their own. The content ships live; the clinic edits only that file later.
- Colours come only from tokens: `ink`, `ink-soft`, `muted`, `peacock` (navy, primary), `lagoon` (slate), `marigold` (copper, CTAs and stars only), `enamel`, `mist`, `mist-2`, `line`. Keep the arch motif (`.arch`, `ArchImage`, `ArchLines`).
- `prefers-reduced-motion: reduce` disables reveals, counters animate straight to their final value, and transitions are removed.
- Content must be fully visible with JavaScript disabled: reveal hiding is applied only by client code after mount.
- WCAG AA: every control has keyboard access and a visible focus ring. Tabs use `role="tablist"`/`tab`/`tabpanel` with arrow-key navigation. The tooth has an accessible list alternative.
- No CMS fields or migrations. Don't touch the booking flow, portal, admin (except the hero-title hint in Task 2), or other public pages. The only shared-component change is the header scroll shadow.
- No new floating book button. The footer's existing mobile bar (Call, WhatsApp, Book a visit) stays the always-in-reach CTA.
- Commands run from `N:`-free path `D:\Kannan Projects\Dental Clinic`. Don't run `next build` while the dev server on port 3400 is running (they share `.next/`). The Task 9 steps handle this.
- Each task ends in a commit that stages only that task's files. Use `git -c safe.directory='*'` if git reports dubious ownership.

## Review Focus

1. **Prices leaking through client props.** `WebsiteService` rows include `price` and `priceFrom`. Passing them into a client island puts prices in the page source. Owned by Task 1 (`toGuideService` test) and Task 9 (price scan).
2. **The clinic hides or renames a service a concern points to.** The guide must still render with a working "Talk to a specialist" → `/book`, and options list only the services that exist. Owned by Task 1 (`resolveConcern` test).
3. **Odd hero titles typed in admin:** no asterisks, unbalanced `*`, several accent words, or `*` at the edges. The headline must render all text, never show stray `*` for a balanced pair, and never crash. Owned by Task 1 (`splitAccent` tests).
4. **Thin data:**
   - no doctors, or a doctor without a photo or registration number
   - zero reviews
   - no stats
   - no gallery pair or videos

   Each section must omit the missing piece or hide itself, never show "undefined" or an empty box. Owned by Task 3 (`proofItems` test) and checked in Task 9 screenshots.
5. **JavaScript disabled or reduced motion.** All sections visible and readable; tabs show the first panel; counters show final values. Owned by Task 2 (reveal visibility test) and Task 9 (no-JS and reduced-motion screenshots).

---

### Task 1: Guide content and pure helpers

**Files:**
- Create: `src/components/site/home/guide-content.ts`
- Create: `src/components/site/home/guide.ts`
- Modify: `src/server/site/queries.ts:140` (make `pickService` generic: `export function pickService<T extends { slug: string; name: string }>(services: T[], hints: string[]): T | null`; same body, so existing callers are unchanged)
- Test: `tests/components/site/home-guide.test.ts`

**Interfaces:**
- Produces, in `guide-content.ts` (data + types only, no React):
  ```ts
  export type Concern = { id: "pain" | "missing" | "crooked" | "checkup"; label: string; say: string; happening: string; sittings: string; hurts: string; hints: string[][]; fallback: string; icon: "Zap" | "Sparkles" | "Smile" | "Stethoscope" };
  export const CONCERNS: Concern[];          // 4 items, order: pain, missing, crooked, checkup
  export type ToothLayer = { id: "enamel" | "dentine" | "pulp" | "canals" | "gum" | "bone"; name: string; text: string; link?: { label: string; hints: string[] } };
  export const TOOTH_LAYERS: ToothLayer[];   // 6 items in that order
  export type ImplantPart = { id: "crown" | "abutment" | "post"; name: string; text: string };
  export const IMPLANT_PARTS: ImplantPart[]; // 3 items
  export type Comparison = { id: "missing" | "infected"; tab: string; title: string; options: { name: string; hints: string[] }[]; rows: { label: string; values: string[] }[] };
  export const COMPARISONS: Comparison[];    // "missing": Implant / Bridge / Removable denture; "infected": Save it (root canal + crown) / Remove it
  export const VISIT_STEPS: { title: string; text: string }[]; // 5: Book a time / Examination and X-ray / A written plan and estimate / Treatment / Follow-up and reminders
  export const GUIDE_CTA = "Talk to a specialist";
  ```
  `Concern.hints` is a list of hint groups, one per option chip (e.g. pain → `[["root-canal","rct","root canal"],["crown"],["extraction"]]`). The first group is the primary booking target. Comparison rows: "How long it lasts", "Effect on neighbouring teeth", "Sittings", "How it feels", "Care". Every row has exactly one value per option. Reuse today's `CONCERNS` and `VISIT_STEPS` text from `page.tsx` as the starting copy.
- Produces, in `guide.ts`:
  ```ts
  export type GuideService = { id: string; name: string; slug: string; durationMins: number };
  export function toGuideService(s: { id: string; name: string; slug: string; durationMins: number }): GuideService; // copies exactly these 4 keys
  export type ResolvedConcern = Concern & { options: GuideService[]; primary: GuideService | null; bookHref: string };
  export function resolveConcern(c: Concern, services: GuideService[], pick: (s: GuideService[], hints: string[]) => GuideService | null): ResolvedConcern;
  export type AccentPart = { text: string; accent: boolean };
  export function splitAccent(title: string): AccentPart[];
  ```
  `resolveConcern` picks one service per hint group with `pick`, drops nulls and duplicates (by id), and sets `primary` = the first group's match. `bookHref` = `/book?service=<primary.id>`, or `/book` when there is no primary. `pick` is passed in so the test doesn't import the server module. The page passes the now-generic `pickService` from `@/server/site/queries`.
  `splitAccent` turns each balanced `*word(s)*` pair into an `accent: true` part. An unbalanced trailing `*` is kept as literal text. Empty parts are dropped.

- [ ] **Step 1: Write the failing tests** in `tests/components/site/home-guide.test.ts`:
  - `toGuideService` on an object that also has `price: 4500, priceFrom: 4500, gstPercent: 18` → `Object.keys(result).sort()` equals `["durationMins","id","name","slug"]`.
  - `resolveConcern(CONCERNS[0], services, pickStub)` with services `rct`(slug `root-canal-treatment`), `crown` (slug `crowns-bridges`) → `primary.id === "rct"`, `bookHref === "/book?service=rct"`, `options.map(o=>o.id)` equals `["rct","crown"]` (the extraction group finds nothing and is dropped).
  - `resolveConcern(CONCERNS[1], [], pickStub)` → `primary === null`, `options` equals `[]`, `bookHref === "/book"`.
  - Duplicate guard: two hint groups that both match `rct` → `options` has `rct` once.
  - `splitAccent("Save the tooth if we *can*.")` → `[{text:"Save the tooth if we ",accent:false},{text:"can",accent:true},{text:".",accent:false}]`.
  - `splitAccent("Plain title")` → `[{text:"Plain title",accent:false}]`.
  - `splitAccent("*Gentle* care, *lasting* smiles")` → 4 parts, with accents `"Gentle"` and `"lasting"`.
  - `splitAccent("Half *open")` → `[{text:"Half *open",accent:false}]`.
  - Content shape: `CONCERNS.length === 4` and each has non-empty `happening`, `sittings`, `hurts` and at least one hint group. `TOOTH_LAYERS.map(l=>l.id)` equals the 6 ids in order. `IMPLANT_PARTS.length === 3`. For every comparison and every row, `row.values.length === comparison.options.length`. `VISIT_STEPS.length === 5`.
  - No money in copy: `JSON.stringify({CONCERNS,TOOTH_LAYERS,IMPLANT_PARTS,COMPARISONS,VISIT_STEPS})` does not match `/₹|rs\.?\s?\d|rupee|free|emi|discount|offer/i`.

  `pickStub` is a local copy of `pickService`'s matching rule (slug includes, then name includes).
- [ ] **Step 2: Run** `npx vitest run tests/components/site/home-guide.test.ts`. Expected: FAIL (modules not found).
- [ ] **Step 3: Write `guide-content.ts`** with the copy, conservative and plain. For example, for "How long it lasts" on an implant: "Many years, often decades, with good care". Write `guide.ts` with the four functions above.
- [ ] **Step 4: Run** the same command. Expected: all PASS.
- [ ] **Step 5: Commit**: `git add src/components/site/home/guide-content.ts src/components/site/home/guide.ts src/server/site/queries.ts tests/components/site/home-guide.test.ts && git commit -m "Add Dental Guide content and helpers"`

### Task 2: Foundations: accent font, Accent, Reveal, header shadow

**Files:**
- Modify: `src/app/layout.tsx` (add `Instrument_Serif` from `next/font/google`: `weight: "400"`, `style: ["italic"]`, `subsets: ["latin"]`, `variable: "--font-accent"`, `display: "swap"`; add its `.variable` to `<html className>`)
- Modify: `src/app/globals.css` (add `--font-accent: var(--font-accent), ui-serif, Georgia, serif;` to `@theme`; add the reveal rules below)
- Create: `src/components/site/home/accent.tsx` (server-safe)
- Create: `src/components/site/home/reveal.tsx` (`"use client"`)
- Create: `src/components/site/header-scroll.tsx` (`"use client"`)
- Modify: `src/components/site/site-header.tsx:52` (wrap the sticky `<header>` with `HeaderScroll`)
- Modify: `src/app/(dashboard)/admin/settings/page.tsx:159` (add `hint="Wrap one word in *asterisks* to show it in the italic accent."` to the heroTitle `FormField`)
- Test: `tests/components/site/home-guide.test.ts` (extend)

**Interfaces:**
- Consumes: `splitAccent`, `AccentPart` from Task 1.
- Produces:
  - `export function AccentText({ text }: { text: string }): JSX.Element`: renders `splitAccent(text)`, with accent parts in `<em className="font-accent font-normal italic tracking-normal text-peacock">`.
  - `export function Reveal({ children, delay = 0, className, as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "section" | "li" }): JSX.Element`. Server render outputs `data-reveal="shown"`. After mount, if IntersectionObserver exists, motion isn't reduced and the element is below the fold, it sets `data-reveal="pending"`, then flips to `"shown"` on first intersection (threshold 0.15, once). `delay` becomes the `--reveal-delay` CSS variable, in ms.
  - `export function revealInitialState(opts: { hasObserver: boolean; reducedMotion: boolean; inViewport: boolean }): "pending" | "shown"`: the pure decision `Reveal` uses.
  - `export function HeaderScroll({ children }: { children: ReactNode })`: toggles `data-scrolled="true"` on a wrapper once `scrollY > 8`. CSS gives `[data-scrolled=true] > header` a `shadow-soft`.
- CSS (globals.css): `[data-reveal="pending"]{opacity:0;transform:translateY(12px)}` and `[data-reveal]{transition:opacity .8s cubic-bezier(.2,.7,.1,1) var(--reveal-delay,0ms),transform .8s cubic-bezier(.2,.7,.1,1) var(--reveal-delay,0ms)}`, inside `@media (prefers-reduced-motion: no-preference)` only.

- [ ] **Step 1: Write the failing test**:
  - `revealInitialState({hasObserver:false,reducedMotion:false,inViewport:false})` → `"shown"`
  - `({true,true,false})` → `"shown"`
  - `({true,false,true})` → `"shown"`
  - `({true,false,false})` → `"pending"`

  Export it from `reveal.tsx`. The test file needs `vi.mock` only if it imports React DOM, which it doesn't.
- [ ] **Step 2: Run** `npx vitest run tests/components/site/home-guide.test.ts`. Expected: the new test FAILs.
- [ ] **Step 3: Implement** the files above.
- [ ] **Step 4: Run** the tests (PASS), then `npm run typecheck` (no errors) and `npx eslint src/components/site src/app/layout.tsx "src/app/(dashboard)/admin/settings/page.tsx"` (no errors).
- [ ] **Step 5: Commit** the listed files with message "Add accent font, reveal-on-scroll and header scroll shadow".

### Task 3: Hero and specialist proof strip

**Files:**
- Create: `src/components/site/home/proof-strip.tsx`
- Create: `src/components/site/home/hero.tsx`
- Test: `tests/components/site/home-guide.test.ts` (extend)

**Interfaces:**
- Consumes: `AccentText` (Task 2), `Stars`, `ArchImage`, `ArchLines`, `buttonClass`, `PHOTO`/`unsplash`, `SOURCE_LABEL`, and the types `SiteSettings`, `WebsiteDoctor`, `WebsiteReview`.
- Produces:
  - `export type ProofItem = { kind: "doctor"; name: string; qualification: string; registrationNo: string | null; photoUrl: string | null } | { kind: "rating"; average: number; count: number } | { kind: "years"; value: string; label: string } | { kind: "tech"; text: string }`
  - `export function proofItems(input: { doctor: { name: string; qualifications: string; registrationNo: string | null; photoUrl: string | null } | null; average: number; count: number; years: { value: string; label: string } | null; techPoint: string | null }): ProofItem[]`. Order: doctor, rating, years, tech. It omits the doctor if null, the rating if `count === 0`, years if null, and tech if null or blank.
  - `export function ProofStrip({ items }: { items: ProofItem[] })`: one thin row (wraps on phones), the doctor item with a small round photo (or initials), and "Reg. no." shown only when present.
  - `export function Hero({ settings, links, proof, heroReview }: { settings: SiteSettings; links: ReturnType<typeof contactLinks>; proof: ProofItem[]; heroReview: WebsiteReview | undefined })`
    - `h1#hero-heading` renders `<AccentText text={settings.heroTitle} />` with a larger, tighter display scale than today.
    - Primary CTA: "Book a consultation" (`accent`, `/book`). Secondary: "Explore treatments" (`secondary`, `href="#guide"`). Then a text call link.
    - Keeps today's arch image composition and the floating review card. The main image gets a slow scale-in (`motion-safe:animate-[heroZoom_1.6s_ease-out_both]`, keyframe from `scale(1.06)` to `scale(1)` added in globals.css).
- In `page.tsx` (Task 8 wires it up), `techPoint` = the first why-us point title matching `/CBCT|microscope|3D|apex|rotary|autoclave/i`. The lead doctor = the first doctor by `order`.

- [ ] **Step 1: Write the failing tests** for `proofItems`:
  - full input → kinds `["doctor","rating","years","tech"]`
  - `{doctor:null,count:0,years:null,techPoint:"  "}` → `[]`
  - doctor with `registrationNo: null` → the item keeps `registrationNo: null`
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** `proof-strip.tsx` and `hero.tsx`.
- [ ] **Step 4: Run** the tests (PASS) and `npm run typecheck`.
- [ ] **Step 5: Commit**: "Add premium hero with specialist proof strip".

### Task 4: Symptom guide island

**Files:**
- Create: `src/components/site/home/symptom-guide.tsx` (`"use client"`)

**Interfaces:**
- Consumes: `ResolvedConcern`, `GuideService`, `GUIDE_CTA` (Task 1), `Icon`, `buttonClass`, `durationLabel`.
- Produces: `export function SymptomGuide({ concerns }: { concerns: ResolvedConcern[] })`. The page builds `concerns` server-side with `resolveConcern(c, services.map(toGuideService), pickService)`, so no price ever reaches the client.
  - `section#guide`, heading "What brings you in?" with an accent word.
  - A tablist of 4 tabs: pill buttons that scroll horizontally on phones and form a row on desktop. ArrowLeft/ArrowRight/Home/End move focus and selection, using roving `tabIndex`. The panel has `role="tabpanel"` and `aria-labelledby`.
  - Panel content:
    - `happening`
    - a "Your options" chip list linking to `/services/{slug}`, each chip showing `durationLabel(durationMins)` "per sitting"
    - `sittings`
    - "Does it hurt?" + `hurts`
    - CTA `GUIDE_CTA` → `bookHref` (accent button)
    - "Every plan comes with a written estimate before treatment."
  - Panel swap: a 200 ms opacity/translate transition keyed on the selected id (motion-safe only).
  - The first concern is selected on the server render, so it works without JS.

- [ ] **Step 1: Implement** the component.
- [ ] **Step 2: Verify**: `npm run typecheck` and `npx eslint src/components/site/home` show no errors.
- [ ] **Step 3: Commit**: "Add interactive symptom guide".

### Task 5: Tooth explorer island

**Files:**
- Create: `src/components/site/home/tooth-explorer.tsx` (`"use client"`)

**Interfaces:**
- Consumes: `TOOTH_LAYERS`, `IMPLANT_PARTS`, `ToothLayer` (Task 1). `layerLinks: Partial<Record<ToothLayer["id"], string>>` is pre-resolved on the server (layer `link.hints` → `/services/{slug}` via `pickService`).
- Produces: `export function ToothExplorer({ layerLinks }: { layerLinks: Partial<Record<ToothLayer["id"], string>> })`
  - A segmented toggle: "Natural tooth" / "Implant" (`role="radiogroup"`, keyboard operable).
  - An inline SVG (viewBox about 0 0 320 420) drawn with token colours.
    - **Natural:** crown enamel, dentine, pulp chamber, two root canals, gum line, bone.
    - **Implant:** crown, abutment, threaded post in bone.
    - Each region is a `<g role="button" tabIndex={0} aria-label=…>` that selects it on click, Enter or Space. The selected region gets a copper outline and the others dim to 45% opacity (motion-safe transition).
  - A side panel shows the selected part's `name` + `text`, plus a link when `layerLinks[id]` exists.
  - An always-present list (`<ul>` of buttons) of the same parts, used on phones beside the SVG and serving as the accessible alternative.
  - Default selection: `pulp` (natural) or `post` (implant).

- [ ] **Step 1: Implement** the component.
- [ ] **Step 2: Verify**: typecheck and eslint clean.
- [ ] **Step 3: Commit**: "Add interactive tooth explorer".

### Task 6: Compare-your-options island

**Files:**
- Create: `src/components/site/home/compare-options.tsx` (`"use client"`)

**Interfaces:**
- Consumes: `COMPARISONS`, `Comparison`, `GUIDE_CTA` (Task 1). `optionLinks: Record<string, string>` is pre-resolved on the server, keyed `"<comparisonId>:<optionIndex>"` → `/services/{slug}`.
- Produces: `export function CompareOptions({ optionLinks }: { optionLinks: Record<string, string> })`
  - A segmented control with the 2 comparisons (tablist semantics as in Task 4).
  - **Desktop (≥ md):** a real `<table>` with `<caption>`, a `scope="col"` header per option (name linked when a link exists) and `scope="row"` row labels. Zebra rows use `mist-2`.
  - **Phones:** one card per option in a horizontal scroll-snap row (`snap-x snap-mandatory`, cards about 85vw). Each card lists the rows as label → value, with dot indicators showing the current card (IntersectionObserver).
  - Footer line: "No two mouths are the same. Your specialist recommends what suits you, with a written estimate." + `GUIDE_CTA` → `/book`.

- [ ] **Step 1: Implement** the component.
- [ ] **Step 2: Verify**: typecheck and eslint clean.
- [ ] **Step 3: Commit**: "Add treatment comparison section".

### Task 7: Visit timeline and root canal sticky story

**Files:**
- Create: `src/components/site/home/visit-timeline.tsx` (`"use client"`)
- Create: `src/components/site/home/spotlights.tsx` (server). Move `RctSpotlight` and `ImplantSpotlight` here from `page.tsx`.

**Interfaces:**
- Consumes: `VISIT_STEPS` (Task 1), `Reveal`, `AccentText` (Task 2), `WebsiteService`, `WebsiteVideo`, `ArchImage`, `ArchLines`, `VideoPlayer`, `durationLabel`, `buttonClass`.
- Produces:
  - `export function VisitTimeline()`: an `<ol>` vertical timeline. A line runs behind the step markers, and its fill (`scaleY` from 0 to 1, origin top) follows how many steps have entered view (IntersectionObserver per step, rootMargin `0px 0px -40% 0px`). A reached step's marker turns `peacock` with white text. With reduced motion or no JS, the line is fully filled.
  - `export function RctSpotlight({ service }: { service: WebsiteService })`:
    - Desktop: two columns. The image column is `lg:sticky lg:top-28 lg:self-start`, and the steps column lists up to 6 `procedureSteps`, each wrapped in `Reveal` with a staggered delay (80 ms × i).
    - Keeps the "In writing / cost agreed before we start" and sitting-time stats, and the two CTAs ("Book a root canal consult", "How it works").
  - `export function ImplantSpotlight({ service, video }: { service: WebsiteService; video: WebsiteVideo | null })`: today's content, restyled (larger heading with an accent word, benefits as a 2-column check list), keeping "Your plan and estimate in writing before you decide".
  - Both spotlights render only plain fields. No `price`/`priceFrom` is referenced.

- [ ] **Step 1: Implement** both files.
- [ ] **Step 2: Verify**: typecheck and eslint clean.
- [ ] **Step 3: Commit**: "Add visit timeline and sticky root canal story".

### Task 8: Remaining sections and page recomposition

**Files:**
- Create: `src/components/site/home/why-band.tsx` (server; renders `CountUp`)
- Create: `src/components/site/home/count-up.tsx` (`"use client"`)
- Create: `src/components/site/home/treatment-rail.tsx` (server)
- Modify: `src/app/(public)/page.tsx` (full recomposition; keep the data loading block, the `JsonLd` and `revalidate = 300`)
- Modify: `src/components/site/blocks.tsx` only if `FaqList` isn't already `<details>`-based. If so, convert it to `<details>`/`<summary>` with a CSS `grid-template-rows: 0fr → 1fr` height transition (motion-safe), keeping its props.
- Test: `tests/components/site/home-guide.test.ts` (extend)

**Interfaces:**
- Consumes: everything above, plus the existing `DoctorProfile`, `FaqList`, `BeforeAfter`, `RatingBreakdown`, `ReviewScroller`, `VideoCard`, `VideoPlayer`, `LocationBlock`, `CtaBand`, `SectionHeading`.
- Produces:
  - `export function parseCount(value: string): { prefix: string; number: number; suffix: string } | null`, e.g. `"12,000+"` → `{prefix:"",number:12000,suffix:"+"}`. Returns `null` when there are no digits (shown as plain text).
  - `export function CountUp({ value }: { value: string })`: counts from 0 to `number` over 1200 ms (ease-out) on first view and formats with `toLocaleString("en-IN")`. The SSR output and reduced-motion/no-JS output is the final `value` string.
  - `export function WhyBand({ points, stats }: { points: Awaited<ReturnType<typeof getWhyUsPoints>>; stats: Awaited<ReturnType<typeof getStats>> })`: stats via `CountUp`, up to 6 points with icons, link "Why Narayani" → `/why-narayani`.
  - `export function TreatmentRail({ services }: { services: Pick<WebsiteService, "id" | "name" | "slug" | "tagline" | "imageUrl" | "icon" | "durationMins" | "categoryId">[] })`: a scroll-snap row of image cards (arch top), name, tagline, "{duration} per sitting", each linking to `/services/{slug}`. Prev/next buttons appear from `md` up and scroll by one card width (a tiny client child, or plain anchors to card ids; builder's choice).
  - `page.tsx` section order:
    1. Hero
    2. SymptomGuide
    3. ToothExplorer
    4. RctSpotlight
    5. CompareOptions
    6. ImplantSpotlight
    7. VisitTimeline
    8. Specialists (`DoctorProfile`)
    9. WhyBand
    10. Results (BeforeAfter) + Reviews (dark band)
    11. TreatmentRail
    12. Videos
    13. FAQ
    14. LocationBlock
    15. CtaBand

    Every section is wrapped in `Reveal` except the hero, and each optional section hides when its data is empty (as today). Server-side mapping builds `concerns`, `layerLinks` and `optionLinks` from `services.map(toGuideService)` and `pickService`.

- [ ] **Step 1: Write the failing tests** for `parseCount`:
  - `"15+"` → `{prefix:"",number:15,suffix:"+"}`
  - `"12,000+"` → `{prefix:"",number:12000,suffix:"+"}`
  - `"4.8"` → `null`, because decimals aren't counted and render as text
  - `"Since 2011"` → `{prefix:"Since ",number:2011,suffix:""}`
  - `"Hosur"` → `null`
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** the files and recompose `page.tsx`. Delete code in `page.tsx` that's now unused (the old `CONCERNS`, `VISIT_STEPS`, the inline sections and the moved spotlights).
- [ ] **Step 4: Run** `npx vitest run tests/components/site/home-guide.test.ts` (PASS), `npm run typecheck` (0 errors) and `npx eslint src` (0 errors, 0 new warnings).
- [ ] **Step 5: Commit**: "Recompose home page as the Dental Guide".

### Task 9: Verification, polish and release

**Files:**
- Scratchpad scripts only (not committed): extend `C:\Users\kanna\AppData\Local\Temp\claude\s\855132773784\scratchpad\pw\theme-shots.mjs` into `home-shots.mjs`.
- Modify: any component from Tasks 2–8 for polish fixes found here.

- [ ] **Step 1: Full checks.** Run `npx prisma validate`, `npm run typecheck`, `npm run lint`, and `npx vitest run tests/components tests/server tests/dashboard tests/api`. All pass. (The DB test folders `tests/db` and `tests/payments` need the Docker DB and are run too if it's up.)
- [ ] **Step 2: Production build.** Stop the dev server on 3400 (the background task that started it), run `npm run build`, and expect success. In the route table, `/` "First Load JS" must not grow by more than 30 KB versus the `main` build before this work. Record both numbers. Restart `npx next dev -p 3400`.
- [ ] **Step 3: Screenshots** with headless Chromium (`chrome-headless-shell-1254`) at 1280×800 and 390×844: full-page `/`, plus each section, plus interaction states (guide tab 2 selected, tooth "Implant" + "post", comparison tab "infected", phone compare card swiped). Review every image. Fix overflow, cramped spacing, contrast, misalignment, and empty boxes for missing data.
- [ ] **Step 4: Reduced motion and no-JS.** Screenshots with `reducedMotion: "reduce"` and with `javaScriptEnabled: false`. Every section's content is visible, counters show their final values, and the guide shows the first panel.
- [ ] **Step 5: Keyboard pass** (headless). Tab from the top: focus is visible on every control, and the arrow keys switch guide and comparison tabs. Enter on a tooth region updates the panel. Assert with `page.keyboard` plus `document.activeElement` checks in the script.
- [ ] **Step 6: Price scan.** Rerun the 24-page scan from v1.3 (`₹|&#x20B9;|Rs ?\d|"price(From)?":\d|priceFrom`) over `/` and all public pages. Expected: 0 pages with prices.
- [ ] **Step 7: Commit and tag.** Stage only the files changed in this task. `git commit -m "Polish Dental Guide home page after visual review"` (skip if nothing changed), then `git tag -a v1.5 -m "v1.5: premium Dental Guide home page"`.
