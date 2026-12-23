/** Workout / diet plan assigned to a member by staff (MemberPlan). */
export interface MemberPlanRecord {
  id: string;
  userId: string;
  type: 'WORKOUT' | 'DIET';
  title: string;
  description: string | null;
  body: string;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; fullName: string };
  createdBy?: { id?: string; fullName: string; role: string } | null;
}

/** Weekly class timetable entry. dayOfWeek: 0=Sunday .. 6=Saturday, times "HH:MM". */
export interface ClassScheduleEntry {
  id: string;
  title: string;
  description: string | null;
  trainerName: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  capacity: number | null;
  location: string | null;
  active: boolean;
  displayOrder: number;
}

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** Monday-first display order of dayOfWeek values. */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** "18:30" -> "6:30 PM"; passes through anything unexpected. */
export function formatTime12h(time: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time ?? '');
  if (!match) return time;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}
