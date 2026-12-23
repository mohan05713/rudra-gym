import { MessageCircle } from 'lucide-react';
import { useSiteConfig } from '../../context/useSiteConfig';
import { whatsappUrl } from '../../utils/links';

export function FloatingWhatsApp() {
  const { config } = useSiteConfig();
  const url = whatsappUrl(config.contact.whatsappNumber, config.contact.whatsappPrefill);
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${config.brandName} on WhatsApp`}
      className="btn-press fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-black/50 hover:bg-[#20bd5a] sm:right-6 sm:bottom-6"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{config.contact.whatsappLabel || 'WhatsApp Coach'}</span>
    </a>
  );
}
