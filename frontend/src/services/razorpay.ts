// Shared Razorpay Checkout loader (one-time orders + autopay subscriptions).
// The checkout script is loaded lazily, only when a member actually pays.

export interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: string, handler: (response: unknown) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  razorpayScriptPromise ??= new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    const timer = window.setTimeout(() => resolve(false), 15_000);
    script.onload = () => {
      window.clearTimeout(timer);
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      razorpayScriptPromise = null; // allow retry on next attempt
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}
