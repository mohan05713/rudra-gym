import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Eye,
  EyeOff,
  GripVertical,
  History,
  Monitor,
  Rocket,
  Save,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { toast } from 'sonner';
import { useSiteConfig } from '../../context/useSiteConfig';
import { apiRequest } from '../../services/api';
import type { HomeSectionConfig, HomeSectionId, SiteConfig } from '../../types/site';

interface VersionRecord {
  id: string;
  versionNumber: number;
  note: string | null;
  createdAt: string;
  createdBy?: { fullName: string } | null;
}

const SECTION_LABELS: Record<HomeSectionId, string> = {
  hero: 'Hero Banner & Key Stats',
  highlights: 'Why Train Here (3 Pillars)',
  plansPreview: 'Membership Plans Preview (1–12 Mo)',
  coachSpotlight: 'Head Coach Ajay Spotlight',
  achievementsPreview: 'Coach Achievements Preview',
  reviewsPreview: 'Member Reviews Preview',
  ctaBanner: 'Bottom Call-to-Action Banner',
};

const APPROVED_HEADING_FONTS = [
  { label: 'Barlow Condensed (Default)', value: "'Barlow Condensed', system-ui, sans-serif" },
  { label: 'Oswald', value: "'Oswald', system-ui, sans-serif" },
  { label: 'System Sans', value: 'system-ui, -apple-system, sans-serif' },
];

function SortableSectionRow({
  section,
  onToggle,
}: {
  section: HomeSectionConfig;
  onToggle: (id: HomeSectionId) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: section.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5"
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${SECTION_LABELS[section.id]}`}
          className="cursor-grab text-[var(--color-muted)] hover:text-white active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="text-sm font-medium text-white">{SECTION_LABELS[section.id]}</span>
      </div>
      <button
        type="button"
        onClick={() => onToggle(section.id)}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
          section.enabled
            ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
            : 'bg-white/5 text-[var(--color-muted)]'
        }`}
      >
        {section.enabled ? (
          <>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Visible
          </>
        ) : (
          <>
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hidden
          </>
        )}
      </button>
    </div>
  );
}

export function WebsiteCustomizerPanel() {
  const { config, setConfig } = useSiteConfig();
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [versions, setVersions] = useState<VersionRecord[]>([]);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [publishNote, setPublishNote] = useState('');
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const loadState = useCallback(async () => {
    try {
      const res = await apiRequest<{
        draft: { configJson: Partial<SiteConfig> } | null;
        versions: VersionRecord[];
      }>('/admin/website/state');
      if (res.draft?.configJson) {
        setDraft((prev) => ({
          ...prev,
          ...res.draft!.configJson,
          theme: { ...prev.theme, ...(res.draft!.configJson.theme ?? {}) },
          contact: { ...prev.contact, ...(res.draft!.configJson.contact ?? {}) },
          hero: { ...prev.hero, ...(res.draft!.configJson.hero ?? {}) },
          about: { ...prev.about, ...(res.draft!.configJson.about ?? {}) },
        }));
      }
      setVersions(res.versions ?? []);
    } catch {
      // Keep local draft state if offline
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((prev) => {
      const sorted = [...prev.homeSections].sort((a, b) => a.order - b.order);
      const oldIndex = sorted.findIndex((s) => s.id === active.id);
      const newIndex = sorted.findIndex((s) => s.id === over.id);
      const reordered = arrayMove(sorted, oldIndex, newIndex).map((s, idx) => ({
        ...s,
        order: idx + 1,
      }));
      return { ...prev, homeSections: reordered };
    });
  };

  const toggleSection = (id: HomeSectionId) => {
    setDraft((prev) => ({
      ...prev,
      homeSections: prev.homeSections.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    }));
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await apiRequest('/admin/website/draft', {
        method: 'PUT',
        body: JSON.stringify({ configJson: draft }),
      });
      toast.success('Draft saved in database.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      await apiRequest('/admin/website/draft', {
        method: 'PUT',
        body: JSON.stringify({ configJson: draft }),
      });
      await apiRequest('/admin/website/publish', {
        method: 'POST',
        body: JSON.stringify({ note: publishNote.trim() || undefined }),
      });
      setConfig(draft);
      setPublishNote('');
      toast.success('Website changes published live!');
      loadState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Publish failed (Super Admin required).');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (id: string, versionNumber: number) => {
    try {
      await apiRequest(`/admin/website/versions/${id}/restore`, { method: 'POST' });
      toast.success(`Version #${versionNumber} restored to Draft.`);
      loadState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to restore version.');
    }
  };

  const handleHeroImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'website');
    try {
      const res = await apiRequest<{ url: string }>('/admin/upload', {
        method: 'POST',
        body: formData,
      });
      setDraft((prev) => ({ ...prev, hero: { ...prev.hero, heroImageUrl: res.url } }));
      toast.success('Hero image uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const orderedSections = [...draft.homeSections].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">
            Super Admin Website Customizer
          </h2>
          <p className="text-xs text-[var(--color-muted)]">
            Drag-and-drop section builder + dynamic theme &amp; content panel. Publish is enforced
            strictly for Super Admin on the backend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Draft
          </button>
          <input
            type="text"
            value={publishNote}
            onChange={(e) => setPublishNote(e.target.value)}
            placeholder="Publish note (opt)"
            className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
          />
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-slate-950"
          >
            <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
            Publish Live
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Controls & Visual Builder */}
        <div className="space-y-5 xl:col-span-6">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h3 className="font-display text-xl font-bold uppercase">
              1. Visual Drag-and-Drop Section Builder
            </h3>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Drag handles to reorder homepage sections or toggle visibility.
            </p>
            <div className="mt-4 space-y-2">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext
                  items={orderedSections.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {orderedSections.map((section) => (
                    <SortableSectionRow
                      key={section.id}
                      section={section}
                      onToggle={toggleSection}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h3 className="font-display text-xl font-bold uppercase">
              2. Brand, Colors &amp; Typography
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[var(--color-muted)] uppercase">Website Name</label>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-muted)] uppercase">Logo Text</label>
                <input
                  type="text"
                  value={draft.logoText}
                  onChange={(e) => setDraft((p) => ({ ...p, logoText: e.target.value }))}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-muted)] uppercase">Primary Color</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.theme.primary}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, theme: { ...p.theme, primary: e.target.value } }))
                    }
                    className="h-10 w-12 cursor-pointer rounded-lg border border-[var(--color-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={draft.theme.primary}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, theme: { ...p.theme, primary: e.target.value } }))
                    }
                    className="min-h-10 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[var(--color-muted)] uppercase">Heading Font</label>
                <select
                  value={draft.theme.headingFont}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, theme: { ...p.theme, headingFont: e.target.value } }))
                  }
                  className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                >
                  {APPROVED_HEADING_FONTS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h3 className="font-display text-xl font-bold uppercase">3. Hero &amp; Contact Copy</h3>
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase">Hero Headline</label>
              <input
                type="text"
                value={draft.hero.headline}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, hero: { ...p.hero, headline: e.target.value } }))
                }
                className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase">Hero Subheadline</label>
              <textarea
                rows={2}
                value={draft.hero.subheadline}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, hero: { ...p.hero, subheadline: e.target.value } }))
                }
                className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white"
              />
            </div>
            <label className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-xs font-semibold text-white">
              <Upload className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Upload Hero Background Image (S3)</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleHeroImageUpload} />
            </label>
            <div>
              <label className="block text-xs text-[var(--color-muted)] uppercase">Gym Address</label>
              <input
                type="text"
                value={draft.contact.address}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, contact: { ...p.contact, address: e.target.value } }))
                }
                className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <h3 className="font-display text-xl font-bold uppercase">Previous Published Versions</h3>
            </div>
            <div className="mt-3 space-y-2">
              {versions.length === 0 ? (
                <p className="text-xs text-[var(--color-muted)]">
                  Published versions will appear here for one-click rollback.
                </p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">v{v.versionNumber}</span>{' '}
                      <span className="text-[var(--color-muted)]">{v.note ?? ''}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(v.id, v.versionNumber)}
                      className="cursor-pointer rounded-lg border border-[var(--color-border)] px-2.5 py-1 font-semibold text-[var(--color-primary)]"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Desktop / Mobile Live Preview */}
        <div className="xl:col-span-6">
          <div className="sticky top-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--color-muted)] uppercase">
                Live Preview
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    previewDevice === 'desktop'
                      ? 'bg-[var(--color-primary)] text-slate-950'
                      : 'bg-[var(--color-bg)] text-[var(--color-muted)]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    previewDevice === 'mobile'
                      ? 'bg-[var(--color-primary)] text-slate-950'
                      : 'bg-[var(--color-bg)] text-[var(--color-muted)]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Mobile
                </button>
              </div>
            </div>

            <div
              className={`mx-auto overflow-hidden rounded-xl border border-[var(--color-border)] transition-all duration-200 ${
                previewDevice === 'mobile' ? 'max-w-[360px]' : 'w-full'
              }`}
              style={{ backgroundColor: draft.theme.background }}
            >
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <span
                  className="text-sm font-bold tracking-tight uppercase"
                  style={{ fontFamily: draft.theme.headingFont, color: draft.theme.text }}
                >
                  {draft.logoText}
                </span>
                <span
                  className="rounded-md px-2.5 py-1 text-[10px] font-bold text-slate-950"
                  style={{ backgroundColor: draft.theme.primary }}
                >
                  Join Now
                </span>
              </div>

              <div className="space-y-2 p-4">
                {orderedSections
                  .filter((s) => s.enabled)
                  .map((s) =>
                    s.id === 'hero' ? (
                      <div
                        key={s.id}
                        className="relative overflow-hidden rounded-xl border border-white/10 p-5"
                      >
                        <img
                          src={draft.hero.heroImageUrl}
                          alt="Hero preview"
                          className="absolute inset-0 h-full w-full object-cover opacity-35"
                        />
                        <div className="relative space-y-2">
                          <h4
                            className="text-2xl font-extrabold uppercase"
                            style={{ fontFamily: draft.theme.headingFont, color: draft.theme.text }}
                          >
                            {draft.hero.headline}
                          </h4>
                          <p className="text-xs text-slate-300">{draft.hero.subheadline}</p>
                          <span
                            className="inline-block rounded-lg px-3 py-1.5 text-[11px] font-bold text-slate-950"
                            style={{ backgroundColor: draft.theme.primary }}
                          >
                            {draft.hero.primaryCtaLabel}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={s.id}
                        className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300"
                      >
                        {SECTION_LABELS[s.id]}
                      </div>
                    ),
                  )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
