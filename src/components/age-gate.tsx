import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";

const AGE_KEY = "compara-peptidos-age-ack";
const LEGAL = new Set(["/terms", "/privacy-policy", "/research-disclaimer", "/affiliate-disclosure"]);

export function AgeGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    setAcknowledged(window.localStorage.getItem(AGE_KEY) === "21");
  }, []);

  const open = !acknowledged && !LEGAL.has(path);

  function acknowledge() {
    window.localStorage.setItem(AGE_KEY, "21");
    setAcknowledged(true);
  }

  return (
    <>
      {open ? <div inert>{children}</div> : children}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/95 p-4 sm:items-center">
          <div role="dialog" aria-modal="true" aria-labelledby="age-gate-title" className="w-full max-w-lg rounded-2xl border bg-card p-5 sm:p-6">
            <h2 id="age-gate-title" className="font-display text-2xl font-bold">Adults 21 and older</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Compara Peptidos compares research-use-only products. You must be 21 or older to continue. This site does not sell products or give medical advice.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={acknowledge} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground">
                I am 21 or older
              </button>
              <a href="https://www.google.com/" className="rounded-xl border px-4 py-3 text-center text-sm font-semibold">
                Leave
              </a>
            </div>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link to="/terms" className="underline">Terms</Link>
              <Link to="/privacy-policy" className="underline">Privacy</Link>
              <Link to="/research-disclaimer" className="underline">Research disclaimer</Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
