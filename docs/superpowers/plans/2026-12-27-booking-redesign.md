# Booking Flow Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A simpler, more polished booking flow: need tiles, a compact time picker, an OTP dialog and a "you're booked" moment.

**Architecture:**
- Pure logic goes in two small modules with node unit tests: `needs.ts` (need → services) and `otp-code.ts` (code input helpers).
- New presentational parts live in `src/components/booking/`: `need-picker.tsx`, `code-dialog.tsx`, `time-picker.tsx`.
- `booking-wizard.tsx` keeps its state and server calls and swaps the old markup for these parts. `booking-confirmed.tsx` is restyled.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, lucide-react, Vitest (node environment, `tests/**/*.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-27-booking-redesign-design.md`

## Global Constraints
- UI only. Server actions, slot rules, OTP security and advance payment stay unchanged.
- No photos in step 1. Never use "free/offer/discount/emi/rupee" in copy. No prices.
- Four steps or fewer.
- The dialog uses native `<dialog>` (focus trap, Esc to close) and returns focus to *Send code*.
- Respect `prefers-reduced-motion` (`motion-reduce:` variants).
- Existing tests must stay green. Lint is clean on touched files.

## Review Focus
1. **A clinic with services that match no need:** those needs' tiles are hidden, and *Something else* always shows everything. Test: `buildNeeds` hides empty needs.
2. **A `?service=` link:** step 1 is skipped, and the need tiles don't override the preset. Keep the existing `presetService ? 2 : 1`.
3. **Retry after a slot clash with an already-verified phone:** don't ask for the code again. The primary button is *Confirm booking* when `verifiedPhone` matches.
4. **Pasting "123 456" or "Your code is 123456" into the code boxes:** the 6 digits are extracted. Test: `extractCode`.
5. **Portal mode:** no code dialog. The family-member choice stays inline and confirms directly.

---

### Task 1: Need → service matching

**Files:** Create `src/components/booking/needs.ts`. Test: `tests/components/booking-needs.test.ts`.

**Interfaces:**
- Produces:
  - `type NeedKey = "checkup"|"pain"|"cleaning"|"missing"|"straighten"|"smile"|"child"|"other"`
  - `type Need = { key: NeedKey; label: string; hint: string; services: WizardService[]; recommendedId: string | null; reason?: string }`
  - `buildNeeds(services: WizardService[]): Need[]`

Name patterns (case-insensitive) and the recommended service:
- checkup: `consult|check` (recommended: first match)
- pain: consult/check + `root canal|filling|wisdom` (recommended: the consultation; reason "Tooth pain")
- cleaning: `scaling|clean|polish`
- missing: `implant|bridge|denture|all-on`
- straighten: `brace|aligner`
- smile: `whiten|veneer|smile`
- child: `kid|child|paediatric|pediatric`
- other: every service, consultation first

Each service list keeps the clinic's order, except that the recommended service comes first. Needs with 0 services are left out, but `other` always stays when services exist.

- [ ] Write the tests:
  - `buildNeeds(sample)` gives the keys in order `checkup,pain,cleaning,missing,straighten,smile,child,other`;
  - `missing` lists implants, bridges and dentures;
  - `pain.recommendedId` is the consultation and `pain.reason === "Tooth pain"`;
  - with no kids service, `child` is absent;
  - `buildNeeds([])` gives `[]`.
- [ ] Run it and watch it fail: `npx vitest run tests/components/booking-needs.test.ts`.
- [ ] Implement it, run it, watch it pass.

### Task 2: OTP code helpers + dialog

**Files:** Create `src/components/booking/otp-code.ts` and `code-dialog.tsx`. Test: `tests/components/booking-otp-code.test.ts`.

**Interfaces:**
- Produces:
  - `extractCode(text: string): string`: the first 6 digits, ignoring other characters;
  - `setDigit(code: string, index: number, digit: string): string`;
  - `CodeDialog` props: `{ open, phone, via: "SMS"|"WHATSAPP", devCode, code, onCode, error, submitting, resendIn, onResend, onChangeNumber, onConfirm, onClose }`.

Behaviour:
- 6 boxes; typing advances, Backspace goes back, and pasting fills all 6.
- The first box has `autoComplete="one-time-code"`.
- When 6 digits are filled, it calls `onConfirm` once.

- [ ] Write the tests:
  - `extractCode("Your code is 123 456") === "123456"`;
  - `extractCode("12") === "12"`;
  - `setDigit("12", 2, "3") === "123"`;
  - `setDigit("123456", 1, "") === "1"`, which drops the rest after a cleared box.
- [ ] Watch it fail. Implement. Watch it pass.

### Task 3: Wizard rewire: need picker, compact doctor and time, dialog

**Files:**
- Create `need-picker.tsx` and `time-picker.tsx`.
- Modify `booking-wizard.tsx`: step 1 uses `NeedPicker`; step 3 uses `TimePicker`; step 4 opens `CodeDialog`; the summary is slimmer; on mobile a one-line summary and a sticky Continue bar.

Details:
- **NeedPicker:** a 2-column grid (4 on `sm:`) of icon and label tiles.
- **Date pills:** about 52×60px; the month label sits above the row.
- **Time chips:** `h-9 px-3 text-sm`, wrapping in a flex row.
- **Picking a need:**
  - one service: select it and go to step 2;
  - several: show the list with *Recommended*;
  - `reason` pre-fills the note only when the note is empty.
- **Removed:** `category`, `query` (search moves inside *Something else*) and `Image`.

- [ ] `npx tsc --noEmit` and lint on touched files are clean. The full `npx vitest run` is green.
- [ ] Take headless screenshots of /book steps 1–4, the dialog and the confirmation at 1280 and 390 widths, and check them.

### Task 4: "You're booked" confirmation

**Files:** Modify `booking-confirmed.tsx` and `src/app/globals.css` (keyframes `tickDraw` and `ticketIn`).

Layout:
- A centred animated tick in a peacock circle (SVG stroke-dashoffset draw);
- the heading "You're booked, {name}" or "Request received, {name}";
- a ticket card: the top half shows date and time big, treatment and doctor; a perforated divider (radial-gradient notches); the bottom half shows the reference code and address;
- then the advance block (unchanged logic), and the calendar and manage buttons.

All motion has `motion-reduce:animate-none`.

- [ ] Screenshot check. Commit, merge `--no-ff`, tag `v1.36`.
