# Booking flow redesign: design

**Date:** 2026-12-27 · **Pages:** `/book` (guest), `/portal/book` (signed-in), the confirmation that follows.

## Why
The owner tried the flow and found it heavy:
- The treatment step (17 photo cards) is too much.
- The day and time step has too much space and oversized numbers.
- The code (OTP) box appears quietly under the form and is easy to miss.

Booking should feel simple, and the end should feel like "I booked an appointment".

## Goals
1. **Step 1 "What do you need?"** uses need tiles in patients' words, not treatment names (owner's choice: *by need*).
2. **Step 3 "Pick a time"** is compact: small date pills and small time chips, so day and time fit without scrolling on a laptop.
3. **Code in an overlay.** After *Send code*, a centred dialog asks for the 6-digit code (6 boxes, paste and autofill work), with resend, change number and *Confirm booking*.
4. **A "you're booked" moment.** Confirming leads to a celebratory confirmation: animated tick, ticket-style card (date, time, doctor, reference), then add-to-calendar and manage actions.

## Non-goals / anti-goals
- No change to booking rules, slots, OTP security, advance payment or the server actions. This is UI only.
- No photos in step 1, and no fabricated imagery.
- No extra steps. The flow stays at four steps or fewer.
- Don't break keyboard or screen-reader use. The dialog traps focus, Esc closes it, and focus returns afterwards.

## Approach (chosen)
Rework the existing `BookingWizard` and `BookingConfirmed` in place, keeping their state and server calls. The other options considered:
- a rewrite as separate routes per step (more churn, loses the shared summary);
- a single long form (works against "simple").

## Design
**Step 1: need tiles.** Eight tiles in a 2×4 grid (4×2 on desktop), each an icon and a short label:
Check-up · Tooth pain · Cleaning · Missing tooth · Straighter teeth · Brighter smile · Child's visit · Something else.
- Each need matches services by name, so it works with whatever the clinic adds in admin. A need with no matching service is hidden.
- **One match:** picking the tile selects that service and moves on.
- **Several matches:** a short list of those services (name and duration) opens under the grid, with the best first choice marked *Recommended*. For example, Missing tooth lists implants, bridges and dentures.
- Tooth pain recommends a consultation and pre-fills the "anything we should know" note with "Tooth pain".
- *Something else* opens the full compact list (name and duration, consultation first, with search).
- Links that arrive with `?service=` skip step 1 as they do today.

**Step 2: doctor.** Kept as it is, but made tighter (smaller rows). "Any available doctor" stays the default.

**Step 3: time.**
- One row of date pills (weekday and day number, about 52px), with the month shown once above the row.
- Days with no times are faded.
- Time chips are about 36px high, grouped Morning / Afternoon / Evening.
- Picking a time shows the *Continue* button in a sticky bar on mobile.

**Step 4: details (guest).**
- Name, mobile and an optional note in a tidy card.
- *Send code* is the main button and opens the **code dialog**:
  - "Enter the code sent on WhatsApp/SMS to +91 …"
  - 6 boxes, auto-advance, paste and `one-time-code` autofill, auto-submit on the 6th digit;
  - a resend timer, change number, and errors shown inside the dialog.
- In portal mode there's no code: the family-member choice stays inline, then *Confirm booking*.

**Confirmation.**
- A full-width success view: animated tick (respects reduced motion), "You're booked, {name}" or "Request received", and a ticket card with a perforated edge showing date, time, treatment, doctor and the large reference code.
- The advance-payment block is kept when it's due. Add to calendar, Google Calendar and Manage in portal follow.

**Summary panel.** Kept on desktop, but slimmer. On mobile, a one-line summary sits above the step.

## Left to the builder
Icons (lucide), exact spacing, the need→service name patterns (unit-tested), animation details, and copy polish within the brand voice. Don't use "free/offer/discount/emi/rupee" in the copy.
