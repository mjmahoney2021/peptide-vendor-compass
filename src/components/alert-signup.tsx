import { useState } from "react";

export function AlertSignup({ target, slug, name }: { target: "product" | "vendor"; slug: string; name: string }) {
  const [email, setEmail] = useState("");
  const [priceDrops, setPriceDrops] = useState(true);
  const [newCoas, setNewCoas] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/public/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, target, slug, priceDrops, newCoas }),
      });
      const body = await response.json() as { message?: string };
      setMessage(body.message ?? "Check your email to confirm.");
    } catch {
      setMessage("The alert could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-8 rounded-2xl border bg-card p-5">
      <h2 className="font-display text-xl font-bold">{target === "product" ? "Email alerts" : `Track ${name}`}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {target === "product"
          ? `Get an email when ${name} drops in price or a verified lab report is published.`
          : `Get an email when ${name} drops a price or publishes a verified lab report.`}
      </p>
      <label className="mt-4 block text-sm font-medium">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm"
        />
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={priceDrops} onChange={(event) => setPriceDrops(event.target.checked)} />
        Price drops
      </label>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={newCoas} onChange={(event) => setNewCoas(event.target.checked)} />
        New verified lab reports
      </label>
      <button type="submit" disabled={busy} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
        {busy ? "Saving…" : "Send confirmation"}
      </button>
      {message && <p className="mt-3 text-sm text-muted-foreground">{message}</p>}
      <p className="mt-3 text-xs text-muted-foreground">Confirm from your inbox before alerts start. To change a confirmed alert, unsubscribe from a message and subscribe again.</p>
    </form>
  );
}
