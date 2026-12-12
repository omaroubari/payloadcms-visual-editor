import { expect, test } from '@playwright/test'

import {
  editValuePlaceholder,
  enterHomePreview,
  login,
  openToolbar,
  stageFieldEdit,
  toolbarSelector,
} from './helpers/visual-editor'

test.describe('Editable field identification', () => {
  test('identifies editable hero fields in authenticated preview', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)

    await expect(page.locator('[data-payload-path="hero.heading"]')).toBeVisible()
    await expect(page.locator('[data-payload-path="hero.subheading"]')).toBeVisible()
  })

  test('clicking a CMS field opens the edit popup', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.locator('[data-payload-path="hero.subheading"]').click()
    await expect(page.getByPlaceholder(editValuePlaceholder, { exact: true })).toBeVisible()
  })

  test('clicking non-editable content leaves the edit popup closed', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.getByText('Add hero media in Payload', { exact: true }).click()
    await expect(page.locator('[data-annotation-popup]')).toHaveCount(0)
  })

  test('keeps design feedback separate from the Payload publish queue', async ({
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    const toolbar = page.locator(toolbarSelector)
    const modeToggle = toolbar.getByRole('button', { name: 'Annotate mode', exact: true })
    const publish = toolbar.getByRole('button', { name: 'Publish', exact: true })
    const heading = page.locator('[data-payload-path="hero.heading"]')
    const popup = page.locator('[data-annotation-popup]')
    const feedback = 'Give this section more breathing room'
    const replacement = 'Replacement heading'

    await modeToggle.click()
    await page.getByText('Add hero media in Payload', { exact: true }).click()
    await popup.getByPlaceholder('What should change?', { exact: true }).fill(feedback)
    await popup.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(popup).toHaveCount(0)
    await toolbar.locator('#copy-markers button').click()

    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(feedback)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      '## Page Feedback: /home',
    )

    await modeToggle.click()
    await expect(publish).toBeDisabled()
    await stageFieldEdit(page, heading, 'First draft of the replacement')
    await page.locator('[data-annotation-marker]').click()
    await popup.getByPlaceholder('Edit replacement content', { exact: true }).fill(replacement)
    await popup.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(popup).toHaveCount(0)

    await page.route('**/api/payload-visual-editor', (route) =>
      route.fulfill({ json: { ok: true } }),
    )
    const submitted = page.waitForRequest('**/api/payload-visual-editor')
    const reload = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame())
    await publish.click()
    expect((await submitted).postDataJSON()).toMatchObject({
      action: 'publish',
      patches: [{ path: 'hero.heading', value: replacement }],
    })

    await reload
    await openToolbar(page)
    await expect(publish).toBeDisabled()
    await modeToggle.click()
    await expect(page.locator('[data-annotation-marker]')).toHaveCount(1)
  })

  test('opens the toolbar and switches modes with the keyboard', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)

    const toolbar = page.locator(toolbarSelector)
    const opener = toolbar.getByRole('button', { name: 'Start feedback mode' })
    const save = toolbar.getByRole('button', { exact: true, name: 'Save' })
    const annotationToggle = toolbar.locator('#toggle-annotate-mode button')

    await opener.press('Enter')
    await expect(save).toBeVisible()
    await page.keyboard.press('Escape')
    await opener.press('Space')
    await expect(save).toBeVisible()

    await page.keyboard.press('p')
    await expect(annotationToggle).toHaveAttribute('data-active', 'true')
    await expect(save).toHaveCount(0)
    await page.keyboard.press('p')
    await expect(annotationToggle).toHaveAttribute('data-active', 'false')
    await expect(save).toBeVisible()
  })

  test('logged out → no editable fields or toolbar', async ({ page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-payload-path]')).toHaveCount(0)
    await expect(page.locator(toolbarSelector)).toHaveCount(0)
  })

  test('logged in outside preview → no editable fields or toolbar', async ({ page }) => {
    await login(page)

    await page.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-payload-path]')).toHaveCount(0)
    await expect(page.locator(toolbarSelector)).toHaveCount(0)
  })
})
