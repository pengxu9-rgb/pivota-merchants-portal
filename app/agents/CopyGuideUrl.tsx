"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

export function CopyGuideUrl({ url }: { url: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-2 rounded-rv-control border border-rv-line bg-rv-surface px-3 py-2 text-sm font-medium hover:bg-rv-surface-muted"
      >
        {status === "copied" ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />}
        <span aria-live="polite">{status === "copied" ? "URL copied" : "Copy guide URL"}</span>
      </button>
      {status === "manual" && (
        <label className="w-full text-sm">
          Copy the Markdown URL manually
          <input
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
            className="mt-1 block w-full max-w-sm rounded-rv-control border border-rv-line p-2"
          />
        </label>
      )}
    </>
  );
}
