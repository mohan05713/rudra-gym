// Site-config values (social links, maps URL, certificate URLs, WhatsApp
// number) are admin-editable and come from the database, so treat them as
// untrusted when putting them in hrefs: only allow safe schemes.
const SAFE_SCHEMES = ['https:', 'http:', 'mailto:', 'tel:'];

/** Returns the URL if it is a safe absolute or root-relative link, else undefined. */
export function safeExternalUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return SAFE_SCHEMES.includes(parsed.protocol) ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

/** Builds a wa.me link from a config phone number, keeping digits only. */
export function whatsappUrl(number: string | undefined | null, text: string): string | undefined {
  const digits = (number ?? '').replace(/\D/g, '');
  if (digits.length < 10) return undefined;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
