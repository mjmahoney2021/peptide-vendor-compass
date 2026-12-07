import { useState } from "react";

export function ShopCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy(event: { preventDefault(): void; stopPropagation(): void }) {
    event.preventDefault();
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <code className="rounded bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{code}</code>
      <button type="button" onClick={(event) => void copy(event)} className="text-xs font-semibold text-primary hover:underline">
        {copied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}
