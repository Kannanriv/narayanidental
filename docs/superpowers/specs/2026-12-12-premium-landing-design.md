# Premium landing page: "The Dental Guide"

Date: 2026-12-12 · Page: `src/app/(public)/page.tsx` (home) · Status: ready for approval (builder check done)

## Intent

Turn the home page into a modern, interactive, premium experience that **pulls patients to book a consultation**.

The visitor we design for is **someone researching dental treatment**. They were told they need a root canal, they have a gap, their child needs braces, or they're simply anxious. They come to learn and to feel sure before committing. So the premium experience *is* the learning. Calm, high-quality presentation earns trust; clear, honest explanations earn the booking. Every explainer ends in "Talk to the specialist".

## Goals

- First five seconds: feel clearly premium and trustworthy (calm, confident, specialist), not a template or a chain.
- Teach the main treatments interactively: what's happening, the options, sittings, and whether it hurts.
- Keep "Book a consultation" always within reach, without pushing.
- Stay fast on a mid-range Android phone. Most visitors are on phones.

## Non-goals

- No changes to the booking flow, portal, admin, or other public pages. The shared header gets only a small scroll refinement.
- No new CMS fields or migrations. Existing data (services, doctors, reviews, videos, gallery, FAQs, stats, why-us points) is reused as is.
- No real clinic photography shoot. Existing images and stock stay until the clinic supplies its own.

## Anti-goals (a failure even if it "works")

- Feeling so exclusive that an ordinary Hosur family thinks "this isn't for us". Use warm, plain language throughout.
- Any price, "₹", "Free", "EMI", offer carousel, spin-wheel, countdown, or callback pop-up (research: Clove and Sabka Dentist read as cheap and pushy).
- Inflated or new statistics, or medical claims the clinic hasn't made. Explainer content must be conservative and clinically accurate.
- Heavy motion: scroll-jacking, autoplay video with sound, or layout shift. Nothing that breaks with `prefers-reduced-motion`.

## Constraints

- Next.js 16 App Router, React 19, Tailwind 4 tokens in `globals.css` (logo palette: navy `peacock`, deep navy `ink`, slate `lagoon`, copper `marigold` for CTAs and stars only). The primitives in `src/components/ui/` are the only component library.
- **No new runtime dependencies.** Motion is CSS plus small client components (IntersectionObserver, `position: sticky`, scroll-snap, `<details>`). Animate only `transform` and `opacity`.
- Accessibility: WCAG AA contrast (already checked for the palette), keyboard-operable interactions, visible focus, labelled controls, `prefers-reduced-motion` respected (reveals and transitions disabled).
- No public prices (v1.3 rule). The cost message is "a written estimate before any treatment".
- The page stays a server component with `revalidate = 300`. Only the interactive islands are `"use client"`. Data the client receives must not include prices.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | **Quiet Clinic**: restrained luxury, big type, numbered sections (ref: studiobrusco.com, apaaesthetic.com) | Most elegant, but teaches little. Suits decided patients, not researchers. |
| **B** | **The Dental Guide**: the home page as an interactive guide (ref: functionhealth.com, parsleyhealth.com) | Fits the researching visitor exactly. Most build work. |
| C | **Specialist-Led**: the doctor as the brand (ref: marylebonesmileclinic.co.uk) | Most luxurious, but depends on professional doctor and clinic photos we don't have. |

**Picked: B, plus C's specialist proof strip in the hero** (user's choice, 2026-12-12).

## The page, top to bottom

1. **Hero.** A calm, large headline in the clinic's voice, a one-line subhead, primary CTA "Book a consultation" (copper), secondary "Explore treatments" (scrolls to the guide), and a quiet call link. The arch-masked clinic image gets a slow, subtle scale-in.
   **Specialist proof strip** directly under it, in one thin row:
   - the lead specialist's photo, name, qualification and registration number (from `Doctor`; skipped if absent)
   - the Google rating and count (`getReviewSummary`)
   - years caring for Hosur (`getStats`)
   - one technology line taken from the why-us points (e.g. CBCT / apex locator). Not invented.
2. **"What brings you in?" symptom guide** (interactive). Four concerns as tabs (pills on phones):
   - tooth pain
   - lost tooth
   - crooked teeth
   - check-up

   The selected tab shows a panel with: *what's likely happening* (plain language), *your options* (linked treatment chips → `/services/[slug]`), *how many sittings* (static copy in `guide-content.ts`, e.g. "usually one sitting"; the database has no sittings field) and *time per sitting* (from service `durationMins`), *does it hurt?* (a reassuring, honest line), and a CTA "Talk to a specialist" → `/book?service=…`. It grows out of today's `CONCERNS` grid and keeps its service-matching hints.
3. **Inside your tooth** (interactive explainer). An inline SVG cross-section with layers you can tap or keyboard-select:
   - enamel
   - dentine
   - pulp
   - root canals
   - gum
   - bone

   Each shows a one-line explanation and, where relevant, its link (pulp infected → root canal). A toggle "Natural tooth / Implant" redraws the root as an implant post, abutment and crown, with a one-line explanation of each part. An accessible list version is always present for screen readers.
4. **Root canal spotlight** (dark navy, existing content). The procedure steps become a short **sticky story**: the image stays pinned while the steps reveal one by one on desktop. On phones it's a simple stack. It keeps "In writing / cost agreed before we start" and the sitting time.
5. **Compare your options** (interactive). Two comparisons behind a segmented control:
   - *Missing a tooth:* implant vs bridge vs removable denture
   - *Infected tooth:* save it (root canal + crown) vs remove it

   Rows: how long it lasts with care, effect on neighbouring teeth, sittings, how it feels, cleaning and care. **No money.** On phones it's one option at a time with swipe (scroll-snap). Content is static and conservative, and goes to the clinic for review.
6. **Implant spotlight** (existing content, restyled), with the video if present.
7. **Your visit, step by step.** The existing 4 steps become 5:
   - book
   - examination and X-ray
   - written plan and estimate
   - treatment
   - follow-up and reminders

   It's shown as a vertical timeline whose progress line fills as you scroll (IntersectionObserver).
8. **Meet your specialists.** Doctor cards with photo, qualification, experience and registration number. Hover/focus lifts the card. Link to `/doctors`.
   **Why Narayani** follows as a compact band: the stats (count up once on view) and the why-us points, with the link to `/why-narayani`. It's kept because it's the home page's only link to that page. *(Builder-check finding; my call.)*
9. **Real results and reviews.** The before/after slider (existing) beside the dark reviews band (existing `ReviewScroller`, rating breakdown).
10. **Other treatments.** A swipeable (scroll-snap) row of treatment cards replaces the text list: image, name, tagline, sitting time.
11. **Videos** (existing, lighter treatment).
12. **Questions people ask** (existing FAQs), as accordions with a smooth height transition.
13. **Location + closing CTA** (existing `LocationBlock`, `CtaBand`).

**Site-wide on this page:**
- **No new floating pill.** Phones already get the footer's fixed bar on every public page (Call, WhatsApp, "Book a visit"). That bar stays as the always-in-reach CTA; a second floating button would stack on it. *(Builder-check finding; my call.)*
- the header picks up a subtle shadow once you scroll
- sections fade and rise about 12px as they enter view, once only

## Look and feel

- Warm white background, navy type, copper used only for CTAs and stars. Generous space, fewer borders, softer large radii, and the arch motif kept as the signature.
- Typography: keep Bricolage Grotesque and Figtree, and **add one serif (Instrument Serif, via `next/font`) used only for italic accent words in headlines.** This follows the Marylebone pattern.
  - The hero headline is clinic-editable (`settings.heroTitle`). A word wrapped in `*asterisks*` there renders as the serif accent, and the admin field hint explains this. Without asterisks the headline is plain. No migration is needed.
  - Section headings written in code may use the accent directly.
  - *My call (builder-check finding); confirmed in review screenshots.*
- Motion timing: 600–900 ms ease-out reveals, 150–200 ms for hovers and taps. No bounce.

## Content that needs the clinic's eye

The text for the symptom guide, tooth layers, and comparisons is new medical copy. It lives in one file (`src/components/site/home/guide-content.ts`) so the clinic can review and edit it in one place. Wording stays general ("usually", "with good care") and never promises outcomes.

**It goes live as soon as it's built** (user's decision, 2026-12-12). There's no approval gate. If the clinic wants changes later, only the text in that one file changes; the three sections' layout and code stay as they are. So the content file must hold every visible string of those sections, with no copy hard-coded in the components.

## Where the code goes

- `src/app/(public)/page.tsx`: recomposed. Data loading stays as is.
- New `src/components/site/home/`:
  - `guide-content.ts` (static copy)
  - `symptom-guide.tsx`, `tooth-explorer.tsx`, `compare-options.tsx`, `visit-timeline.tsx` (client islands)
  - `reveal.tsx` (shared reveal-on-scroll)
  - `proof-strip.tsx`
  - `treatment-rail.tsx`
- `src/app/layout.tsx`: add the serif font variable. `globals.css`: reveal utilities and reduced-motion rules.
- Existing blocks (`DoctorProfile`, `FaqList`, `BeforeAfter`, `ReviewScroller`, `LocationBlock`, `CtaBand`) are reused, and restyled only where needed.

## How we'll know it's done

- Typecheck, lint and unit tests pass. New pure helpers get unit tests (concern → service matching, content shape: every concern has options, every comparison row has every column).
- `next build` succeeds.
- Headless screenshots at 1280px and 390px for every section, plus one pass with reduced motion.
- The public-page price scan still finds no amounts.
- Keyboard-only pass through the guide, tooth and comparison.
- The client JS added to the home page stays small: no new dependencies. Each island stays under about 10 KB gzipped, checked in the build output.

## Left to the builder

Exact copy within the voice above, spacing and type scale, SVG drawing details, breakpoints, and the hover states. When unsure, choose the calmer option.
