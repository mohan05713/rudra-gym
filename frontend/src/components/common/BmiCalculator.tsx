import { Calculator } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * Public, self-contained BMI calculator (no API call). Members get the same
 * calculation plus history logging in their dashboard (/member/metrics).
 */
export function BmiCalculator() {
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');

  const h = Number(heightCm);
  const w = Number(weightKg);
  const valid = h >= 100 && h <= 250 && w >= 25 && w <= 400;
  const bmi = valid ? Math.round((w / ((h / 100) * (h / 100))) * 10) / 10 : null;
  const category =
    bmi === null
      ? null
      : bmi < 18.5
        ? 'Underweight'
        : bmi < 25
          ? 'Healthy weight'
          : bmi < 30
            ? 'Overweight'
            : 'Obese';
  const healthyRange = valid
    ? `${Math.round(18.5 * (h / 100) * (h / 100))}–${Math.round(24.9 * (h / 100) * (h / 100))} kg`
    : null;

  const inputClass =
    'tabular-nums mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-white placeholder:text-[var(--color-muted)]';

  return (
    <section
      aria-labelledby="bmi-calculator-heading"
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
          <Calculator className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="bmi-calculator-heading" className="font-display text-2xl font-bold uppercase">
            BMI Calculator
          </h2>
          <p className="text-xs text-[var(--color-muted)]">
            A quick starting point — members track BMI history in their dashboard.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bmi-height" className="block text-sm font-medium text-white">
            Height (cm)
          </label>
          <input
            id="bmi-height"
            type="number"
            inputMode="decimal"
            min={100}
            max={250}
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            placeholder="e.g. 170"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="bmi-weight" className="block text-sm font-medium text-white">
            Weight (kg)
          </label>
          <input
            id="bmi-weight"
            type="number"
            inputMode="decimal"
            min={25}
            max={400}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="e.g. 68"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/70 p-4" aria-live="polite">
        {bmi !== null ? (
          <p className="text-sm text-slate-200">
            Your BMI is{' '}
            <span className="font-display tabular-nums text-2xl font-bold text-white">{bmi}</span>{' '}
            <span className="font-semibold text-[var(--color-secondary)]">({category})</span>
            {healthyRange && (
              <>
                {' '}
                · Healthy weight range for your height: <span className="tabular-nums">{healthyRange}</span>
              </>
            )}
          </p>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">
            Enter your height (100–250 cm) and weight (25–400 kg) to see your BMI.
          </p>
        )}
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          BMI is a general guide, not medical advice. Talk to Coach Ajay for a plan that fits you.
        </p>
      </div>

      <Link
        to="/contact?intent=free-trial"
        className="btn-press mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]"
      >
        Book a Free Trial Session
      </Link>
    </section>
  );
}
