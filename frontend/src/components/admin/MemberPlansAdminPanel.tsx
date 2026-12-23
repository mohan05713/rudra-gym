import { Apple, Dumbbell, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/api';
import type { MemberPlanRecord } from '../../types/gym';

interface MemberOption {
  id: string;
  fullName: string;
  phone: string;
  role?: string;
}

const inputClass =
  'mt-1.5 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--color-muted)]';
const labelClass = 'block text-sm font-medium text-white';

/**
 * Staff: assign / edit / delete member workout & diet plans
 * (GET/POST/PUT/DELETE /admin/member-plans). Trainers only see and manage
 * plans they created — enforced by the backend.
 */
export function MemberPlansAdminPanel() {
  const [plans, setPlans] = useState<MemberPlanRecord[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'WORKOUT' | 'DIET'>('ALL');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [type, setType] = useState<'WORKOUT' | 'DIET'>('WORKOUT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    const [planRes, memberRes] = await Promise.all([
      apiRequest<{ plans: MemberPlanRecord[] }>('/admin/member-plans'),
      apiRequest<{ members: MemberOption[] }>('/admin/members'),
    ]);
    setPlans(planRes.plans ?? []);
    setMembers((memberRes.members ?? []).filter((m) => !m.role || m.role === 'MEMBER'));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load member plans.');
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ plans: MemberPlanRecord[] }>('/admin/member-plans'),
      apiRequest<{ members: MemberOption[] }>('/admin/members'),
    ])
      .then(([planRes, memberRes]) => {
        if (!active) return;
        setPlans(planRes.plans ?? []);
        setMembers((memberRes.members ?? []).filter((m) => !m.role || m.role === 'MEMBER'));
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load member plans.');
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
    setUserId('');
    setType('WORKOUT');
    setTitle('');
    setDescription('');
    setBody('');
    setStartDate('');
    setEndDate('');
    setIsActive(true);
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (plan: MemberPlanRecord) => {
    setEditingId(plan.id);
    setUserId(plan.userId);
    setType(plan.type);
    setTitle(plan.title);
    setDescription(plan.description ?? '');
    setBody(plan.body);
    setStartDate(plan.startDate?.slice(0, 10) ?? '');
    setEndDate(plan.endDate?.slice(0, 10) ?? '');
    setIsActive(plan.isActive);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!userId) return toast.error('Select the member this plan is for.');
    if (title.trim().length < 2) return toast.error('Give the plan a title (min 2 characters).');
    if (body.trim().length < 5) return toast.error('Write the plan details (min 5 characters).');
    if (startDate && endDate && endDate < startDate) {
      return toast.error('End date must be on or after the start date.');
    }
    setSaving(true);
    try {
      const payload = {
        userId,
        type,
        title: title.trim(),
        description: description.trim() || null,
        body: body.trim(),
        isActive,
        startDate: startDate || null,
        endDate: endDate || null,
      };
      if (editingId) {
        await apiRequest(`/admin/member-plans/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Plan updated.');
      } else {
        await apiRequest('/admin/member-plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Plan assigned. The member can see it in their dashboard.');
      }
      setFormOpen(false);
      resetForm();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan: MemberPlanRecord) => {
    if (!window.confirm(`Delete "${plan.title}" for ${plan.user?.fullName ?? 'this member'}?`)) return;
    try {
      await apiRequest(`/admin/member-plans/${plan.id}`, { method: 'DELETE' });
      toast.success('Plan deleted.');
      setPlans((prev) => prev.filter((p) => p.id !== plan.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the plan.');
    }
  };

  const visible = plans.filter((p) => typeFilter === 'ALL' || p.type === typeFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">Workout &amp; Diet Plans</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Assign plans to members; they appear in the member dashboard under Workout &amp; Diet.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex gap-1.5" role="group" aria-label="Filter by type">
            {(['ALL', 'WORKOUT', 'DIET'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTypeFilter(value)}
                aria-pressed={typeFilter === value}
                className={`btn-press min-h-10 cursor-pointer rounded-xl px-3 py-1.5 text-sm font-semibold capitalize ${
                  typeFilter === value
                    ? 'bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)]'
                    : 'border border-[var(--color-border)] text-[var(--color-muted)] hover:bg-white/5 hover:text-white'
                }`}
              >
                {value.toLowerCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Assign plan
          </button>
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-2xl border border-[var(--color-primary)]/50 bg-[var(--color-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold uppercase">
              {editingId ? 'Edit plan' : 'Assign a plan'}
            </h3>
            <button
              type="button"
              aria-label="Close plan form"
              onClick={() => setFormOpen(false)}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-member" className={labelClass}>
                Member *
              </label>
              <select
                id="mp-member"
                required
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className={inputClass}
              >
                <option value="">Select member…</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mp-type" className={labelClass}>
                Plan type *
              </label>
              <select
                id="mp-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'WORKOUT' | 'DIET')}
                className={inputClass}
              >
                <option value="WORKOUT">Workout</option>
                <option value="DIET">Diet</option>
              </select>
            </div>
            <div>
              <label htmlFor="mp-title" className={labelClass}>
                Title *
              </label>
              <input
                id="mp-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 1–4 Push/Pull/Legs"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="mp-description" className={labelClass}>
                Short description
              </label>
              <input
                id="mp-description"
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Goal / notes for the member"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="mp-start" className={labelClass}>
                Start date
              </label>
              <input
                id="mp-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="mp-end" className={labelClass}>
                End date
              </label>
              <input
                id="mp-end"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="mp-body" className={labelClass}>
              Plan details * <span className="text-xs text-[var(--color-muted)]">(one exercise / meal per line)</span>
            </label>
            <textarea
              id="mp-body"
              required
              rows={8}
              maxLength={8000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={'Day 1 — Chest & Triceps\nBench press 4×10\nIncline dumbbell press 3×12\n…'}
              className={`${inputClass} min-h-40`}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--color-muted)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Active (visible to the member)
          </label>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)] disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Assign plan'}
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
          Loading plans…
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
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
          No {typeFilter === 'ALL' ? '' : `${typeFilter.toLowerCase()} `}plans assigned yet. Use
          “Assign plan” to create the first one.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((plan) => (
            <article
              key={plan.id}
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 font-bold text-white">
                    {plan.type === 'WORKOUT' ? (
                      <Dumbbell className="h-4 w-4 text-[var(--color-secondary)]" aria-hidden="true" />
                    ) : (
                      <Apple className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    )}
                    {plan.title}
                    {!plan.isActive && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted)] uppercase">
                        Inactive
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    For <span className="font-semibold text-slate-200">{plan.user?.fullName ?? 'member'}</span>
                    {plan.createdBy?.fullName && <> · by {plan.createdBy.fullName}</>} · updated{' '}
                    <span className="tabular-nums">{plan.updatedAt.slice(0, 10)}</span>
                  </p>
                  {plan.description && (
                    <p className="mt-1 text-sm text-[var(--color-muted)]">{plan.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(plan)}
                    className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/5"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(plan)}
                    className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                  </button>
                </div>
              </div>
              <p className="mt-3 line-clamp-3 text-sm whitespace-pre-wrap text-slate-300">{plan.body}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
