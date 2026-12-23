import { CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';
import type { ClassScheduleEntry } from '../../types/gym';
import { DAY_NAMES, DAY_ORDER, formatTime12h } from '../../types/gym';

/**
 * Public weekly class timetable (GET /public/schedule), Monday-first with
 * today highlighted. Renders its own section; safe on any public page.
 */
export function ClassSchedule() {
  const [schedule, setSchedule] = useState<ClassScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date().getDay());

  useEffect(() => {
    let active = true;
    apiRequest<{ schedule: ClassScheduleEntry[] }>('/public/schedule')
      .then((res) => {
        if (active) setSchedule(res.schedule ?? []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load the class schedule.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Weekly class schedule"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
          <CalendarDays className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-3xl font-bold uppercase">Weekly Class Schedule</h2>
          <p className="text-sm text-[var(--color-muted)]">
            Group sessions through the week — today is highlighted.
          </p>
        </div>
      </div>

      {loading ? (
        <p
          className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]"
          role="status"
        >
          Loading class schedule…
        </p>
      ) : error ? (
        <p
          className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]"
          role="alert"
        >
          The class schedule could not be loaded right now. Please call the gym for today&apos;s
          session times.
        </p>
      ) : schedule.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
          Class timings are being updated. Please contact us for the current timetable.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DAY_ORDER.map((day) => {
            const entries = schedule
              .filter((e) => e.dayOfWeek === day)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const isToday = day === today;
            return (
              <article
                key={day}
                className={`rounded-2xl border p-4 ${
                  isToday
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <h3 className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl font-bold uppercase">{DAY_NAMES[day]}</span>
                  {isToday && (
                    <span className="rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-on-primary)] uppercase">
                      Today
                    </span>
                  )}
                </h3>
                {entries.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--color-muted)]">No classes — rest / open gym.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-3"
                      >
                        <p className="text-sm font-bold text-white">{entry.title}</p>
                        <p className="tabular-nums mt-1 inline-flex items-center gap-1.5 text-xs text-[var(--color-secondary)]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatTime12h(entry.startTime)} – {formatTime12h(entry.endTime)}
                        </p>
                        {entry.trainerName && (
                          <p className="mt-1 text-xs text-[var(--color-muted)]">
                            with {entry.trainerName}
                          </p>
                        )}
                        {entry.description && (
                          <p className="mt-1 text-xs text-[var(--color-muted)]">{entry.description}</p>
                        )}
                        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--color-muted)]">
                          {entry.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" aria-hidden="true" />
                              {entry.location}
                            </span>
                          )}
                          {entry.capacity !== null && (
                            <span className="tabular-nums inline-flex items-center gap-1">
                              <Users className="h-3 w-3" aria-hidden="true" />
                              {entry.capacity} spots
                            </span>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
