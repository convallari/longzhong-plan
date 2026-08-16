/* eslint-disable @typescript-eslint/no-unused-vars -- The CLI evaluates this function against its page. */
async function enterIntro(page) {
  await page.getByRole('button', { name: '进入第一幕' }).click();
  await page.locator('#worldActionInput').waitFor({ state: 'visible' });
}
