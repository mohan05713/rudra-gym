import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BLUE_BLACK_THEME = {
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  onPrimary: '#FFFFFF',
  secondary: '#60A5FA',
  accent: '#38BDF8',
  background: '#05070B',
  surface: '#0B101A',
  surfaceElevated: '#111827',
  text: '#F8FAFC',
  muted: '#94A3B8',
  border: 'rgba(148, 163, 184, 0.16)',
  headingFont: "'Barlow Condensed', system-ui, -apple-system, sans-serif",
  bodyFont: "'Barlow', system-ui, -apple-system, sans-serif",
  baseFontSize: 16,
  headingTracking: '-0.02em',
};

const LEGACY_ORANGE_PRIMARIES = new Set(['#f97316', '#ea580c', '#fb923c']);

async function main() {
  const rows = await prisma.websiteConfig.findMany({
    where: { id: { in: ['published', 'draft'] } },
  });

  for (const row of rows) {
    const json = (row.configJson ?? {}) as Record<string, unknown>;
    const existingTheme = (json.theme ?? {}) as Record<string, unknown>;
    const primaryLower = String(existingTheme.primary ?? '').trim().toLowerCase();

    // Only auto-upgrade legacy default Orange theme so custom colors chosen by Super Admin are preserved
    if (!primaryLower || LEGACY_ORANGE_PRIMARIES.has(primaryLower)) {
      const updatedJson = {
        ...json,
        theme: {
          ...existingTheme,
          ...BLUE_BLACK_THEME,
        },
      };
      await prisma.websiteConfig.update({
        where: { id: row.id },
        data: { configJson: updatedJson },
      });
      console.log(`Migrated WebsiteConfig '${row.id}' from legacy orange to Blue & Black.`);
    } else {
      console.log(`Kept custom theme (${primaryLower}) for WebsiteConfig '${row.id}'.`);
    }
  }
}

main()
  .catch((err) => {
    console.error('Theme migration error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
