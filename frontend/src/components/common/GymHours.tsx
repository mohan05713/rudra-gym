import { useSiteConfig } from '../../context/useSiteConfig';

/**
 * Single rendering of the admin-edited gym hours (Website Builder >
 * About & Contact), so weekday/Saturday/Sunday/note edits show up
 * identically on every public page.
 */
export function gymHoursText(hours: {
  weekdays: string;
  saturday?: string;
  sunday: string;
  note?: string;
}): string {
  return [hours.weekdays, hours.saturday, hours.sunday, hours.note]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' · ');
}

export function GymHours({ prefix = 'Gym hours: ' }: { prefix?: string }) {
  const { config } = useSiteConfig();
  const text = gymHoursText(config.contact.hours);
  if (!text) return null;
  return (
    <>
      {prefix}
      {text}
    </>
  );
}
