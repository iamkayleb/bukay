/**
 * Public wa.me link for the shared Bukay WhatsApp number (landing page CTA).
 * Digits only — any other character in the env value is treated as malformed.
 */
export function whatsappStartLink(): string | null {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (raw === undefined || raw === "") return null;
  if (/\D/.test(raw)) return null;
  return `https://wa.me/${raw}`;
}
