import { Apple, Dumbbell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';
import type { MemberPlanRecord } from '../../types/gym';

type PlanFilter = 'ALL' | 'WORKOUT' | 'DIET';

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-IN');
}

/** The member's own workout / diet plans assigned by staff (GET /member/plans). */
export function MemberPlansPanel() {
  const [plans, setPlans] = useState<MemberPlanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<PlanFilter>('ALL');

  useEffect(() => {
    let active = true;
    apiRequest<{ plans: MemberPlanRecord[] }>('/member/plans')
      .then((res) => {
        if (active) setPlans(res.plans ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load your workout/diet plans.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = plans.filter((p) => filter === 'ALL' || p.type === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">My Workout &amp; Diet Plans</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Plans assigned to you by Coach Ajay and the Rudra Gym team.
          </p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Filter plans">
          {(
            [
              ['ALL', 'All'],
              ['WORKOUT', 'Workout'],
              ['DIET', 'Diet'],
            ] as [PlanFilter, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`btn-press min-h-10 cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-semibold ${
                filter === value
                  ? 'bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)]'
                  : 'border border-[var(--color-border)] text-[var(--color-muted)] hover:bg-white/5 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div
          className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-muted)]"
          role="status"
        >
          Loading your plans…
        </div>
      ) : error ? (
        <div
          className="rounded-2xl border border-red-500/35 bg-red-500/10 p-6 text-sm text-red-200"
          role="alert"
        >
          {error} Please refresh to try again.
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p className="font-display text-xl font-bold uppercase">No plans yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--color-muted)]">
            {plans.length === 0
              ? 'Your trainer has not assigned a workout or diet plan yet. Ask Coach Ajay at the gym and it will appear here.'
              : `No ${filter === 'WORKOUT' ? 'workout' : 'diet'} plan assigned yet.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((plan) => {
            const start = formatDate(plan.startDate);
            const end = formatDate(plan.endDate);
            return (
              <article
                key={plan.id}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-bold uppercase">{plan.title}</h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold uppercase ${
                      plan.type === 'WORKOUT'
                        ? 'bg-[var(--color-primary)]/15 text-[var(--color-secondary)]'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {plan.type === 'WORKOUT' ? (
                      <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Apple className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {plan.type}
                  </span>
                </div>
                {plan.description && (
                  <p className="mt-1.5 text-sm text-[var(--color-muted)]">{plan.description}</p>
                )}
                <p className="tabular-nums mt-2 text-xs text-[var(--color-muted)]">
                  {plan.createdBy?.fullName && <>By {plan.createdBy.fullName} · </>}
                  Updated {formatDate(plan.updatedAt) ?? plan.updatedAt.slice(0, 10)}
                  {start && <> · Starts {start}</>}
                  {end && <> · Ends {end}</>}
                </p>
                <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-4">
                  <p className="text-sm whitespace-pre-wrap text-slate-200">{plan.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
