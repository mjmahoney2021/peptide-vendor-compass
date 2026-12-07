import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { seo } from "@/lib/catalog";

export const Route = createFileRoute("/vendors/apply")({
  head: () => ({ meta: seo("Claim your shop", "Send your shop details, a code, and a certificate link. Listing stays free until you are reviewed.") }),
  component: Apply,
});

const field = "mt-1 w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-hidden focus:border-primary";

function Apply() {
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    setMessage("");
    try {
      const response = await fetch("/api/public/vendor-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: form.get("shopName"),
          website: form.get("website"),
          whatsapp: form.get("whatsapp"),
          couponCode: form.get("couponCode"),
          certificateUrl: form.get("certificateUrl"),
          note: form.get("note"),
        }),
      });
      const body = (await response.json()) as { message?: string };
      setMessage(body.message ?? "The claim could not be saved.");
      setStatus(response.ok ? "done" : "error");
    } catch {
      setMessage("The claim could not be saved.");
      setStatus("error");
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <Link to="/vendors" className="text-sm text-muted-foreground hover:text-foreground">← Vendors</Link>
      <h1 className="mt-4 font-display text-3xl font-bold">Claim your shop</h1>
      <p className="mt-3 text-muted-foreground">Your shop can already be listed for free. This form sends a code and a certificate for review. It does not change prices or turn on a sponsored spot.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-4">
        <label className="block text-sm font-medium">Shop name<input required name="shopName" autoComplete="organization" className={field} /></label>
        <label className="block text-sm font-medium">Website<input required type="url" name="website" placeholder="https://" className={field} /></label>
        <label className="block text-sm font-medium">WhatsApp<input required name="whatsapp" inputMode="tel" placeholder="+57" className={field} /></label>
        <label className="block text-sm font-medium">Code for Compara Peptidos<input name="couponCode" autoComplete="off" className={field} /></label>
        <label className="block text-sm font-medium">Certificate PDF link<input type="url" name="certificateUrl" placeholder="https://" className={field} /></label>
        <label className="block text-sm font-medium">Note<textarea name="note" rows={4} className={field} /></label>
        <button disabled={status === "sending" || status === "done"} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {status === "sending" ? "Sending…" : "Send for review"}
        </button>
      </form>
      {message && <p className={`mt-4 text-sm ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}>{message}</p>}
    </div>
  );
}
