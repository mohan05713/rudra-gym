import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/api';
import type { ClassScheduleEntry } from '../../types/gym';
import { DAY_NAMES, DAY_ORDER, formatTime12h } from '../../types/gym';

const inputClass =
  'mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-muted)]';
const labelClass = 'block text-sm font-medium text-white';

/**
 * Class schedule CRUD (GET/POST/PUT/DELETE /admin/schedule).
 * Staff can read; Super Admin and Manager can write (backend-enforced),
 * so write controls are hidden unless `canEdit`.
 */
export function ScheduleAdminPanel({ canEdit }: { canEdit: boolean }) {
  const [schedule, setSchedule] = useState<ClassScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [trainerName, setTrainerName] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('07:00');
  const [capacity, setCapacity] = useState('');
  const [location, setLocation] = useState('');
  const [active, setActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState('0');
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    const res = await apiRequest<{ schedule: ClassScheduleEntry[] }>('/admin/schedule');
    setSchedule(res.schedule ?? []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the class schedule.');
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    apiRequest<{ schedule: ClassScheduleEntry[] }>('/admin/schedule')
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

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setTrainerName('');
    setDayOfWeek(1);
    setStartTime('06:00');
    setEndTime('07:00');
    setCapacity('');
    setLocation('');
    setActive(true);
    setDisplayOrder('0');
  };

  const openEdit = (entry: ClassScheduleEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setDescription(entry.description ?? '');
    setTrainerName(entry.trainerName ?? '');
    setDayOfWeek(entry.dayOfWeek);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setCapacity(entry.capacity !== null ? String(entry.capacity) : '');
    setLocation(entry.location ?? '');
    setActive(entry.active);
    setDisplayOrder(String(entry.displayOrder));
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return toast.error('Give the class a title (min 2 characters).');
    if (!startTime || !endTime || endTime <= startTime) {
      return toast.error('End time must be after the start time.');
    }
    const capacityNum = capacity.trim() ? Number(capacity) : null;
    if (capacityNum !== null && (!Number.isInteger(capacityNum) || capacityNum < 1 || capacityNum > 500)) {
      return toast.error('Capacity must be a whole number between 1 and 500, or blank.');
    }
    const orderNum = Number(displayOrder || 0);
    if (!Number.isInteger(orderNum) || orderNum < 0 || orderNum > 999) {
      return toast.error('Display order must be a whole number between 0 and 999.');
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        trainerName: trainerName.trim() || null,
        dayOfWeek,
        startTime,
        endTime,
        capacity: capacityNum,
        location: location.trim() || null,
        active,
        displayOrder: orderNum,
      };
      if (editingId) {
        await apiRequest(`/admin/schedule/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Schedule entry updated.');
      } else {
        await apiRequest('/admin/schedule', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Class added to the public schedule.');
      }
      setFormOpen(false);
      resetForm();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the schedule entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: ClassScheduleEntry) => {
    if (
      !window.confirm(
        `Delete "${entry.title}" on ${DAY_NAMES[entry.dayOfWeek]} ${formatTime12h(entry.startTime)}?`,
      )
    ) {
      return;
    }
    try {
      await apiRequest(`/admin/schedule/${entry.id}`, { method: 'DELETE' });
      toast.success('Schedule entry deleted.');
      setSchedule((prev) => prev.filter((s) => s.id !== entry.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the schedule entry.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">Class Schedule</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Shown on the public home page. Inactive entries stay hidden from visitors.
            {!canEdit && ' Only the Super Admin or Manager can add or change entries.'}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add class
          </button>
        )}
      </div>

      {canEdit && formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-2xl border border-[var(--color-primary)]/50 bg-[var(--color-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold uppercase">
              {editingId ? 'Edit class' : 'Add a class'}
            </h3>
            <button
              type="button"
              aria-label="Close schedule form"
              onClick={() => setFormOpen(false)}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="sched-title" className={labelClass}>
                Class title *
              </label>
              <input
                id="sched-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Strength Training"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="sched-day" className={labelClass}>
                Day *
              </label>
              <select
                id="sched-day"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className={inputClass}
              >
                {DAY_ORDER.map((day) => (
                  <option key={day} value={day}>
                    {DAY_NAMES[day]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sched-trainer" className={labelClass}>
                Trainer
              </label>
              <input
                id="sched-trainer"
                type="text"
                maxLength={120}
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                placeholder="Coach name"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="sched-start" className={labelClass}>
                Start time *
              </label>
              <input
                id="sched-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="sched-end" className={labelClass}>
                End time *
              </label>
              <input
                id="sched-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="sched-capacity" className={labelClass}>
                Capacity (spots)
              </label>
              <input
                id="sched-capacity"
                type="number"
                min={1}
                max={500}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="Optional"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="sched-location" className={labelClass}>
                Location
              </label>
              <input
                id="sched-location"
                type="text"
                maxLength={160}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Main floor"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="sched-order" className={labelClass}>
                Display order
              </label>
              <input
                id="sched-order"
                type="number"
                min={0}
                max={999}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--color-muted)]">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                Active (visible publicly)
              </label>
            </div>
          </div>
          <div>
            <label htmlFor="sched-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="sched-description"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happens in this class"
              className={inputClass}
            />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add class'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-press min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div
          className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-muted)]"
          role="status"
        >
          Loading schedule…
        </div>
      ) : error ? (
        <div
          className="rounded-2xl border border-red-500/35 bg-red-500/10 p-6 text-sm text-red-200"
          role="alert"
        >
          {error}{' '}
          <button type="button" onClick={() => void load()} className="cursor-pointer font-bold underline">
            Retry
          </button>
        </div>
      ) : schedule.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
          No class schedule entries yet.{canEdit ? ' Use “Add class” to create the first one.' : ''}
        </div>
      ) : (
        <div className="space-y-4">
          {DAY_ORDER.map((day) => {
            const entries = schedule
              .filter((e) => e.dayOfWeek === day)
              .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.displayOrder - b.displayOrder);
            if (entries.length === 0) return null;
            return (
              <div key={day}>
                <h3 className="font-display text-lg font-bold tracking-wide uppercase">
                  {DAY_NAMES[day]}
                </h3>
                <div className="mt-2 space-y-2">
                  {entries.map((entry) => (
                    <article
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-bold text-white">
                          {entry.title}
                          {!entry.active && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted)] uppercase">
                              Hidden
                            </span>
                          )}
                        </p>
                        <p className="tabular-nums mt-0.5 text-xs text-[var(--color-muted)]">
                          {formatTime12h(entry.startTime)} – {formatTime12h(entry.endTime)}
                          {entry.trainerName && <> · {entry.trainerName}</>}
                          {entry.location && <> · {entry.location}</>}
                          {entry.capacity !== null && <> · {entry.capacity} spots</>}
                        </p>
                        {entry.description && (
                          <p className="mt-1 text-sm text-[var(--color-muted)]">{entry.description}</p>
                        )}
                      </div>
                      {canEdit && (
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(entry)}
                            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/5"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(entry)}
                            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
