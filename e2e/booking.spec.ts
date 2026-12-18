import { expect, test, type Page } from '@playwright/test'

async function openFreeDay(page: Page) {
  await page.goto('/')
  await expect(page.getByText('Синхронизация команды')).toBeVisible()
  const next = page.getByRole('button', { name: 'Следующий день', exact: true }).first()
  await next.click()
  await next.click()
  await expect(page.getByText('На этот день пока нет броней')).toBeVisible()
}

test('two tabs compete for one interval and the second keeps its draft', async ({
  page,
  context,
}) => {
  const other = await context.newPage()
  for (const tab of [page, other]) {
    await openFreeDay(tab)
    await tab.getByRole('button', { name: 'Забронировать с 12:00' }).click()
    await tab.getByLabel('Название встречи').fill(tab === page ? 'Первая' : 'Черновик')
  }
  await page.getByRole('button', { name: 'Забронировать', exact: true }).click()
  await expect(page.getByText('Первая')).toBeVisible()

  const response = other.waitForResponse((r) => r.request().method() === 'POST')
  await other.getByRole('button', { name: 'Забронировать', exact: true }).click()
  expect((await response).status()).toBe(409)
  await expect(other.getByRole('alert')).toContainText('только что заняли')
  await expect(other.getByLabel('Название встречи')).toHaveValue('Черновик')
  await expect(other.getByLabel('Начало')).toHaveValue('12:00')
  await expect(other.getByLabel('Окончание')).toHaveValue('13:00')
  await other.getByRole('button', { name: /Выбрать \d/ }).click()
  await other.getByRole('button', { name: 'Забронировать', exact: true }).click()
  await expect(other.getByText('Черновик')).toBeVisible()
  await expect(other.getByText('Первая')).toBeVisible()
})

test('mobile booking, validation, editing without self-conflict and confirmed deletion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await openFreeDay(page)
  await page.getByText('Новая бронь').click()
  await page.getByLabel('Название встречи').fill('Демо')
  await page.getByLabel('Начало').fill('10:15')
  await page.getByLabel('Окончание').fill('10:44')
  const submit = page.getByRole('button', { name: 'Забронировать', exact: true })
  await expect(submit).toBeDisabled()
  await page.getByLabel('Окончание').fill('10:45')
  await submit.click()
  await page.getByText('Демо', { exact: true }).click()
  await page.getByLabel('Название встречи').fill('Обсуждение')
  await page.getByText('Сохранить', { exact: true }).click()
  await page.getByText('Обсуждение').click()
  await page.getByRole('button', { name: 'Удалить бронь' }).click()
  await page.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByText('На этот день пока нет броней')).toBeVisible()
})

test('recovers after a storage failure on the mock server', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Синхронизация команды')).toBeVisible()
  const restore = await page.evaluateHandle(() => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage')!
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Storage is unavailable')
      },
    })
    return () => {
      Object.defineProperty(window, 'localStorage', original)
    }
  })
  await page.getByLabel('Следующий день', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить')
  await restore.evaluate((reset) => reset())
  await page.getByText('Попробовать снова').click()
  await expect(page.getByText('Демо продукта')).toBeVisible()
})

test('drag preview, 2-hour limit, Escape and 24-hour time in a US browser', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'en-US' })
  await openFreeDay(page)
  const rect = await page.locator('.track').boundingBox()
  if (!rect) throw new Error('Timeline not found')
  const x = rect.x + rect.width / 2
  const y = (hour: number) => rect.y + ((hour - 9) / 9) * rect.height
  await page.mouse.move(x, y(13.1))
  await page.mouse.down()
  await page.mouse.move(x, y(16), { steps: 10 })
  await expect(page.locator('.selection')).toContainText('Максимум 2 часа')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.mouse.move(x, y(15))
  await page.mouse.down()
  await page.mouse.move(x, y(13.5), { steps: 10 })
  await page.mouse.up()
  await expect(page.getByLabel('Начало', { exact: true })).toHaveValue('13:30')
  await expect(page.getByLabel('Окончание', { exact: true })).toHaveValue('15:00')
  await expect(page.locator('.date-field')).toHaveText(/[а-я]+, [а-я]+/)
  await expect(page.locator('input[type=time], input[type=date]')).toHaveCount(0)
  await page.getByLabel('Начало', { exact: true }).fill('1415')
  await expect(page.getByLabel('Окончание', { exact: true })).toHaveValue('15:45')
  await page.close()
})

test('choose both times by clicking the digits and keep the form open on Escape', async ({
  page,
}) => {
  await openFreeDay(page)
  await page.getByText('Новая бронь').click()
  const start = page.getByRole('combobox', { name: 'Начало' })
  const end = page.getByRole('combobox', { name: 'Окончание' })
  const digits = { position: { x: 18, y: 18 } }
  await start.click(digits)
  await page.getByRole('option', { name: '14:30' }).click()
  await end.click(digits)
  await page.getByRole('option', { name: '16:00' }).click()
  await expect(start).toHaveValue('14:30')
  await expect(end).toHaveValue('16:00')
  await end.click(digits)
  await expect(page.getByRole('option', { selected: true })).toHaveText('16:00')
  await end.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
  await end.press('ArrowDown')
  await end.press('ArrowDown')
  await end.press('Enter')
  await expect(end).toHaveValue('16:15')
})
