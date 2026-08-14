/* eslint-disable @typescript-eslint/no-unused-vars -- The CLI evaluates this function against its page. */
async function start(page) {
  if (await page.getByText('另一个《隆中对》窗口正在游玩', { exact: false }).isVisible()) {
    throw new Error(
      'A different browser session owns the development save writer lock; close that local game tab before E2E.',
    );
  }
  await page.getByRole('button', { name: '从新野试锋开始' }).click();
  await page.getByText('第一幕', { exact: false }).first().waitFor({ state: 'visible' });
}
