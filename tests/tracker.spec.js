/**
 * Income & Expense Tracker – Playwright E2E Tests
 *
 * Setup (run once):
 *   npm install
 *   npx playwright install chromium firefox msedge
 *
 * Run all tests (headless, all 3 browsers):
 *   npm test
 *
 * Interactive UI mode:
 *   npm run test:ui
 *
 * HTML report:
 *   npm run test:report
 */

const { test, expect } = require('@playwright/test');

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Fill and submit the Add Entry form.
 * @param {import('@playwright/test').Page} page
 * @param {{ label: string, type?: 'Income'|'Expense', amount: string }} opts
 */
async function addEntry(page, { label, type = 'Income', amount }) {
  await page.fill('#label', label);
  await page.selectOption('#type', type);
  await page.fill('#amount', amount);
  await page.click('button[type="submit"]');
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe('Page load / initial state', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('has correct page title', async ({ page }) => {
    await expect(page).toHaveTitle(/Income.*Expense Tracker/i);
  });

  test('summary cards start at $0.00', async ({ page }) => {
    await expect(page.locator('#totalIncome')).toHaveText('$0.00');
    await expect(page.locator('#totalExpense')).toHaveText('$0.00');
    // Initial HTML has no sign prefix — renderSummary() adds +/- only after entries are added
    await expect(page.locator('#netBalance')).toHaveText('$0.00');
  });

  test('"No entries yet" row is visible', async ({ page }) => {
    await expect(page.locator('#emptyRow')).toBeVisible();
    await expect(page.locator('#emptyRow')).toContainText('No entries yet');
  });

  test('chart empty message is visible before any entries', async ({ page }) => {
    await expect(page.locator('#chartEmpty')).toBeVisible();
  });

  test('pie chart canvas is not visible initially', async ({ page }) => {
    await expect(page.locator('#pieChart')).toBeHidden();
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Form validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows error when label is empty', async ({ page }) => {
    await page.fill('#amount', '100');
    // Bypass HTML5 required constraint so JS validation fires
    await page.evaluate(() => document.getElementById('label').removeAttribute('required'));
    await page.click('button[type="submit"]');
    await expect(page.locator('#formError')).toContainText('Please enter a label');
  });

  test('shows error when amount is zero', async ({ page }) => {
    await page.fill('#label', 'Test');
    // Bypass HTML5 min constraint so JS validation fires
    await page.evaluate(() => document.getElementById('amount').removeAttribute('min'));
    await page.fill('#amount', '0');
    await page.click('button[type="submit"]');
    await expect(page.locator('#formError')).toContainText('valid amount');
  });

  test('shows error when amount is negative (bypasses HTML5 min constraint)', async ({ page }) => {
    await page.fill('#label', 'Test');
    // Remove the HTML5 min attribute so the JS validation path is reached
    await page.evaluate(() => document.getElementById('amount').removeAttribute('min'));
    await page.fill('#amount', '-50');
    await page.click('button[type="submit"]');
    await expect(page.locator('#formError')).toContainText('valid amount');
  });

  test('clears error message after valid submission', async ({ page }) => {
    // Set error text directly (HTML5 required/min blocks the submit event,
    // so we seed the error state via evaluate to test the clear-on-valid-submit path)
    await page.evaluate(() => {
      document.getElementById('formError').textContent = 'Previous error message';
    });
    await expect(page.locator('#formError')).not.toBeEmpty();

    // A valid submission must clear the error
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '1000' });
    await expect(page.locator('#formError')).toBeEmpty();
  });

  test('clears form fields after valid submission', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '500' });
    await expect(page.locator('#label')).toHaveValue('');
    await expect(page.locator('#amount')).toHaveValue('');
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Adding entries', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('adds an income entry and shows it in the table', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });

    const row = page.locator('#entriesBody tr:not(#emptyRow)').first();
    await expect(row).toContainText('1');
    await expect(row).toContainText('Salary');
    await expect(row).toContainText('Income');
    await expect(row).toContainText('+$3,000.00');
  });

  test('adds an expense entry with correct badge and sign', async ({ page }) => {
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });

    const row = page.locator('#entriesBody tr:not(#emptyRow)').first();
    await expect(row).toContainText('Expense');
    await expect(row).toContainText('-$1,200.00');
  });

  test('adds multiple entries and numbers them sequentially', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });
    await addEntry(page, { label: 'Bonus', type: 'Income', amount: '500' });

    const rows = page.locator('#entriesBody tr:not(#emptyRow)');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('1');
    await expect(rows.nth(1)).toContainText('2');
    await expect(rows.nth(2)).toContainText('3');
  });

  test('"No entries yet" row is hidden after first entry', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '1000' });
    await expect(page.locator('#emptyRow')).toBeHidden();
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Summary cards', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('calculates total income correctly', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Bonus', type: 'Income', amount: '500' });
    await expect(page.locator('#totalIncome')).toHaveText('$3,500.00');
  });

  test('calculates total expense correctly', async ({ page }) => {
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });
    await addEntry(page, { label: 'Food', type: 'Expense', amount: '300' });
    await expect(page.locator('#totalExpense')).toHaveText('$1,500.00');
  });

  test('calculates positive net balance correctly', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });
    await expect(page.locator('#netBalance')).toHaveText('+$1,800.00');
  });

  test('calculates negative net balance correctly', async ({ page }) => {
    await addEntry(page, { label: 'Income', type: 'Income', amount: '500' });
    await addEntry(page, { label: 'Expense', type: 'Expense', amount: '1500' });
    await expect(page.locator('#netBalance')).toHaveText('-$1,000.00');
  });

  test('summary updates when entries change', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await expect(page.locator('#totalIncome')).toHaveText('$3,000.00');

    await addEntry(page, { label: 'Bonus', type: 'Income', amount: '1000' });
    await expect(page.locator('#totalIncome')).toHaveText('$4,000.00');
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Net balance card state', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('balance card has no "negative" class when net is positive', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1000' });
    await expect(page.locator('.balance-card')).not.toHaveClass(/negative/);
  });

  test('balance card gets "negative" class when net is negative', async ({ page }) => {
    await addEntry(page, { label: 'Income', type: 'Income', amount: '500' });
    await addEntry(page, { label: 'Expense', type: 'Expense', amount: '2000' });
    await expect(page.locator('.balance-card')).toHaveClass(/negative/);
  });

  test('balance card "negative" class is removed when net turns positive', async ({ page }) => {
    await addEntry(page, { label: 'Expense', type: 'Expense', amount: '2000' });
    await addEntry(page, { label: 'BigIncome', type: 'Income', amount: '5000' });
    await expect(page.locator('.balance-card')).not.toHaveClass(/negative/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Pie chart visibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('chart empty message is visible and canvas hidden initially', async ({ page }) => {
    await expect(page.locator('#chartEmpty')).toBeVisible();
    await expect(page.locator('#pieChart')).toBeHidden();
  });

  test('canvas becomes visible and empty message hides after adding an entry', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await expect(page.locator('#pieChart')).toBeVisible();
    await expect(page.locator('#chartEmpty')).toBeHidden();
  });

  test('chart with only income entries renders', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '4000' });
    await expect(page.locator('#pieChart')).toBeVisible();
  });

  test('chart with only expense entries renders', async ({ page }) => {
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1500' });
    await expect(page.locator('#pieChart')).toBeVisible();
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Deleting entries', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('deletes an entry and removes its table row', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });

    const rows = page.locator('#entriesBody tr:not(#emptyRow)');
    await expect(rows).toHaveCount(2);

    // Delete the first entry
    await rows.first().locator('.btn-delete').click();
    await expect(rows).toHaveCount(1);
  });

  test('summary recalculates after deleting an entry', async ({ page }) => {
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Bonus', type: 'Income', amount: '1000' });

    await expect(page.locator('#totalIncome')).toHaveText('$4,000.00');

    // Delete first entry (Salary: 3000)
    await page.locator('#entriesBody tr:not(#emptyRow)').first().locator('.btn-delete').click();
    await expect(page.locator('#totalIncome')).toHaveText('$1,000.00');
  });

  test('remaining rows are renumbered after deletion', async ({ page }) => {
    await addEntry(page, { label: 'A', type: 'Income', amount: '100' });
    await addEntry(page, { label: 'B', type: 'Income', amount: '200' });
    await addEntry(page, { label: 'C', type: 'Income', amount: '300' });

    // Delete the first row
    await page.locator('#entriesBody tr:not(#emptyRow)').first().locator('.btn-delete').click();

    const rows = page.locator('#entriesBody tr:not(#emptyRow)');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('1');
    await expect(rows.nth(1)).toContainText('2');
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('Deleting all entries', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await addEntry(page, { label: 'Salary', type: 'Income', amount: '3000' });
    await addEntry(page, { label: 'Rent', type: 'Expense', amount: '1200' });
  });

  test('"No entries yet" row reappears when all entries deleted', async ({ page }) => {
    const rows = page.locator('#entriesBody tr:not(#emptyRow)');

    await rows.first().locator('.btn-delete').click();
    await rows.first().locator('.btn-delete').click();

    await expect(page.locator('#emptyRow')).toBeVisible();
  });

  test('chart empty message reappears when all entries deleted', async ({ page }) => {
    const rows = page.locator('#entriesBody tr:not(#emptyRow)');

    await rows.first().locator('.btn-delete').click();
    await rows.first().locator('.btn-delete').click();

    await expect(page.locator('#chartEmpty')).toBeVisible();
    await expect(page.locator('#pieChart')).toBeHidden();
  });

  test('summary resets to $0.00 when all entries deleted', async ({ page }) => {
    const rows = page.locator('#entriesBody tr:not(#emptyRow)');

    await rows.first().locator('.btn-delete').click();
    await rows.first().locator('.btn-delete').click();

    await expect(page.locator('#totalIncome')).toHaveText('$0.00');
    await expect(page.locator('#totalExpense')).toHaveText('$0.00');
    await expect(page.locator('#netBalance')).toHaveText('+$0.00');
  });
});

// ─────────────────────────────────────────────────────────────────────────────

test.describe('HTML escaping / XSS prevention', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('script tag in label is escaped, not executed', async ({ page }) => {
    await addEntry(page, { label: '<script>window.__xss=1</script>', type: 'Income', amount: '1' });

    // The raw tag must not be injected as HTML
    const row = page.locator('#entriesBody tr:not(#emptyRow)').first();
    await expect(row).toContainText('<script>');

    // The XSS variable must not be set
    const xss = await page.evaluate(() => window.__xss);
    expect(xss).toBeUndefined();
  });

  test('HTML entities in label are displayed as plain text', async ({ page }) => {
    await addEntry(page, { label: 'A & B > C', type: 'Income', amount: '1' });
    const row = page.locator('#entriesBody tr:not(#emptyRow)').first();
    await expect(row).toContainText('A & B > C');
  });
});
