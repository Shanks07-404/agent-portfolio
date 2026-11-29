"use client";

import { plainStore, usePlain } from "@/lib/vt3/plain";
import { assistant } from "./assistant";

/** One switch for visitors who want an ordinary portfolio: no tailoring, no narration. */
export function PlainToggle() {
  const plain = usePlain();
  return (
    <button
      type="button"
      aria-pressed={plain}
      data-plain-toggle
      onClick={() => {
        plainStore.set(!plain);
        assistant.say(plain ? "Tailoring is back on. Tell me who you are and I'll tune the site." : "Plain view on. Everyone sees the same site now, and I'll only speak when asked.");
      }}
      className="hud-label inline-flex items-center gap-2 hover:text-holo"
      title="Plain view: the same site for everyone, no tailoring"
    >
      <span aria-hidden className={`inline-block h-3 w-6 rounded-full border border-holo-line p-[1px] transition-colors ${plain ? "bg-holo/30" : ""}`}>
        <span className={`block size-2 rounded-full bg-holo transition-transform ${plain ? "translate-x-3" : ""}`} />
      </span>
      Plain view
    </button>
  );
}
