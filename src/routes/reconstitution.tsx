import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { seo } from "@/lib/catalog";
import { doseInMcg, formatCalc, parseAmount, reconstitute, type DoseUnit } from "@/lib/reconstitution";

export const Route = createFileRoute("/reconstitution")({
  head: () => ({
    meta: seo(
      "Reconstitution calculator",
      "Divide a research vial by the water you add. See the concentration, the draw volume, and the mark on a U-100 syringe.",
    ),
  }),
  component: ReconstitutionPage,
});

const field = "mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm";

function ReconstitutionPage() {
  const [vial, setVial] = useState("10");
  const [water, setWater] = useState("2");
  const [dose, setDose] = useState("250");
  const [unit, setUnit] = useState<DoseUnit>("mcg");
  const result = useMemo(
    () => reconstitute(parseAmount(vial), parseAmount(water), doseInMcg(parseAmount(dose), unit)),
    [vial, water, dose, unit],
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-bold">Reconstitution calculator</h1>
      <p className="mt-3 text-muted-foreground">
        Enter the amount in the vial, the water you add, and the amount you want to measure. The results are that division, nothing more.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        The numbers already in the boxes are an example. Change them to match the vial in front of you. This is not a dose. Read the <Link to="/research-disclaimer" className="underline">research disclaimer</Link>.
      </p>
      <form className="mt-8 grid gap-4 rounded-2xl border bg-card p-5 shadow-soft sm:grid-cols-3" onSubmit={(event) => event.preventDefault()}>
        <label className="block text-xs font-medium text-muted-foreground">
          Vial amount (mg)
          <input inputMode="decimal" value={vial} onChange={(event) => setVial(event.target.value)} className={field} aria-label="Vial amount in milligrams" />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Water added (mL)
          <input inputMode="decimal" value={water} onChange={(event) => setWater(event.target.value)} className={field} aria-label="Water added in milliliters" />
        </label>
        <div>
          <label className="block text-xs font-medium text-muted-foreground" htmlFor="dose-amount">
            Amount to measure
          </label>
          <div className="mt-1 flex gap-2">
            <input id="dose-amount" inputMode="decimal" value={dose} onChange={(event) => setDose(event.target.value)} className="w-full rounded-xl border bg-background px-3 py-2 text-sm" />
            <div className="flex shrink-0 rounded-xl border p-0.5">
              {(["mcg", "mg"] as DoseUnit[]).map((choice) => (
                <button key={choice} type="button" onClick={() => setUnit(choice)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${unit === choice ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} aria-pressed={unit === choice}>
                  {choice}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>
      <div className="mt-4" aria-live="polite">
        {result ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Result label="Concentration" value={`${formatCalc(result.concentrationMcgPerMl)} mcg/mL`} detail={`${formatCalc(result.concentrationMgPerMl)} mg/mL`} />
              <Result label="Volume to draw" value={`${formatCalc(result.drawMl)} mL`} detail="Dose divided by the concentration" />
              <Result label="U-100 syringe" value={`${formatCalc(result.syringeUnits)} units`} detail="100 units equal 1 mL" />
              <Result label="Measures in the vial" value={formatCalc(result.doses)} detail="Vial amount divided by the amount you measure" />
            </dl>
            {result.doseExceedsVial && <p className="mt-4 text-sm text-muted-foreground">That amount is larger than the peptide in the vial.</p>}
          </>
        ) : (
          <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">Enter a vial amount, a water volume, and an amount to measure. Each one has to be greater than zero.</p>
        )}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Concentration is the vial amount divided by the water. A U-100 syringe is marked so that 100 units fill 1 mL. The calculator does not estimate how long a mixed vial keeps.
      </p>
    </div>
  );
}

function Result({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{detail}</dd>
    </div>
  );
}
