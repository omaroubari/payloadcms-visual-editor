import { expect, test } from '@playwright/test'

import packageInfo from '../../package.json' with { type: 'json' }
import {
  editValuePlaceholder,
  enterHomePreview,
  login,
  openToolbar,
  stageFieldEdit,
  toolbarSelector,
} from './helpers/visual-editor'

test('toolbar settings show the package version', async ({ page }) => {
  await login(page)
  await enterHomePreview(page)
  await openToolbar(page)
  await page.locator(toolbarSelector).locator('#settings button').click()

  const panel = page.locator('[data-agentation-settings-panel]')
  await expect(panel.getByText(`v${packageInfo.version}`, { exact: true })).toBeVisible()
})

test.describe('Editable field identification', () => {
  test('marks every visible CMS field on the seeded home page, including collapsed answers', async ({
    page,
  }) => {
    await login(page)
    await enterHomePreview(page)

    const fourRows = [0, 1, 2, 3]
    const paths = [
      'hero.announcement',
      'hero.heading',
      'hero.subheading',
      'hero.links.0.link.label',
      'hero.links.1.link.label',
      'layout.0.caption',
      'layout.1.header',
      'layout.1.description',
      'layout.1.items.0.richText',
      'layout.1.items.1.richText',
      'layout.2.header',
      ...fourRows.flatMap((i) => [`layout.2.items.${i}.title`, `layout.2.items.${i}.description`]),
      'layout.3.header',
      'layout.3.description',
      ...[0, 1, 2].flatMap((i) => [`layout.3.items.${i}.value`, `layout.3.items.${i}.label`]),
      'layout.4.header',
      'layout.4.activity',
      'layout.4.conversation',
      'layout.4.health',
      'layout.4.value',
      'layout.4.label',
      'layout.5.header',
      ...fourRows.flatMap((i) =>
        ['name', 'price', 'description', 'benefits', 'link.label'].map(
          (field) => `layout.5.items.${i}.${field}`,
        ),
      ),
      'layout.6.header',
      ...[0, 1, 2, 3, 4].flatMap((i) => [
        `layout.6.items.${i}.question`,
        `layout.6.items.${i}.answer`,
      ]),
      'layout.6.supportText',
      'layout.6.supportLink.label',
      'layout.7.header',
      'layout.7.links.0.link.label',
      'layout.7.links.1.link.label',
      'layout.8.copyright',
      ...fourRows.flatMap((i) => [
        `layout.8.items.${i}.heading`,
        ...(i === 1 ? [0, 1, 2, 3, 4] : fourRows).map(
          (j) => `layout.8.items.${i}.links.${j}.link.label`,
        ),
      ]),
    ]
    const markers = page.locator('main [data-payload-path]')
    await expect(markers).toHaveCount(paths.length)
    expect(
      await markers.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-payload-path')).sort(),
      ),
    ).toEqual(paths.sort())
    await expect(page.locator('main [data-payload-rich-text]')).toHaveCount(12)
  })

  test('clicking a CMS field opens the edit popup', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.locator('[data-payload-path="hero.subheading"]').click()
    await expect(page.getByPlaceholder(editValuePlaceholder, { exact: true })).toBeVisible()
  })

  test('anchors rich text beside the click and flips above near the bottom', async ({ page }) => {
    await page.setViewportSize({ height: 800, width: 1280 })
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)
    const title = page.locator('[data-payload-path="layout.1.header"] h2')
    const popup = page.locator('dialog[data-annotation-popup]')

    for (const y of [200, 650]) {
      await title.evaluate(
        (el, y) => window.scrollBy(0, el.getBoundingClientRect().top - y + 10),
        y,
      )
      const field = (await title.boundingBox())!
      const x = Math.floor(field.x + field.width / 2)
      // Click at exact viewport coordinates, independent of subpixel text layout.
      await page.mouse.click(x, y)
      await expect(popup).toBeVisible()
      await expect
        .poll(async () => {
          const box = (await popup.boundingBox())!
          return Math.round(y === 200 ? box.y - y : y - box.y - box.height)
        })
        .toBe(20)
      const box = (await popup.boundingBox())!
      expect(Math.round(box.x + box.width / 2)).toBe(x)
      await page.keyboard.press('Escape')
      await expect(popup).toHaveCount(0)
    }
  })

  test('restores a staged rich text preview after reload and reverts it on deletion', async ({
    page,
  }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)
    const header = page.locator('[data-payload-path="layout.1.header"]')
    const title = header.locator('h2')
    const original = await title.innerText()
    await title.click()
    await page.getByLabel('Text segment 1', { exact: true }).fill('Local copy')
    await page.getByRole('button', { name: 'Apply changes', exact: true }).click()
    await expect(page.locator('dialog[data-annotation-popup]')).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(title).toHaveText('Local copy')
    await openToolbar(page)
    await title.click()
    await page.getByRole('button', { name: 'Delete edit' }).click()
    await expect(title).toHaveText(original)
  })

  test('clicking non-editable content leaves the edit popup closed', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.getByRole('img', { name: 'Spotify', exact: true }).click()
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
    await page.getByRole('img', { name: 'Spotify', exact: true }).click()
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

    await page.route('**/api/payloadcms-visual-editor', (route) =>
      route.fulfill({ json: { ok: true } }),
    )
    const submitted = page.waitForRequest('**/api/payloadcms-visual-editor')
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
    const save = toolbar.getByRole('button', { name: 'Save', exact: true })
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

  test('resizes to fit each toolbar mode without shifting its right edge', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    const toolbar = page.locator(toolbarSelector)
    const toggle = toolbar.getByRole('button', { name: 'Annotate mode', exact: true })
    const measure = () =>
      toggle.evaluate((button) => {
        const controls = button.closest<HTMLElement>('[data-toolbar-controls]')!
        const pill = controls.parentElement!.parentElement!
        const padding = parseFloat(getComputedStyle(pill).paddingInlineStart)
        return Math.abs(pill.offsetWidth - controls.offsetWidth - padding * 2)
      })
    await expect.poll(measure).toBeLessThan(2)

    const switchModes = () =>
      toggle.evaluate(async (button) => {
        const toolbar = button.closest('[data-agentation-toolbar]')!
        const read = () => {
          const { right, width } = toolbar.getBoundingClientRect()
          return { right, width }
        }
        const before = read()
        const frames: ReturnType<typeof read>[] = []
        const start = performance.now()
        if (button instanceof HTMLButtonElement) {
          button.click()
        }
        while (performance.now() - start < 350) {
          await new Promise<number>((resolve) => requestAnimationFrame(resolve))
          frames.push(read())
        }

        const after = read()
        const shift = Math.max(...frames.map(({ right }) => Math.abs(right - before.right)))
        const low = Math.min(before.width, after.width)
        const high = Math.max(before.width, after.width)
        return {
          interpolated: frames.some(({ width }) => width > low + 2 && width < high - 2),
          shift,
          widthChange: after.width - before.width,
        }
      })

    const collapse = await switchModes()
    expect(collapse.widthChange).toBeLessThan(-30)
    expect(collapse.shift).toBeLessThan(1)
    expect(collapse.interpolated).toBe(true)
    expect(await measure()).toBeLessThan(2)

    const expand = await switchModes()
    expect(expand.widthChange).toBeGreaterThan(30)
    expect(expand.shift).toBeLessThan(1)
    expect(expand.interpolated).toBe(true)
    expect(await measure()).toBeLessThan(2)
  })

  test('reveals sharp, full-size controls inside the expanding pill', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)

    const opener = page
      .locator(toolbarSelector)
      .getByRole('button', { name: 'Start feedback mode' })
    const reveal = await opener.evaluate(async (pill) => {
      const button = pill.querySelector('#toggle-annotate-mode button')!
      const controls = button.closest<HTMLElement>('[data-toolbar-controls]')!
      const viewport = controls.parentElement!
      if (pill instanceof HTMLElement) {
        pill.click()
      }

      const frames: { clipped: boolean; fullSize: boolean }[] = []
      const start = performance.now()
      while (performance.now() - start < 350) {
        await new Promise<number>((resolve) => requestAnimationFrame(resolve))
        const { filter, opacity, transform } = getComputedStyle(controls)
        frames.push({
          clipped: getComputedStyle(viewport).clipPath !== 'none',
          fullSize: opacity === '1' && filter === 'none' && transform === 'none',
        })
      }
      return {
        finishedUnclipped: !frames.at(-1)!.clipped,
        fullSizeThroughout: frames.every(({ fullSize }) => fullSize),
        startedClipped: frames[0].clipped,
      }
    })

    expect(reveal).toEqual({
      finishedUnclipped: true,
      fullSizeThroughout: true,
      startedClipped: true,
    })
  })

  test('logged in outside preview → no editable fields or toolbar', async ({ page }) => {
    await login(page)

    await page.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-payload-path]')).toHaveCount(0)
    await expect(page.locator(toolbarSelector)).toHaveCount(0)
  })
})
