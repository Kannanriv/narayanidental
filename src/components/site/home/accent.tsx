import { splitAccent } from "./guide";

/**
 * Renders "*accent*" words as the second tone of a two-tone heading (same typeface, lighter colour): slate on light
 * backgrounds, translucent white on dark ones. Unbalanced asterisks render as typed.
 */
export function AccentText({ text, tone = "light" }: { text: string; tone?: "light" | "dark" }) {
  return (
    <>
      {splitAccent(text).map((part, i) =>
        part.accent ? (
          <span key={i} className={tone === "dark" ? "text-white/60" : "text-lagoon"}>
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
