import { Fragment } from "react";
import { splitAccent } from "./guide";

/** Renders a headline where *starred* words appear in the italic serif accent. */
export function AccentText({ text }: { text: string }) {
  return (
    <>
      {splitAccent(text).map((p, i) =>
        p.accent ? (
          <em key={i} className="font-accent font-normal italic tracking-normal text-peacock">
            {p.text}
          </em>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </>
  );
}
