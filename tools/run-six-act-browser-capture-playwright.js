/* eslint-disable @typescript-eslint/no-unused-vars -- The CLI evaluates this function against its page. */
async function capture(page) {
  const stage = (await page.locator('.biography-sheet').isVisible())
    ? 'final-biography'
    : (await page.getByRole('button', { name: '从新野试锋开始' }).isVisible())
      ? 'directory'
      : (await page.locator('.campaign-media-spread--intro').isVisible())
        ? 'act1-intro'
        : 'act1-scene';
  const viewports = [
    { width: 1280, height: 720, label: '1280x720' },
    { width: 1920, height: 1080, label: '1920x1080' },
    { width: 2560, height: 1080, label: '2560x1080' },
    { width: 872, height: 1123, label: '872x1123-portrait' },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.screenshot({
      path: `output/playwright/six-act-campaign-20260814/${stage}-${viewport.label}.png`,
      scale: 'css',
    });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  return { stage, screenshots: viewports.length };
}
