export interface RentSettingRecord {
  amountInr: number;
  effectiveFrom: string; // YYYY-MM
}

export interface ExpenseRecord {
  category: string;
  amountInr: number;
  monthKey: string; // YYYY-MM
}

export interface MonthlyFinancialSummary {
  monthKey: string;
  totalRevenue: number;
  monthlyGymRent: number;
  rentSource: 'RECURRING_SETTING' | 'MANUAL_ENTRY' | 'NONE';
  manualRentEntriesIgnoredForDoubleCount: number;
  otherExpenses: number;
  totalExpenses: number;
  netProfit: number;
  categoryTotals: Record<string, number>;
}

export interface PeriodSummary {
  label: string;
  totalRevenue: number;
  monthlyGymRent: number;
  otherExpenses: number;
  totalExpenses: number;
  netProfit: number;
}

export function isValidMonthKey(key: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
}

export function toMonthKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function listMonthsInYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, '0')}`);
}

export function listMonthsInRange(startMonth: string, endMonth: string): string[] {
  if (!isValidMonthKey(startMonth) || !isValidMonthKey(endMonth)) {
    throw new Error('Month keys must be in YYYY-MM format.');
  }
  if (startMonth > endMonth) {
    throw new Error('startMonth cannot be after endMonth.');
  }
  const [sy, sm] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  const months: string[] = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

/**
 * Resolves the applicable recurring monthly gym rent for a given YYYY-MM month
 * using the latest setting whose effectiveFrom <= monthKey.
 */
export function resolveApplicableRent(
  monthKey: string,
  rentSettings: RentSettingRecord[],
): number | null {
  const applicable = rentSettings
    .filter((setting) => setting.effectiveFrom <= monthKey)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

  if (applicable.length === 0) return null;
  return applicable[applicable.length - 1].amountInr;
}

/**
 * Calculates one month's revenue, recurring gym rent, other expenses, total expenses,
 * and net profit using the exact required formula:
 *   Net Profit = Total Verified Revenue - (Other Operating Expenses + Monthly Gym Rent)
 *
 * Double-counting protection:
 * - If a recurring rent setting applies to `monthKey`, it is included EXACTLY ONCE,
 *   and any manual `RENT` expense logged in that same month is ignored in the profit total
 *   (and reported in `manualRentEntriesIgnoredForDoubleCount`).
 * - If no recurring rent setting applies to `monthKey`, manual `RENT` expenses are used.
 */
export function calculateMonthlyFinancials(
  monthKey: string,
  verifiedRevenueInr: number,
  expensesForMonth: ExpenseRecord[],
  rentSettings: RentSettingRecord[],
): MonthlyFinancialSummary {
  const applicableRecurringRent = resolveApplicableRent(monthKey, rentSettings);

  let manualRentTotal = 0;
  let manualRentCount = 0;
  let otherExpenses = 0;
  const categoryTotals: Record<string, number> = {
    ELECTRICITY: 0,
    SALARIES: 0,
    EQUIPMENT: 0,
    REPAIRS: 0,
    MAINTENANCE: 0,
    RENT: 0,
    OTHER: 0,
  };

  for (const expense of expensesForMonth) {
    if (expense.monthKey !== monthKey) continue;
    const amt = Math.max(0, Math.round(expense.amountInr));
    if (expense.category === 'RENT') {
      manualRentTotal += amt;
      manualRentCount += 1;
    } else {
      otherExpenses += amt;
      categoryTotals[expense.category] = (categoryTotals[expense.category] ?? 0) + amt;
    }
  }

  let monthlyGymRent = 0;
  let rentSource: MonthlyFinancialSummary['rentSource'] = 'NONE';
  let manualRentEntriesIgnoredForDoubleCount = 0;

  if (applicableRecurringRent !== null) {
    monthlyGymRent = Math.max(0, Math.round(applicableRecurringRent));
    rentSource = 'RECURRING_SETTING';
    manualRentEntriesIgnoredForDoubleCount = manualRentCount;
  } else if (manualRentTotal > 0) {
    monthlyGymRent = manualRentTotal;
    rentSource = 'MANUAL_ENTRY';
  }

  categoryTotals.RENT = monthlyGymRent;

  const totalRevenue = Math.max(0, Math.round(verifiedRevenueInr));
  const totalExpenses = otherExpenses + monthlyGymRent;
  const netProfit = totalRevenue - totalExpenses;

  return {
    monthKey,
    totalRevenue,
    monthlyGymRent,
    rentSource,
    manualRentEntriesIgnoredForDoubleCount,
    otherExpenses,
    totalExpenses,
    netProfit,
    categoryTotals,
  };
}

export function rollupPeriodSummaries(
  label: string,
  months: MonthlyFinancialSummary[],
): PeriodSummary {
  const totalRevenue = months.reduce((sum, m) => sum + m.totalRevenue, 0);
  const monthlyGymRent = months.reduce((sum, m) => sum + m.monthlyGymRent, 0);
  const otherExpenses = months.reduce((sum, m) => sum + m.otherExpenses, 0);
  const totalExpenses = otherExpenses + monthlyGymRent;
  const netProfit = totalRevenue - totalExpenses;
  return {
    label,
    totalRevenue,
    monthlyGymRent,
    otherExpenses,
    totalExpenses,
    netProfit,
  };
}

export function buildQuarterlySummaries(
  year: number,
  monthlySummaries: MonthlyFinancialSummary[],
): PeriodSummary[] {
  const quarters: [string, number[]][] = [
    [`Q1 ${year} (Jan–Mar)`, [1, 2, 3]],
    [`Q2 ${year} (Apr–Jun)`, [4, 5, 6]],
    [`Q3 ${year} (Jul–Sep)`, [7, 8, 9]],
    [`Q4 ${year} (Oct–Dec)`, [10, 11, 12]],
  ];

  return quarters.map(([label, monthNums]) => {
    const keys = new Set(monthNums.map((n) => `${year}-${String(n).padStart(2, '0')}`));
    return rollupPeriodSummaries(
      label,
      monthlySummaries.filter((m) => keys.has(m.monthKey)),
    );
  });
}
