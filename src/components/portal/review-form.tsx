"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Heart, Star } from "lucide-react";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { submitReviewAction } from "@/server/portal/actions";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function ReviewForm({ patientId, services, homeHref, googleReviewUrl }: { patientId: string; services: { id: string; name: string }[]; homeHref: string; googleReviewUrl?: string | null }) {
  const [state, action] = useActionState<ActionState, FormData>(submitReviewAction, null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  // Controlled so a validation error (form reset after the action) does not wipe what was typed.
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [serviceId, setServiceId] = useState("");
  const errors = state?.fields ?? {};
  const shown = hover || rating;

  useEffect(() => {
    const first = Object.keys(state?.fields ?? {})[0];
    if (first) document.getElementById(first === "rating" ? "rating-1" : first)?.focus();
  }, [state]);

  if (state?.ok) {
    return (
      <div role="status" className="animate-rise rounded-[1.5rem] bg-peacock-700 px-6 py-10 text-center text-white sm:px-10">
        <span className="arch mx-auto flex h-20 w-16 items-end justify-center bg-white pb-3" aria-hidden>
          <Heart className="size-7 fill-marigold text-marigold" />
        </span>
        <h2 className="mt-5 text-2xl font-semibold text-white">Thank you for sharing</h2>
        <p className="mx-auto mt-2 max-w-md text-white/80">{state.message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={homeHref} className="inline-flex h-11 items-center rounded-full bg-white px-5 font-semibold text-ink hover:bg-mist">
            Back to home
          </Link>
          {googleReviewUrl && (
            <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-full px-5 font-semibold text-white ring-1 ring-white/40 hover:bg-white/10">
              Also review us on Google
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="patientId" value={patientId} />
      <FormMessage state={state} />

      <fieldset aria-describedby={errors.rating ? "rating-error" : undefined}>
        <legend className="mb-2 text-sm font-medium text-ink">
          How would you rate your experience?<span className="ml-0.5 text-danger" aria-hidden>*</span>
        </legend>
        <div className="flex items-center gap-4">
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer p-1" onMouseEnter={() => setHover(n)}>
                <input
                  id={`rating-${n}`}
                  type="radio"
                  name="rating"
                  value={n}
                  checked={rating === n}
                  onChange={() => setRating(n)}
                  className="peer sr-only"
                  aria-label={`${n} star${n > 1 ? "s" : ""}, ${WORDS[n].toLowerCase()}`}
                />
                <Star
                  aria-hidden
                  className={cn(
                    "size-9 rounded-md transition-transform peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-peacock sm:size-10",
                    n <= shown ? "fill-marigold text-marigold" : "fill-transparent text-line",
                    n === hover && "scale-110",
                  )}
                />
              </label>
            ))}
          </div>
          <span className="text-sm font-medium text-ink-soft" aria-hidden>
            {WORDS[shown]}
          </span>
        </div>
        {errors.rating && (
          <p id="rating-error" role="alert" className="mt-1.5 text-sm text-danger">
            {errors.rating}
          </p>
        )}
      </fieldset>

      {services.length > 0 && (
        <Field label="Which treatment was it for?" htmlFor="serviceId" hint="Optional">
          <Select id="serviceId" name="serviceId" value={serviceId} onChange={(e) => setServiceId(e.target.value)} aria-describedby="serviceId-hint">
            <option value="">General visit</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label="Headline" htmlFor="title" error={errors.title} hint="Optional. For example, “Painless root canal”.">
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "title-error" : "title-hint"} />
      </Field>

      <Field label="Your review" htmlFor="text" error={errors.text} hint="What went well? What could we do better?" required>
        <Textarea
          id="text"
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          minLength={10}
          maxLength={2000}
          required
          aria-invalid={errors.text ? true : undefined}
          aria-describedby={errors.text ? "text-error" : "text-hint"}
        />
      </Field>

      <p className="text-sm text-muted">We show your first name and last initial with a verified patient badge. Our team reads every review before it goes on the website.</p>

      <SubmitButton size="lg" pendingLabel="Sending">
        Post review
      </SubmitButton>
    </form>
  );
}
