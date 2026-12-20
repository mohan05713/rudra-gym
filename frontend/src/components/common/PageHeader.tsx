interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)]/70">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <p className="text-xs font-semibold tracking-widest text-[var(--color-primary)] uppercase">
          {eyebrow}
        </p>
        <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-[var(--color-text)] uppercase sm:text-5xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-muted)] sm:text-lg">
          {description}
        </p>
      </div>
    </section>
  );
}
