/* eslint-disable @typescript-eslint/no-unused-vars, no-undef -- The CLI evaluates this function inside the browser page. */
// The CLI accepts one page-bound function, so the complete six-act flow remains in this fixture.
// eslint-disable-next-line max-lines-per-function
async function run(page) {
  const labels = ['第一幕', '第二幕', '第三幕', '第四幕', '第五幕', '第六幕'];
  const waitForText = async (text, timeout = 20_000) => {
    await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
  };
  const waitUntilReady = async () => {
    for (let readyPoll = 0; readyPoll < 600; readyPoll += 1) {
      const state = await page.locator('body').evaluate(() => {
        const buttons = [...document.querySelectorAll('button')];
        const control = buttons.find(
          (item) =>
            item.textContent?.includes('继续现场') || item.textContent?.includes('进入本幕结算'),
        );
        const next = buttons.find((item) => item.textContent?.includes('下一页'));
        return {
          controlReady: control instanceof HTMLButtonElement && !control.disabled,
          nextReady:
            next instanceof HTMLButtonElement && next.getClientRects().length > 0 && !next.disabled,
        };
      });
      if (state.controlReady) return;
      if (state.nextReady) {
        await page.getByRole('button', { name: /下一页/ }).click();
        continue;
      }
      await page.waitForTimeout(100);
    }
    throw new Error('Current book page never exposed a ready scene control');
  };
  const openInteractivePage = async (requireEnabledInput = false) => {
    for (let readyPoll = 0; readyPoll < 600; readyPoll += 1) {
      const state = await page.locator('body').evaluate(() => {
        const input = document.querySelector('#worldActionInput');
        const next = [...document.querySelectorAll('button')].find((button) =>
          button.textContent?.includes('下一页'),
        );
        return {
          inputVisible: input instanceof HTMLTextAreaElement && input.getClientRects().length > 0,
          inputEnabled:
            input instanceof HTMLTextAreaElement &&
            input.getClientRects().length > 0 &&
            !input.disabled,
          nextVisible: next instanceof HTMLButtonElement && next.getClientRects().length > 0,
          nextEnabled:
            next instanceof HTMLButtonElement && next.getClientRects().length > 0 && !next.disabled,
        };
      });
      if (state.inputVisible && (!requireEnabledInput || state.inputEnabled)) {
        return page.locator('#worldActionInput');
      }
      if (state.nextVisible && state.nextEnabled) {
        await page.getByRole('button', { name: /下一页/ }).click();
        continue;
      }
      await page.waitForTimeout(100);
    }
    const sceneState = await page.locator('body').evaluate(() => ({
      inputDisabled:
        document.querySelector('#worldActionInput') instanceof HTMLTextAreaElement
          ? document.querySelector('#worldActionInput').disabled
          : null,
      buttons: [...document.querySelectorAll('button')].map((button) => ({
        text: button.textContent?.trim(),
        disabled: button.disabled,
      })),
      status: document.querySelector('.scene-status')?.textContent?.trim() ?? null,
    }));
    throw new Error(`Could not reach an interactive book page: ${JSON.stringify(sceneState)}`);
  };

  await waitForText(labels[0]);
  if ((await page.locator('.intent-option').count()) !== 0) {
    throw new Error('Narrative choice buttons are present in the player build');
  }

  let failedRecapContinued = false;
  for (let actIndex = 0; actIndex < labels.length; actIndex += 1) {
    const label = labels[actIndex];
    await waitForText(label);

    const input = await openInteractivePage(true);
    await input.fill('我先核对眼前可复查的迹象，再据实向本幕负责人回报。');
    await page.getByRole('button', { name: '介入现场' }).click();
    await waitForText('亲卫根据现场可复查的迹象作出可靠核验');

    let reachedSettlement = false;
    for (let sceneBeat = 0; sceneBeat < 80; sceneBeat += 1) {
      await waitUntilReady();
      const settle = page.getByRole('button', { name: '进入本幕结算' });
      if (await settle.isVisible()) {
        await settle.click();
        reachedSettlement = true;
        break;
      }
      await page.getByRole('button', { name: '继续现场' }).click();
    }
    if (!reachedSettlement) throw new Error(`${label} did not reach its historical exit`);

    const recapHeading = actIndex === labels.length - 1 ? '博望战后评定' : '本幕幕记';
    await page.getByRole('heading', { name: recapHeading, exact: true }).waitFor({
      state: 'visible',
      timeout: 20_000,
    });
    if (actIndex === 1) {
      await waitForText('幕记尚未成文');
      await page.getByRole('button', { name: '重试幕记成文' }).waitFor({ state: 'visible' });
      failedRecapContinued = true;
    }
    if (actIndex < labels.length - 1) {
      await page.getByRole('button', { name: '进入下一幕' }).click();
      await waitForText(labels[actIndex + 1]);
    }
  }

  const reviews = page.locator('.six-act-review article');
  if ((await reviews.count()) !== 6) throw new Error('Expected all six act review entries');
  await page.getByRole('button', { name: '生成《无名亲卫小传》' }).click();
  await page.getByRole('heading', { name: '《无名亲卫小传》', exact: true }).waitFor({
    state: 'visible',
    timeout: 20_000,
  });
  const biography = (await page.locator('.biography-sheet').innerText()).replace(/\s+/gu, '');
  if (biography.length < 700) throw new Error(`Biography was too short: ${biography.length}`);
  if (!failedRecapContinued) throw new Error('Recap failure continuation was not exercised');

  return {
    actsCompleted: labels.length,
    failedRecapContinued,
    reviewEntries: await reviews.count(),
    biographyChars: biography.length,
  };
}
