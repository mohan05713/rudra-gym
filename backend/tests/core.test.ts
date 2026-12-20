import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { verifyRazorpaySignature } from '../src/services/razorpay.js';
import { calculateBmi } from '../src/utils/bmi.js';
import { decryptSensitiveText, encryptSensitiveText } from '../src/utils/encryption.js';
import {
  buildQuarterlySummaries,
  calculateMonthlyFinancials,
  listMonthsInYear,
  resolveApplicableRent,
  rollupPeriodSummaries,
} from '../src/utils/finance.js';

test('Net Profit formula matches prompt example (100000 - (20000 + 15000) = 65000)', () => {
  const result = calculateMonthlyFinancials(
    '2026-03',
    100000,
    [
      { category: 'ELECTRICITY', amountInr: 8000, monthKey: '2026-03' },
      { category: 'SALARIES', amountInr: 12000, monthKey: '2026-03' },
    ],
    [{ amountInr: 15000, effectiveFrom: '2026-01' }],
  );

  assert.equal(result.totalRevenue, 100000);
  assert.equal(result.otherExpenses, 20000);
  assert.equal(result.monthlyGymRent, 15000);
  assert.equal(result.totalExpenses, 35000);
  assert.equal(result.netProfit, 65000);
  assert.equal(result.rentSource, 'RECURRING_SETTING');
  assert.equal(result.manualRentEntriesIgnoredForDoubleCount, 0);
});

test('Double-count prevention ignores manual RENT when recurring setting applies', () => {
  const result = calculateMonthlyFinancials(
    '2026-04',
    100000,
    [
      { category: 'RENT', amountInr: 15000, monthKey: '2026-04' },
      { category: 'MAINTENANCE', amountInr: 5000, monthKey: '2026-04' },
    ],
    [{ amountInr: 15000, effectiveFrom: '2026-01' }],
  );

  assert.equal(result.monthlyGymRent, 15000);
  assert.equal(result.otherExpenses, 5000);
  assert.equal(result.totalExpenses, 20000);
  assert.equal(result.netProfit, 80000);
  assert.equal(result.manualRentEntriesIgnoredForDoubleCount, 1);
});

test('Historical rent changes respect effectiveFrom date accurately', () => {
  const settings = [
    { amountInr: 15000, effectiveFrom: '2026-01' },
    { amountInr: 18000, effectiveFrom: '2026-07' },
  ];

  assert.equal(resolveApplicableRent('2025-12', settings), null);
  assert.equal(resolveApplicableRent('2026-01', settings), 15000);
  assert.equal(resolveApplicableRent('2026-06', settings), 15000);
  assert.equal(resolveApplicableRent('2026-07', settings), 18000);
  assert.equal(resolveApplicableRent('2026-12', settings), 18000);

  const monthly = listMonthsInYear(2026).map((mk) =>
    calculateMonthlyFinancials(mk, 50000, [], settings),
  );
  const quarterly = buildQuarterlySummaries(2026, monthly);
  const yearly = rollupPeriodSummaries('FY 2026', monthly);

  assert.equal(quarterly[0].monthlyGymRent, 45000); // Jan-Mar @ 15k
  assert.equal(quarterly[1].monthlyGymRent, 45000); // Apr-Jun @ 15k
  assert.equal(quarterly[2].monthlyGymRent, 54000); // Jul-Sep @ 18k
  assert.equal(quarterly[3].monthlyGymRent, 54000); // Oct-Dec @ 18k
  assert.equal(yearly.monthlyGymRent, 198000);
  assert.equal(yearly.netProfit, 600000 - 198000);
});

test('BMI calculation returns accurate values and WHO categories', () => {
  assert.deepEqual(calculateBmi(175, 50), { bmi: 16.3, category: 'Underweight' });
  assert.deepEqual(calculateBmi(175, 70), { bmi: 22.9, category: 'Normal weight' });
  assert.deepEqual(calculateBmi(175, 82), { bmi: 26.8, category: 'Overweight' });
  assert.deepEqual(calculateBmi(175, 100), { bmi: 32.7, category: 'Obese' });
});

test('AES-256-GCM encryption protects private medical text and detects tampering', () => {
  const key = crypto.randomBytes(32).toString('hex');
  const secret = 'Asthma inhaler used before heavy cardio';
  const enc1 = encryptSensitiveText(secret, key);
  const enc2 = encryptSensitiveText(secret, key);

  assert.ok(enc1 && enc2);
  assert.notEqual(enc1, enc2); // unique random IV
  assert.ok(!enc1.includes('Asthma'));
  assert.equal(decryptSensitiveText(enc1, key), secret);

  const tampered = `${enc1.slice(0, -2)}ff`;
  assert.throws(() => decryptSensitiveText(tampered, key));
});

test('Razorpay HMAC-SHA256 signature verification validates authentic payments only', () => {
  const secret = 'rzp_test_secret_12345';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ789';
  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: validSig, secretOverride: secret }),
    true,
  );
  assert.equal(
    verifyRazorpaySignature({
      orderId,
      paymentId,
      signature: validSig.replace(/.$/, validSig.endsWith('a') ? 'b' : 'a'),
      secretOverride: secret,
    }),
    false,
  );
});
