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
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Image as ImageIcon,
  LayoutList,
  Monitor,
  Palette,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { toast } from 'sonner';
import { mergeSiteConfig } from '../../context/SiteConfigContext';
import { useSiteConfig } from '../../context/useSiteConfig';
import { defaultSiteConfig } from '../../data/siteConfig';
import { apiRequest } from '../../services/api';
import type {
  HomeLineStyles,
  HomeSectionConfig,
  HomeSectionId,
  LineTextStyle,
  SiteConfig,
  ThemeTokens,
} from '../../types/site';

interface VersionRecord {
  id: string;
  versionNumber: number;
  note: string | null;
  createdAt: string;
  createdBy?: { fullName: string } | null;
}

type BuilderTab =
  | 'sections'
  | 'theme'
  | 'motion'
  | 'branding'
  | 'home'
  | 'offers'
  | 'policies'
  | 'navFooter'
  | 'aboutContact'
  | 'versions';

const SECTION_LABELS: Record<HomeSectionId, string> = {
  hero: 'Hero Banner & Key Stats',
  highlights: 'Why Train Here (Pillars)',
  plansPreview: 'Membership Plans Preview (1–12 Mo)',
  coachSpotlight: 'Head Coach Spotlight',
  achievementsPreview: 'Coach Achievements Preview',
  reviewsPreview: 'Member Reviews Preview',
  ctaBanner: 'Bottom Call-to-Action Banner',
};

const APPROVED_HEADING_FONTS = [
  { label: 'Barlow Condensed', value: "'Barlow Condensed', system-ui, -apple-system, sans-serif" },
  { label: 'Oswald', value: "'Oswald', system-ui, -apple-system, sans-serif" },
  { label: 'Rajdhani', value: "'Rajdhani', system-ui, -apple-system, sans-serif" },
  { label: 'Space Grotesk', value: "'Space Grotesk', system-ui, -apple-system, sans-serif" },
  { label: 'System Sans', value: 'system-ui, -apple-system, sans-serif' },
];

const APPROVED_BODY_FONTS = [
  { label: 'Barlow', value: "'Barlow', system-ui, -apple-system, sans-serif" },
  { label: 'Inter', value: "'Inter', system-ui, -apple-system, sans-serif" },
  { label: 'DM Sans', value: "'DM Sans', system-ui, -apple-system, sans-serif" },
  { label: 'System Sans', value: 'system-ui, -apple-system, sans-serif' },
];

const THEME_PRESETS: { name: string; patch: Partial<ThemeTokens> }[] = [
  {
    name: 'Blue & Black (Default)',
    patch: {
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      onPrimary: '#FFFFFF',
      secondary: '#60A5FA',
      accent: '#38BDF8',
      background: '#05070B',
      surface: '#0B101A',
      surfaceElevated: '#111827',
    },
  },
  {
    name: 'Electric Cyan & Obsidian',
    patch: {
      primary: '#06B6D4',
      primaryHover: '#0891B2',
      onPrimary: '#041219',
      secondary: '#22D3EE',
      accent: '#3B82F6',
      background: '#030712',
      surface: '#0A1220',
      surfaceElevated: '#111C30',
    },
  },
  {
    name: 'Royal Indigo & Jet Black',
    patch: {
      primary: '#4F46E5',
      primaryHover: '#4338CA',
      onPrimary: '#FFFFFF',
      secondary: '#818CF8',
      accent: '#38BDF8',
      background: '#04040A',
      surface: '#0C0E1D',
      surfaceElevated: '#14172E',
    },
  },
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
            ? 'bg-[var(--color-primary)]/20 text-[var(--color-secondary)]'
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

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="color"
          value={value.startsWith('#') ? value : '#2563EB'}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-[var(--color-border)] bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-9 min-w-0 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 text-xs text-white"
        />
      </div>
    </div>
  );
}

const ALL_LINE_FONTS = [
  { label: 'Default Font', value: '' },
  { label: 'Barlow Condensed', value: "'Barlow Condensed', system-ui, sans-serif" },
  { label: 'Oswald', value: "'Oswald', system-ui, sans-serif" },
  { label: 'Rajdhani', value: "'Rajdhani', system-ui, sans-serif" },
  { label: 'Space Grotesk', value: "'Space Grotesk', system-ui, sans-serif" },
  { label: 'Barlow', value: "'Barlow', system-ui, sans-serif" },
  { label: 'Inter', value: "'Inter', system-ui, sans-serif" },
  { label: 'DM Sans', value: "'DM Sans', system-ui, sans-serif" },
];

function LineStyleRow({
  value,
  onChange,
}: {
  value?: LineTextStyle;
  onChange: (next: LineTextStyle) => void;
}) {
  const current = value ?? {};
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/60 px-2.5 py-1.5">
      <span className="text-[10px] font-semibold tracking-wider text-[var(--color-muted)] uppercase">
        Line Style:
      </span>
      <input
        type="color"
        aria-label="Line color"
        value={current.color && current.color.startsWith('#') ? current.color : '#60A5FA'}
        onChange={(e) => onChange({ ...current, color: e.target.value })}
        className="h-6 w-8 cursor-pointer rounded border border-[var(--color-border)] bg-transparent"
      />
      <select
        aria-label="Line font"
        value={current.fontFamily ?? ''}
        onChange={(e) => onChange({ ...current, fontFamily: e.target.value || undefined })}
        className="min-h-7 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[11px] text-white"
      >
        {ALL_LINE_FONTS.map((f) => (
          <option key={f.label} value={f.value}>{f.label}</option>
        ))}
      </select>
      <input
        type="number"
        min={10}
        max={96}
        aria-label="Line font size px"
        value={current.fontSizePx ?? ''}
        onChange={(e) =>
          onChange({
            ...current,
            fontSizePx: e.target.value ? Number(e.target.value) : undefined,
          })
        }
        placeholder="px"
        className="tabular-nums min-h-7 w-16 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[11px] text-white"
      />
      {(current.color || current.fontFamily || current.fontSizePx) && (
        <button
          type="button"
          onClick={() => onChange({})}
          className="cursor-pointer text-[10px] text-[var(--color-secondary)] hover:underline"
        >
          Reset
        </button>
      )}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  multiline = false,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  multiline?: boolean;
  rows?: number;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
        {label}
      </label>
      {multiline ? (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
        />
      )}
    </div>
  );
}

export function WebsiteCustomizerPanel() {
  const { config, setConfig } = useSiteConfig();
  const [draft, setDraft] = useState<SiteConfig>(() => mergeSiteConfig(defaultSiteConfig, config));
  const [activeTab, setActiveTab] = useState<BuilderTab>('sections');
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
        setDraft((prev) => mergeSiteConfig(prev, res.draft!.configJson));
      }
      setVersions(res.versions ?? []);
    } catch {
      // Keep current draft state if backend unreachable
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

  const handleUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    onUrl: (url: string) => void,
  ) => {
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
      onUrl(res.url);
      toast.success('Image uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleApplyLivePreview = () => {
    setConfig(draft);
    toast.success('Preview applied locally in this browser tab. Click Publish Live to save for everyone!');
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
      toast.success('Full website changes published live!');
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

  const moveNavItem = (index: number, delta: -1 | 1) => {
    setDraft((prev) => {
      const next = [...prev.navigation];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, navigation: next };
    });
  };

  const orderedSections = [...draft.homeSections].sort((a, b) => a.order - b.order);

  const builderTabs: { id: BuilderTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'sections', label: 'Sections', icon: LayoutList },
    { id: 'theme', label: 'Colors & Fonts', icon: Palette },
    { id: 'motion', label: 'Animations', icon: Sparkles },
    { id: 'branding', label: 'Logo & Brand', icon: ImageIcon },
    { id: 'home', label: 'Home Line-by-Line', icon: Type },
    { id: 'offers', label: 'Offers', icon: Sparkles },
    { id: 'policies', label: 'Policies', icon: Type },
    { id: 'navFooter', label: 'Nav & Footer', icon: LayoutList },
    { id: 'aboutContact', label: 'About & Contact', icon: ImageIcon },
    { id: 'versions', label: 'Versions', icon: History },
  ];

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">
            Full Website Builder (Line-by-Line Editor)
          </h2>
          <p className="text-xs text-[var(--color-muted)]">
            Edit every color, font, animation, logo, gym name, wording, button, image, section
            order, navigation &amp; footer top to bottom. Only Super Admin can publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleApplyLivePreview}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview on Site
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save Draft
          </button>
          <input
            type="text"
            value={publishNote}
            onChange={(e) => setPublishNote(e.target.value)}
            placeholder="Publish note (opt)"
            className="min-h-10 w-36 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
          />
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
          >
            <Rocket className="h-3.5 w-3.5" aria-hidden="true" /> Publish Live
          </button>
        </div>
      </div>

      {/* Editor Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
        {builderTabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`btn-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === t.id
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                  : 'text-[var(--color-muted)] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Active Editor Panel */}
        <div className="space-y-4 xl:col-span-7">
          {activeTab === 'sections' && (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-display text-xl font-bold uppercase">
                Drag-and-Drop Homepage Section Order
              </h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Drag handles to reorder every section top-to-bottom, or toggle visibility.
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
          )}

          {activeTab === 'theme' && (
            <div className="space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold uppercase">
                  Full Color Palette &amp; Typography
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({ ...p, theme: { ...defaultSiteConfig.theme } }))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Blue &amp; Black
                </button>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold text-[var(--color-muted)] uppercase">
                  One-Click Color Presets
                </p>
                <div className="flex flex-wrap gap-2">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({ ...p, theme: { ...p.theme, ...preset.patch } }))
                      }
                      className="btn-press inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: preset.patch.primary }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <ColorField label="Primary (Buttons)" value={draft.theme.primary} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, primary: v } }))} />
                <ColorField label="Primary Hover" value={draft.theme.primaryHover} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, primaryHover: v } }))} />
                <ColorField label="Button Text Color" value={draft.theme.onPrimary} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, onPrimary: v } }))} />
                <ColorField label="Secondary Highlight" value={draft.theme.secondary} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, secondary: v } }))} />
                <ColorField label="Accent Color" value={draft.theme.accent} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, accent: v } }))} />
                <ColorField label="Page Background" value={draft.theme.background} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, background: v } }))} />
                <ColorField label="Card Surface" value={draft.theme.surface} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, surface: v } }))} />
                <ColorField label="Elevated Surface" value={draft.theme.surfaceElevated} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, surfaceElevated: v } }))} />
                <ColorField label="Main Text" value={draft.theme.text} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, text: v } }))} />
                <ColorField label="Muted Text" value={draft.theme.muted} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, muted: v } }))} />
                <ColorField label="Border Color" value={draft.theme.border} onChange={(v) => setDraft((p) => ({ ...p, theme: { ...p.theme, border: v } }))} />
              </div>

              <div className="grid gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Heading Font
                  </label>
                  <select
                    value={draft.theme.headingFont}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, theme: { ...p.theme, headingFont: e.target.value } }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  >
                    {APPROVED_HEADING_FONTS.map((f) => (
                      <option key={f.label} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Body Font
                  </label>
                  <select
                    value={draft.theme.bodyFont}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, theme: { ...p.theme, bodyFont: e.target.value } }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  >
                    {APPROVED_BODY_FONTS.map((f) => (
                      <option key={f.label} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Base Text Size ({draft.theme.baseFontSize}px)
                  </label>
                  <input
                    type="range"
                    min={14}
                    max={18}
                    value={draft.theme.baseFontSize}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        theme: { ...p.theme, baseFontSize: Number(e.target.value) },
                      }))
                    }
                    className="mt-2 w-full accent-[var(--color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Heading Letter Spacing
                  </label>
                  <select
                    value={draft.theme.headingTracking}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        theme: { ...p.theme, headingTracking: e.target.value },
                      }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  >
                    <option value="-0.04em">Tight (-0.04em)</option>
                    <option value="-0.02em">Default Athletic (-0.02em)</option>
                    <option value="0em">Normal (0em)</option>
                    <option value="0.03em">Wide (0.03em)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'motion' && (
            <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-display text-xl font-bold uppercase">
                Animation &amp; Motion Controls
              </h3>
              <p className="text-xs text-[var(--color-muted)]">
                Control entrance style, speed, hover lift, smooth scrolling, and press feedback.
                Users with OS Reduced Motion enabled remain automatically protected.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm">
                  <span>Enable Site Animations</span>
                  <input
                    type="checkbox"
                    checked={draft.motion.enabled}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, motion: { ...p.motion, enabled: e.target.checked } }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm">
                  <span>Card Hover Lift</span>
                  <input
                    type="checkbox"
                    checked={draft.motion.hoverLift}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, motion: { ...p.motion, hoverLift: e.target.checked } }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm">
                  <span>Button Press Scale</span>
                  <input
                    type="checkbox"
                    checked={draft.motion.pressFeedback}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        motion: { ...p.motion, pressFeedback: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm">
                  <span>Smooth Scroll</span>
                  <input
                    type="checkbox"
                    checked={draft.motion.smoothScroll}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        motion: { ...p.motion, smoothScroll: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Animation Speed
                  </label>
                  <select
                    value={draft.motion.speed}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        motion: { ...p.motion, speed: e.target.value as SiteConfig['motion']['speed'] },
                      }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  >
                    <option value="fast">Fast (160ms — crisp)</option>
                    <option value="normal">Normal (280ms — balanced)</option>
                    <option value="relaxed">Relaxed (420ms — smooth)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                    Entrance Style
                  </label>
                  <select
                    value={draft.motion.entrance}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        motion: {
                          ...p.motion,
                          entrance: e.target.value as SiteConfig['motion']['entrance'],
                        },
                      }))
                    }
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  >
                    <option value="fade-up">Fade + Subtle Slide Up</option>
                    <option value="fade">Fade Only</option>
                    <option value="scale">Subtle Scale In</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'branding' && (
            <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-display text-xl font-bold uppercase">
                Gym Name, Logo, Favicon &amp; Header Buttons
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Website / Gym Name" value={draft.brandName} onChange={(v) => setDraft((p) => ({ ...p, brandName: v }))} />
                <TextField label="Logo Text" value={draft.logoText} onChange={(v) => setDraft((p) => ({ ...p, logoText: v }))} />
                <TextField label="Logo Subtext (under logo)" value={draft.logoSubtext} onChange={(v) => setDraft((p) => ({ ...p, logoSubtext: v }))} />
                <TextField label="Header Login Button" value={draft.navLoginLabel} onChange={(v) => setDraft((p) => ({ ...p, navLoginLabel: v }))} />
                <TextField label="Header Join Button" value={draft.navJoinLabel} onChange={(v) => setDraft((p) => ({ ...p, navJoinLabel: v }))} />
                <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs text-white">
                  <input
                    type="checkbox"
                    checked={draft.showNavPhone}
                    onChange={(e) => setDraft((p) => ({ ...p, showNavPhone: e.target.checked }))}
                    className="accent-[var(--color-primary)]"
                  />
                  Show phone button in header bar
                </label>
              </div>
              <TextField label="Brand Tagline (Browser Tab & Footer)" value={draft.tagline} onChange={(v) => setDraft((p) => ({ ...p, tagline: v }))} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <TextField
                    label="Logo Image URL (optional)"
                    value={draft.logoImageUrl ?? ''}
                    onChange={(v) => setDraft((p) => ({ ...p, logoImageUrl: v }))}
                  />
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-white">
                    <Upload className="h-3.5 w-3.5 text-[var(--color-secondary)]" /> Upload Logo Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUpload(e, (url) => setDraft((p) => ({ ...p, logoImageUrl: url })))}
                    />
                  </label>
                </div>
                <div>
                  <TextField
                    label="Favicon URL"
                    value={draft.faviconUrl ?? ''}
                    onChange={(v) => setDraft((p) => ({ ...p, faviconUrl: v }))}
                  />
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-white">
                    <Upload className="h-3.5 w-3.5 text-[var(--color-secondary)]" /> Upload Favicon
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUpload(e, (url) => setDraft((p) => ({ ...p, faviconUrl: url })))}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'home' && (
            <div className="space-y-5">
              {/* Hero */}
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Hero Section (Per-Line Color, Font &amp; Size)</h3>
                <div>
                  <TextField label="Eyebrow Badge" value={draft.hero.eyebrow} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, eyebrow: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.heroEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroEyebrow: st } as HomeLineStyles }))} />
                </div>
                <div>
                  <TextField label="Main Headline (H1)" value={draft.hero.headline} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, headline: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.heroHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroHeadline: st } as HomeLineStyles }))} />
                </div>
                <div>
                  <TextField label="Subheadline" multiline value={draft.hero.subheadline} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, subheadline: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.heroSubheadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroSubheadline: st } as HomeLineStyles }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Primary Button Text" value={draft.hero.primaryCtaLabel} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, primaryCtaLabel: v } }))} />
                  <TextField label="Primary Button Link" value={draft.hero.primaryCtaPath} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, primaryCtaPath: v } }))} />
                  <ColorField label="Primary Button Bg" value={draft.lineStyles?.heroPrimaryBtnBg ?? draft.theme.primary} onChange={(v) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroPrimaryBtnBg: v } }))} />
                  <ColorField label="Primary Button Text" value={draft.lineStyles?.heroPrimaryBtnText ?? draft.theme.onPrimary} onChange={(v) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroPrimaryBtnText: v } }))} />
                  <TextField label="Secondary Button Text" value={draft.hero.secondaryCtaLabel} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, secondaryCtaLabel: v } }))} />
                  <TextField label="Secondary Button Link" value={draft.hero.secondaryCtaPath} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, secondaryCtaPath: v } }))} />
                  <ColorField label="Secondary Button Bg" value={draft.lineStyles?.heroSecondaryBtnBg ?? '#111827'} onChange={(v) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroSecondaryBtnBg: v } }))} />
                  <ColorField label="Secondary Button Text" value={draft.lineStyles?.heroSecondaryBtnText ?? draft.theme.text} onChange={(v) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), heroSecondaryBtnText: v } }))} />
                </div>
                <TextField label="Hero Background Image URL" value={draft.hero.heroImageUrl} onChange={(v) => setDraft((p) => ({ ...p, hero: { ...p.hero, heroImageUrl: v } }))} />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5 text-[var(--color-secondary)]" /> Upload Hero Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e, (url) => setDraft((p) => ({ ...p, hero: { ...p.hero, heroImageUrl: url } })))}
                  />
                </label>

                <div className="border-t border-[var(--color-border)] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-white uppercase">Hero Stat Boxes</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          hero: { ...p.hero, stats: [...p.hero.stats, { label: 'New Stat', value: '' }] },
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-primary)]/20 px-2.5 py-1 text-xs font-semibold text-[var(--color-secondary)]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Stat
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {draft.hero.stats.map((st, idx) => (
                      <div key={idx} className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2">
                        <input
                          type="text"
                          value={st.label}
                          onChange={(e) =>
                            setDraft((p) => {
                              const next = [...p.hero.stats];
                              next[idx] = { ...next[idx], label: e.target.value };
                              return { ...p, hero: { ...p.hero, stats: next } };
                            })
                          }
                          placeholder="Label"
                          className="rounded-lg border border-[var(--color-border)] bg-transparent px-2 py-1 text-xs text-[var(--color-muted)]"
                        />
                        <input
                          type="text"
                          value={st.value}
                          onChange={(e) =>
                            setDraft((p) => {
                              const next = [...p.hero.stats];
                              next[idx] = { ...next[idx], value: e.target.value };
                              return { ...p, hero: { ...p.hero, stats: next } };
                            })
                          }
                          placeholder="Value"
                          className="rounded-lg border border-[var(--color-border)] bg-transparent px-2 py-1 text-xs font-semibold text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              hero: { ...p.hero, stats: p.hero.stats.filter((_, i) => i !== idx) },
                            }))
                          }
                          className="col-span-2 cursor-pointer justify-self-end text-[11px] text-red-400 hover:underline"
                        >
                          Remove stat
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Highlights / Pillars */}
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold uppercase">Highlights / Pillars</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          pillars: [...p.about.pillars, { title: 'New Pillar', description: 'Describe this strength or benefit.' }],
                        },
                      }))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-primary)]/20 px-2.5 py-1 text-xs font-semibold text-[var(--color-secondary)]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Card
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <TextField label="Eyebrow" value={draft.homeCopy.highlightsEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, highlightsEyebrow: v } }))} />
                    <LineStyleRow value={draft.lineStyles?.highlightsEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), highlightsEyebrow: st } }))} />
                  </div>
                  <div>
                    <TextField label="Headline" value={draft.homeCopy.highlightsHeadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, highlightsHeadline: v } }))} />
                    <LineStyleRow value={draft.lineStyles?.highlightsHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), highlightsHeadline: st } }))} />
                  </div>
                  <TextField label="Link Label" value={draft.homeCopy.highlightsLinkLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, highlightsLinkLabel: v } }))} />
                </div>
                {draft.about.pillars.map((pillar, idx) => (
                  <div key={idx} className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--color-secondary)] uppercase">Pillar #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            about: {
                              ...p.about,
                              pillars: p.about.pillars.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="cursor-pointer text-red-400"
                        aria-label="Remove pillar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <TextField
                      label="Title"
                      value={pillar.title}
                      onChange={(v) =>
                        setDraft((p) => {
                          const next = [...p.about.pillars];
                          next[idx] = { ...next[idx], title: v };
                          return { ...p, about: { ...p.about, pillars: next } };
                        })
                      }
                    />
                    <TextField
                      label="Description"
                      multiline
                      value={pillar.description}
                      onChange={(v) =>
                        setDraft((p) => {
                          const next = [...p.about.pillars];
                          next[idx] = { ...next[idx], description: v };
                          return { ...p, about: { ...p.about, pillars: next } };
                        })
                      }
                    />
                  </div>
                ))}
              </div>

              {/* Plans, Coach, Achievements, Reviews, CTA Copy */}
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Plans Preview Copy</h3>
                <div className="space-y-3">
                  <div>
                    <TextField label="Eyebrow" value={draft.homeCopy.plansEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, plansEyebrow: v } }))} />
                    <LineStyleRow value={draft.lineStyles?.plansEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), plansEyebrow: st } }))} />
                  </div>
                  <div>
                    <TextField label="Headline" value={draft.homeCopy.plansHeadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, plansHeadline: v } }))} />
                    <LineStyleRow value={draft.lineStyles?.plansHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), plansHeadline: st } }))} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label="Top Button" value={draft.homeCopy.plansCtaLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, plansCtaLabel: v } }))} />
                    <TextField label="Card Button" value={draft.homeCopy.plansCardButtonLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, plansCardButtonLabel: v } }))} />
                  </div>
                  <div>
                    <TextField label="Subheadline" multiline value={draft.homeCopy.plansSubheadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, plansSubheadline: v } }))} />
                    <LineStyleRow value={draft.lineStyles?.plansSubheadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), plansSubheadline: st } }))} />
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Coach, Achievements &amp; Reviews Copy</h3>
                <div>
                  <TextField label="Coach Eyebrow" value={draft.homeCopy.coachEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, coachEyebrow: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.coachEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), coachEyebrow: st } }))} />
                </div>
                <div>
                  <TextField label="Coach Headline Prefix" value={draft.homeCopy.coachHeadlinePrefix} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, coachHeadlinePrefix: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.coachHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), coachHeadline: st } }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Coach Button 1" value={draft.homeCopy.coachPrimaryCta} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, coachPrimaryCta: v } }))} />
                  <TextField label="Coach Button 2" value={draft.homeCopy.coachSecondaryCta} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, coachSecondaryCta: v } }))} />
                </div>
                <div>
                  <TextField label="Achievements Eyebrow" value={draft.homeCopy.achievementsEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, achievementsEyebrow: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.achievementsEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), achievementsEyebrow: st } }))} />
                </div>
                <div>
                  <TextField label="Achievements Headline" value={draft.homeCopy.achievementsHeadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, achievementsHeadline: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.achievementsHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), achievementsHeadline: st } }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Achievements Link Label" value={draft.homeCopy.achievementsLinkLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, achievementsLinkLabel: v } }))} />
                  <TextField label="Achievements Empty Title" value={draft.homeCopy.achievementsEmptyTitle} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, achievementsEmptyTitle: v } }))} />
                </div>
                <TextField label="Achievements Empty Message" multiline value={draft.homeCopy.achievementsEmptyText} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, achievementsEmptyText: v } }))} />
                <div>
                  <TextField label="Reviews Eyebrow" value={draft.homeCopy.reviewsEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, reviewsEyebrow: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.reviewsEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), reviewsEyebrow: st } }))} />
                </div>
                <div>
                  <TextField label="Reviews Headline" value={draft.homeCopy.reviewsHeadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, reviewsHeadline: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.reviewsHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), reviewsHeadline: st } }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Reviews Link Label" value={draft.homeCopy.reviewsLinkLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, reviewsLinkLabel: v } }))} />
                  <TextField label="Reviews Empty Title" value={draft.homeCopy.reviewsEmptyTitle} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, reviewsEmptyTitle: v } }))} />
                </div>
                <TextField label="Reviews Empty Message" multiline value={draft.homeCopy.reviewsEmptyText} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, reviewsEmptyText: v } }))} />
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Bottom Call-to-Action Banner</h3>
                <div>
                  <TextField label="CTA Eyebrow" value={draft.homeCopy.ctaEyebrow} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, ctaEyebrow: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.ctaEyebrow} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), ctaEyebrow: st } }))} />
                </div>
                <div>
                  <TextField label="CTA Headline" value={draft.homeCopy.ctaHeadline} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, ctaHeadline: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.ctaHeadline} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), ctaHeadline: st } }))} />
                </div>
                <div>
                  <TextField label="CTA Subtext / Location Line" multiline value={draft.homeCopy.ctaSubtext} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, ctaSubtext: v } }))} />
                  <LineStyleRow value={draft.lineStyles?.ctaSubtext} onChange={(st) => setDraft((p) => ({ ...p, lineStyles: { ...(p.lineStyles ?? {}), ctaSubtext: st } }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Call Button Prefix" value={draft.homeCopy.ctaCallPrefix} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, ctaCallPrefix: v } }))} />
                  <TextField label="Register Button Text" value={draft.homeCopy.ctaRegisterLabel} onChange={(v) => setDraft((p) => ({ ...p, homeCopy: { ...p.homeCopy, ctaRegisterLabel: v } }))} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'offers' && (
            <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold uppercase">Offers &amp; Promotions</h3>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Shown on the Plans page while active and inside the valid dates. Expired or
                    hidden offers disappear automatically. Publish to make changes live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      offers: [
                        ...(p.offers ?? []),
                        {
                          id: `offer-${Date.now()}`,
                          title: 'New Offer',
                          description: '',
                          badge: '',
                          ctaLabel: 'Claim Offer',
                          ctaPath: '/register',
                          active: true,
                          validFrom: '',
                          validUntil: '',
                          displayOrder: (p.offers?.length ?? 0) + 1,
                        },
                      ],
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-primary)]/20 px-2.5 py-1 text-xs font-semibold text-[var(--color-secondary)]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Offer
                </button>
              </div>
              {(draft.offers ?? []).length === 0 && (
                <p className="text-xs text-[var(--color-muted)]">
                  No offers yet. Add one — for example a festival discount or a free personal-training
                  session with annual plans.
                </p>
              )}
              {(draft.offers ?? []).map((offer, idx) => {
                const update = (patch: Partial<typeof offer>) =>
                  setDraft((p) => {
                    const next = [...(p.offers ?? [])];
                    next[idx] = { ...next[idx], ...patch };
                    return { ...p, offers: next };
                  });
                return (
                  <div key={offer.id} className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--color-secondary)] uppercase">
                        Offer #{idx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-white">
                          <input
                            type="checkbox"
                            checked={offer.active}
                            onChange={(e) => update({ active: e.target.checked })}
                            className="accent-[var(--color-primary)]"
                          />
                          Active
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              offers: (p.offers ?? []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="cursor-pointer text-red-400"
                          aria-label="Remove offer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Offer Title" value={offer.title} onChange={(v) => update({ title: v })} />
                      <TextField label="Badge (e.g. 20% OFF)" value={offer.badge} onChange={(v) => update({ badge: v })} />
                    </div>
                    <TextField label="Description" multiline value={offer.description} onChange={(v) => update({ description: v })} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Button Label" value={offer.ctaLabel} onChange={(v) => update({ ctaLabel: v })} />
                      <TextField label="Button Link (e.g. /register or https://…)" value={offer.ctaPath} onChange={(v) => update({ ctaPath: v })} />
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                          Valid From (optional)
                        </label>
                        <input
                          type="date"
                          value={offer.validFrom}
                          onChange={(e) => update({ validFrom: e.target.value })}
                          className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--color-muted)] uppercase">
                          Valid Until (optional)
                        </label>
                        <input
                          type="date"
                          value={offer.validUntil}
                          onChange={(e) => update({ validUntil: e.target.value })}
                          className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">
                  Terms, Privacy &amp; Refund Policies
                </h3>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Published at /terms, /privacy and /refund and linked from the footer and the
                  registration form. Plain text only — leave a blank line between paragraphs.
                  Review the starter text against the gym&apos;s actual rules, then Publish Live.
                </p>
              </div>
              {(
                [
                  ['terms', 'Terms & Conditions (/terms)'],
                  ['privacy', 'Privacy Policy (/privacy)'],
                  ['refund', 'Refund & Cancellation (/refund)'],
                ] as const
              ).map(([kind, label]) => (
                <div
                  key={kind}
                  className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                >
                  <h4 className="font-display text-lg font-bold uppercase">{label}</h4>
                  <TextField
                    label="Page Title"
                    value={draft.policies[kind].title}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        policies: { ...p.policies, [kind]: { ...p.policies[kind], title: v } },
                      }))
                    }
                  />
                  <TextField
                    label="Policy Text"
                    multiline
                    rows={10}
                    value={draft.policies[kind].body}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        policies: { ...p.policies, [kind]: { ...p.policies[kind], body: v } },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'navFooter' && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Top Navigation Links</h3>
                {draft.navigation.map((item, idx) => (
                  <div key={item.path} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setDraft((p) => {
                          const next = [...p.navigation];
                          next[idx] = { ...next[idx], label: e.target.value };
                          return { ...p, navigation: next };
                        })
                      }
                      className="min-h-9 flex-1 rounded-lg border border-[var(--color-border)] bg-transparent px-2.5 text-sm text-white"
                    />
                    <span className="text-xs text-[var(--color-muted)]">{item.path}</span>
                    <button type="button" onClick={() => moveNavItem(idx, -1)} className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white" aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => moveNavItem(idx, 1)} className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white" aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => {
                          const next = [...p.navigation];
                          next[idx] = { ...next[idx], visible: !next[idx].visible };
                          return { ...p, navigation: next };
                        })
                      }
                      className="cursor-pointer rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      {item.visible ? 'Shown' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Footer Text &amp; Social Links</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <TextField label="Explore Column Title" value={draft.footer.exploreHeading} onChange={(v) => setDraft((p) => ({ ...p, footer: { ...p.footer, exploreHeading: v } }))} />
                  <TextField label="Portal Column Title" value={draft.footer.portalHeading} onChange={(v) => setDraft((p) => ({ ...p, footer: { ...p.footer, portalHeading: v } }))} />
                  <TextField label="Contact Column Title" value={draft.footer.contactHeading} onChange={(v) => setDraft((p) => ({ ...p, footer: { ...p.footer, contactHeading: v } }))} />
                </div>
                <TextField label="Footer Bottom Note" value={draft.footer.note} onChange={(v) => setDraft((p) => ({ ...p, footerNote: v, footer: { ...p.footer, note: v } }))} />
                <TextField label="Copyright Text" value={draft.footer.copyrightText} onChange={(v) => setDraft((p) => ({ ...p, footer: { ...p.footer, copyrightText: v } }))} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <TextField label="Instagram URL" value={draft.socialLinks.instagram ?? ''} onChange={(v) => setDraft((p) => ({ ...p, socialLinks: { ...p.socialLinks, instagram: v } }))} />
                  <TextField label="YouTube URL" value={draft.socialLinks.youtube ?? ''} onChange={(v) => setDraft((p) => ({ ...p, socialLinks: { ...p.socialLinks, youtube: v } }))} />
                  <TextField label="Facebook URL" value={draft.socialLinks.facebook ?? ''} onChange={(v) => setDraft((p) => ({ ...p, socialLinks: { ...p.socialLinks, facebook: v } }))} />
                  <TextField label="X (Twitter) URL" value={draft.socialLinks.twitter ?? ''} onChange={(v) => setDraft((p) => ({ ...p, socialLinks: { ...p.socialLinks, twitter: v } }))} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'aboutContact' && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">About Page Copy</h3>
                <TextField label="Eyebrow" value={draft.about.eyebrow} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, eyebrow: v } }))} />
                <TextField label="Headline" value={draft.about.title} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, title: v } }))} />
                <TextField label="Description" multiline value={draft.about.description} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, description: v } }))} />
                <TextField label="Philosophy Heading" value={draft.about.philosophyHeading} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, philosophyHeading: v } }))} />
                <TextField label="Mission" multiline value={draft.about.mission} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, mission: v } }))} />
                <TextField label="Facility Image URL" value={draft.about.facilityImageUrl} onChange={(v) => setDraft((p) => ({ ...p, about: { ...p.about, facilityImageUrl: v } }))} />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5 text-[var(--color-secondary)]" /> Upload Facility Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e, (url) => setDraft((p) => ({ ...p, about: { ...p.about, facilityImageUrl: url } })))}
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-display text-xl font-bold uppercase">Contact, Timings &amp; WhatsApp</h3>
                <TextField label="Full Gym Address" multiline value={draft.contact.address} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, address: v } }))} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="City / Area" value={draft.contact.city} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, city: v } }))} />
                  <TextField label="Gym Email (shown in footer & contact)" value={draft.contact.email ?? ''} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, email: v } }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Primary Phone" value={draft.contact.phones[0] ?? ''} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, phones: [v, p.contact.phones[1] ?? ''] } }))} />
                  <TextField label="Secondary Phone" value={draft.contact.phones[1] ?? ''} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, phones: [p.contact.phones[0] ?? '', v] } }))} />
                  <TextField label="Head Coach Name" value={draft.contact.coachName} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, coachName: v } }))} />
                  <TextField label="WhatsApp Number (91...)" value={draft.contact.whatsappNumber} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, whatsappNumber: v } }))} />
                  <TextField label="WhatsApp Button Label" value={draft.contact.whatsappLabel} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, whatsappLabel: v } }))} />
                  <TextField label="Google Maps URL" value={draft.contact.mapsQueryUrl} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, mapsQueryUrl: v } }))} />
                  <TextField label="Weekday Hours (e.g. Mon – Fri: 5:30 AM – 9:30 PM)" value={draft.contact.hours.weekdays} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, hours: { ...p.contact.hours, weekdays: v } } }))} />
                  <TextField label="Saturday Hours (optional)" value={draft.contact.hours.saturday ?? ''} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, hours: { ...p.contact.hours, saturday: v } } }))} />
                  <TextField label="Sunday Hours" value={draft.contact.hours.sunday} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, hours: { ...p.contact.hours, sunday: v } } }))} />
                  <TextField label="Hours Note (optional, e.g. Closed on public holidays)" value={draft.contact.hours.note ?? ''} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, hours: { ...p.contact.hours, note: v } } }))} />
                </div>
                <TextField label="WhatsApp Prefilled Message" multiline value={draft.contact.whatsappPrefill} onChange={(v) => setDraft((p) => ({ ...p, contact: { ...p.contact, whatsappPrefill: v } }))} />
              </div>
            </div>
          )}

          {activeTab === 'versions' && (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-display text-xl font-bold uppercase">Previous Published Versions</h3>
              <div className="mt-4 space-y-2">
                {versions.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    Published snapshots will appear here for one-click rollback.
                  </p>
                ) : (
                  versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">v{v.versionNumber}</span>{' '}
                        <span className="text-[var(--color-muted)]">{v.note ?? ''}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestoreVersion(v.id, v.versionNumber)}
                        className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 font-semibold text-[var(--color-secondary)]"
                      >
                        Restore to Draft
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky Live Desktop / Mobile Preview */}
        <div className="xl:col-span-5">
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
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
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
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                      : 'bg-[var(--color-bg)] text-[var(--color-muted)]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Mobile
                </button>
              </div>
            </div>

            <div
              className={`mx-auto max-h-[70vh] overflow-y-auto rounded-xl border border-[var(--color-border)] transition-all duration-200 ${
                previewDevice === 'mobile' ? 'max-w-[340px]' : 'w-full'
              }`}
              style={{
                backgroundColor: draft.theme.background,
                color: draft.theme.text,
                fontFamily: draft.theme.bodyFont,
              }}
            >
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2">
                  {draft.logoImageUrl && (
                    <img src={draft.logoImageUrl} alt="Logo" className="h-6 w-6 rounded object-cover" />
                  )}
                  <span
                    className="text-sm font-bold tracking-tight uppercase"
                    style={{ fontFamily: draft.theme.headingFont }}
                  >
                    {draft.logoText}
                  </span>
                </div>
                <span
                  className="rounded-md px-2.5 py-1 text-[10px] font-bold"
                  style={{ backgroundColor: draft.theme.primary, color: draft.theme.onPrimary }}
                >
                  {draft.navJoinLabel}
                </span>
              </div>

              <div className="space-y-2 p-3">
                {orderedSections
                  .filter((s) => s.enabled)
                  .map((s) =>
                    s.id === 'hero' ? (
                      <div
                        key={s.id}
                        className="relative overflow-hidden rounded-xl border border-white/10 p-4"
                      >
                        <img
                          src={draft.hero.heroImageUrl}
                          alt="Hero preview"
                          className="absolute inset-0 h-full w-full object-cover opacity-35"
                        />
                        <div className="relative space-y-2">
                          <span
                            className="inline-block text-[9px] font-bold uppercase"
                            style={{
                              color: draft.lineStyles?.heroEyebrow?.color || draft.theme.secondary,
                              fontFamily: draft.lineStyles?.heroEyebrow?.fontFamily || undefined,
                              fontSize: draft.lineStyles?.heroEyebrow?.fontSizePx
                                ? `${Math.max(8, Math.round(draft.lineStyles.heroEyebrow.fontSizePx * 0.7))}px`
                                : undefined,
                            }}
                          >
                            {draft.hero.eyebrow}
                          </span>
                          <h4
                            className="text-2xl font-extrabold uppercase"
                            style={{
                              fontFamily: draft.lineStyles?.heroHeadline?.fontFamily || draft.theme.headingFont,
                              letterSpacing: draft.theme.headingTracking,
                              color: draft.lineStyles?.heroHeadline?.color || draft.theme.text,
                              fontSize: draft.lineStyles?.heroHeadline?.fontSizePx
                                ? `${Math.max(14, Math.round(draft.lineStyles.heroHeadline.fontSizePx * 0.45))}px`
                                : undefined,
                            }}
                          >
                            {draft.hero.headline}
                          </h4>
                          <p
                            className="text-[11px]"
                            style={{
                              color: draft.lineStyles?.heroSubheadline?.color || draft.theme.muted,
                              fontFamily: draft.lineStyles?.heroSubheadline?.fontFamily || undefined,
                              fontSize: draft.lineStyles?.heroSubheadline?.fontSizePx
                                ? `${Math.max(9, Math.round(draft.lineStyles.heroSubheadline.fontSizePx * 0.7))}px`
                                : undefined,
                            }}
                          >
                            {draft.hero.subheadline}
                          </p>
                          <div className="flex gap-2">
                            <span
                              className="inline-block rounded-lg px-3 py-1 text-[10px] font-bold"
                              style={{
                                backgroundColor: draft.lineStyles?.heroPrimaryBtnBg || draft.theme.primary,
                                color: draft.lineStyles?.heroPrimaryBtnText || draft.theme.onPrimary,
                              }}
                            >
                              {draft.hero.primaryCtaLabel}
                            </span>
                            <span
                              className="inline-block rounded-lg border border-white/20 px-3 py-1 text-[10px]"
                              style={{
                                backgroundColor: draft.lineStyles?.heroSecondaryBtnBg || 'transparent',
                                color: draft.lineStyles?.heroSecondaryBtnText || draft.theme.text,
                              }}
                            >
                              {draft.hero.secondaryCtaLabel}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={s.id}
                        className="rounded-lg border px-3 py-2 text-[11px]"
                        style={{ backgroundColor: draft.theme.surface, borderColor: draft.theme.border }}
                      >
                        <span className="font-semibold" style={{ color: draft.theme.secondary }}>
                          {SECTION_LABELS[s.id]}
                        </span>
                      </div>
                    ),
                  )}
                <div
                  className="rounded-lg px-3 py-2 text-[10px]"
                  style={{ backgroundColor: draft.theme.surface, color: draft.theme.muted }}
                >
                  {draft.footer.note}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
