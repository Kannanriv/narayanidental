"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, CalendarCheck, MapPin, MessageCircleMore, Phone, SendHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { WhatsAppIcon } from "./whatsapp-icon";

export type ChatClinic = {
  name: string;
  phone: string;
  tel: string;
  /** International digits for wa.me, e.g. "919876543210". */
  waDigits: string;
  address: string;
  mapLink: string;
  hours: { day: string; time: string }[];
  todayHours: string | null;
  services: { name: string; slug: string }[];
};

type Action = { label: string; href: string; kind: "book" | "call" | "whatsapp" | "map" | "link" };
type Msg = { id: number; from: "bot" | "me"; text: ReactNode; actions?: Action[] };
type Intent = "book" | "hours" | "where" | "treatments" | "pain" | "cost" | "human" | "hello" | "thanks";

const QUICK: { intent: Intent; label: string }[] = [
  { intent: "book", label: "Book a visit" },
  { intent: "pain", label: "I have tooth pain" },
  { intent: "hours", label: "Clinic timings" },
  { intent: "where", label: "Where are you?" },
  { intent: "treatments", label: "Treatments" },
  { intent: "cost", label: "How much will it cost?" },
  { intent: "human", label: "Talk to a person" },
];

const RULES: [Intent, RegExp][] = [
  ["pain", /pain|hurt|ache|swell|bleed|broke|broken|emergenc|urgent|sensitiv/i],
  ["cost", /cost|price|charge|fee|how much|rate|estimate|expens|insur/i],
  ["book", /book|appoint|slot|visit|schedul|consult/i],
  ["hours", /time|timing|hour|open|close|today|sunday|when/i],
  ["where", /where|address|locat|direction|map|reach|park/i],
  ["human", /human|person|someone|staff|call|talk|whatsapp|number|contact/i],
  ["treatments", /treat|service|implant|root canal|rct|brace|align|clean|whiten|crown|denture|filling|extract|kid|child/i],
  ["thanks", /thank|thx|great|ok|okay|cool/i],
  ["hello", /^(hi|hello|hey|vanakkam|namaste|good (morning|afternoon|evening))/i],
];

function intentOf(text: string): Intent | null {
  const t = text.trim();
  for (const [intent, re] of RULES) if (re.test(t)) return intent;
  return null;
}

/** A small help chat next to the WhatsApp button: quick answers from the clinic's own details, then a person on WhatsApp. */
export function ClinicChat({ clinic }: { clinic: ChatClinic }) {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { id: 0, from: "bot", text: <>Hi! 👋 Welcome to {clinic.name}.</> },
    { id: 1, from: "bot", text: "How can I help you today?" },
  ]);
  const nextId = useRef(2);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wa = (text: string) => `https://wa.me/${clinic.waDigits}?text=${encodeURIComponent(text)}`;

  // A short "How can I help?" bubble once per visit, a few seconds after the page settles.
  useEffect(() => {
    if (sessionStorage.getItem("chat-teaser")) return;
    const t = setTimeout(() => {
      setTeaser(true);
      sessionStorage.setItem("chat-teaser", "1");
    }, 6000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function answer(intent: Intent | null, asked: string): Omit<Msg, "id" | "from"> {
    switch (intent) {
      case "book":
        return {
          text: "You can book online in about a minute: pick a treatment, a doctor and a time. The clinic confirms by SMS.",
          actions: [{ label: "Book a visit", href: "/book", kind: "book" }],
        };
      case "pain":
        return {
          text: "Sorry you're in pain. Please call us and we'll try to see you as early as we can today. You can also book the earliest open time online.",
          actions: [
            { label: `Call ${clinic.phone}`, href: clinic.tel, kind: "call" },
            { label: "Earliest time", href: "/book", kind: "book" },
          ],
        };
      case "hours":
        return {
          text: (
            <>
              {clinic.todayHours ? (
                <>
                  Today we&rsquo;re open <strong>{clinic.todayHours}</strong>.
                </>
              ) : (
                "We're closed today."
              )}
              <span className="mt-2 block space-y-0.5 text-[0.8rem] text-ink-soft">
                {clinic.hours.map((h, i) => (
                  <span key={i} className="flex justify-between gap-3">
                    <span>{h.day}</span>
                    <span className="tabular">{h.time}</span>
                  </span>
                ))}
              </span>
            </>
          ),
          actions: [{ label: "Book a visit", href: "/book", kind: "book" }],
        };
      case "where":
        return {
          text: <>We&rsquo;re at {clinic.address}.</>,
          actions: [{ label: "Open in Maps", href: clinic.mapLink, kind: "map" }],
        };
      case "treatments":
        return {
          text: "Here are some of our treatments. Tap one to learn more:",
          actions: [
            ...clinic.services.slice(0, 6).map((s) => ({ label: s.name, href: `/services/${s.slug}`, kind: "link" as const })),
            { label: "All treatments", href: "/services", kind: "link" },
          ],
        };
      case "cost":
        return {
          text: "It depends on what your tooth needs, so we never guess. After checking, your dentist explains your options and gives you a written estimate before any treatment.",
          actions: [
            { label: "Book a check-up", href: "/book", kind: "book" },
            { label: "Ask on WhatsApp", href: wa(asked || "Hello, I'd like to know about the cost of a treatment."), kind: "whatsapp" },
          ],
        };
      case "human":
        return {
          text: "Our team is happy to help. Message us on WhatsApp or give us a call.",
          actions: [
            { label: "WhatsApp us", href: wa(asked || `Hello ${clinic.name}, I have a question.`), kind: "whatsapp" },
            { label: `Call ${clinic.phone}`, href: clinic.tel, kind: "call" },
          ],
        };
      case "hello":
        return { text: "Hello! Ask me about timings, location, treatments or booking. Or pick an option below." };
      case "thanks":
        return { text: "You're welcome! Anything else I can help with?" };
      default:
        return {
          text: "I'm not sure about that one. Our team can answer on WhatsApp, and your question is already typed for you.",
          actions: [
            { label: "Send on WhatsApp", href: wa(asked), kind: "whatsapp" },
            { label: `Call ${clinic.phone}`, href: clinic.tel, kind: "call" },
          ],
        };
    }
  }

  function ask(text: string, intent: Intent | null = intentOf(text)) {
    const q = text.trim();
    if (!q || typing) return;
    setMsgs((m) => [...m, { id: nextId.current++, from: "me", text: q }]);
    setTyping(true);
    const reply = answer(intent, intent && QUICK.some((x) => x.label === q) ? "" : q);
    timer.current = setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { id: nextId.current++, from: "bot", ...reply }]);
    }, 650);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(input);
    setInput("");
  }

  function toggle() {
    setTeaser(false);
    setOpen((o) => {
      if (!o) setTimeout(() => field.current?.focus({ preventScroll: true }), 250);
      return !o;
    });
  }

  return (
    <>
      {/* Panel */}
      <div
        role="dialog"
        aria-label={`Chat with ${clinic.name}`}
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "fixed inset-x-3 bottom-[9.75rem] z-40 flex max-h-[min(34rem,calc(100dvh-11rem))] origin-bottom-right flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-[0_30px_80px_-20px_rgb(28_39_64/0.45)] ring-1 ring-line transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] sm:inset-x-auto sm:right-6 sm:w-[23rem] lg:bottom-[10.5rem]",
          open ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-95 opacity-0",
        )}
      >
        <div className="relative flex items-center gap-3 bg-ink px-5 py-4 text-white">
          <span className="relative grid size-10 place-items-center rounded-full bg-white/10 ring-1 ring-white/15">
            <MessageCircleMore className="size-5 text-marigold" aria-hidden />
            <span aria-hidden className="absolute bottom-0 right-0 size-2.5 rounded-full bg-[#25d366] ring-2 ring-ink" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display font-semibold">{clinic.name}</span>
            <span className="block text-xs text-white/60">Quick answers · a person on WhatsApp</span>
          </span>
          <button
            type="button"
            onClick={toggle}
            aria-label="Close chat"
            className="grid size-9 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-marigold"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div ref={list} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-mist-2 px-4 py-4" aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={cn("flex flex-col motion-safe:animate-fade", m.from === "me" ? "items-end" : "items-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                  m.from === "me" ? "rounded-br-md bg-peacock text-white" : "rounded-bl-md bg-white text-ink shadow-[0_1px_2px_rgb(28_39_64/0.06)] ring-1 ring-line/70",
                )}
              >
                {m.text}
              </div>
              {m.actions && (
                <div className="mt-2 flex max-w-[92%] flex-wrap gap-1.5">
                  {m.actions.map((a) => (
                    <ActionChip key={a.label} action={a} onNavigate={() => setOpen(false)} />
                  ))}
                </div>
              )}
            </div>
          ))}
          {typing && (
            <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-white px-3.5 py-3 ring-1 ring-line/70" role="status" aria-label="Typing">
              {[0, 150, 300].map((d) => (
                <span key={d} className="size-1.5 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-line bg-white">
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-3 pt-3">
            {QUICK.map((q) => (
              <button
                key={q.intent}
                type="button"
                onClick={() => ask(q.label, q.intent)}
                className="shrink-0 rounded-full bg-mist-2 px-3 py-1.5 text-xs font-semibold text-peacock ring-1 ring-line transition-colors hover:bg-mist hover:ring-peacock/30 focus-visible:outline-2 focus-visible:outline-peacock"
              >
                {q.label}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex items-center gap-2 p-3">
            <label htmlFor="clinic-chat-input" className="sr-only">
              Type your question
            </label>
            <input
              ref={field}
              id="clinic-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              autoComplete="off"
              maxLength={300}
              className="h-11 min-w-0 flex-1 rounded-full bg-mist-2 px-4 text-sm text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-2 focus:ring-peacock"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!input.trim()}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-marigold text-ink transition-[background-color,opacity] hover:bg-marigold-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock disabled:opacity-40"
            >
              <SendHorizontal className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </div>

      {/* Teaser bubble */}
      {teaser && !open && (
        <div className="fixed bottom-[9.5rem] right-[5.25rem] z-30 flex items-center gap-1 motion-safe:animate-fade lg:bottom-[6.75rem] lg:right-[5.5rem]">
          <button
            type="button"
            onClick={toggle}
            className="rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-left text-sm text-ink shadow-[0_12px_32px_-12px_rgb(28_39_64/0.4)] ring-1 ring-line"
          >
            <span className="block font-semibold">Hi! 👋 How can I help you?</span>
            <span className="block text-xs text-muted">Timings, booking, treatments…</span>
          </button>
          <button type="button" onClick={() => setTeaser(false)} aria-label="Dismiss" className="grid size-6 place-items-center self-start rounded-full bg-white text-muted shadow ring-1 ring-line hover:text-ink">
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}

      {/* Launcher: above the WhatsApp button on desktop, above the call/book bar on phones */}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={open ? "Close chat" : "Open chat: how can we help?"}
        className="fixed bottom-[5.75rem] right-4 z-30 grid size-14 place-items-center rounded-full bg-ink text-white shadow-lift transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold lg:bottom-[6.25rem] lg:right-6"
      >
        <span className={cn("absolute transition-[opacity,transform] duration-200", open ? "rotate-0 opacity-100" : "-rotate-90 opacity-0")}>
          <X className="size-6" aria-hidden />
        </span>
        <span className={cn("absolute transition-[opacity,transform] duration-200", open ? "rotate-90 opacity-0" : "rotate-0 opacity-100")}>
          <MessageCircleMore className="size-6" aria-hidden />
        </span>
        {!open && <span aria-hidden className="absolute right-0.5 top-0.5 size-3.5 rounded-full bg-marigold ring-2 ring-white" />}
      </button>
    </>
  );
}

function ActionChip({ action, onNavigate }: { action: Action; onNavigate: () => void }) {
  const icon =
    action.kind === "call" ? (
      <Phone className="size-3.5" aria-hidden />
    ) : action.kind === "whatsapp" ? (
      <WhatsAppIcon className="size-3.5" />
    ) : action.kind === "map" ? (
      <MapPin className="size-3.5" aria-hidden />
    ) : action.kind === "book" ? (
      <CalendarCheck className="size-3.5" aria-hidden />
    ) : (
      <ArrowUpRight className="size-3.5" aria-hidden />
    );
  const cls = cn(
    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock",
    action.kind === "book"
      ? "bg-marigold text-ink hover:bg-marigold-600"
      : action.kind === "whatsapp"
        ? "bg-[#25d366] text-white hover:bg-[#1ebe5a]"
        : "bg-white text-peacock ring-1 ring-line hover:ring-peacock/40",
  );
  if (action.kind === "link" || action.kind === "book")
    return (
      <Link href={action.href} onClick={onNavigate} className={cls}>
        {icon}
        {action.label}
      </Link>
    );
  const external = action.kind === "whatsapp" || action.kind === "map";
  return (
    <a href={action.href} className={cls} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {icon}
      {action.label}
    </a>
  );
}
