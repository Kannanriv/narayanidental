"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Input, Label } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { parseYouTubeId, youTubeThumb } from "@/server/admin/youtube";
import { useActionFormState } from "./action-form";

/** YouTube link input that recognises the video id as you paste and previews its thumbnail. */
export function YouTubeField({ defaultValue }: { defaultValue?: string | null }) {
  const [value, setValue] = useState(defaultValue ? `https://youtu.be/${defaultValue}` : "");
  const id = parseYouTubeId(value);
  const { state } = useActionFormState();
  const err = state?.fields?.youtube;
  const bad = value.trim() !== "" && !id;
  return (
    <div>
      <Label htmlFor="f-youtube">YouTube link</Label>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <Input
            id="f-youtube"
            name="youtube"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={bad || err ? true : undefined}
            aria-describedby="f-youtube-hint"
          />
          <p id="f-youtube-hint" className={cn("mt-1.5 text-sm", err || bad ? "text-danger" : id ? "text-success" : "text-muted")}>
            {err ??
              (bad ? (
                "Not a YouTube video link yet. Watch, youtu.be, Shorts, embed and live links all work."
              ) : id ? (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Video {id} found
                </span>
              ) : (
                "Paste any YouTube link, or leave empty and upload an MP4 below."
              ))}
          </p>
        </div>
        <div className="aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-mist-2">
          {id && (
            // eslint-disable-next-line @next/next/no-img-element -- live preview of a pasted link
            <img src={youTubeThumb(id)} alt="" className="size-full object-cover" />
          )}
        </div>
      </div>
    </div>
  );
}
