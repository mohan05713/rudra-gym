/**
 * Add calendar months with month-end clamping (date-fns addMonths
 * semantics). Naive setMonth overflows: 31 Jan + 1 month -> 3 Mar,
 * silently giving free days and wrong reminder dates. Here
 * 31 Jan + 1 month -> 28/29 Feb, 31 Aug + 6 months -> 28/29 Feb.
 * Time-of-day and timezone behaviour of the input are preserved.
 */
export function addMonthsClamped(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getDate();
  // Move to the 1st first so setting the month can never overflow,
  // then restore the day clamped to the target month's length.
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(day, lastDayOfTargetMonth));
  return result;
}
