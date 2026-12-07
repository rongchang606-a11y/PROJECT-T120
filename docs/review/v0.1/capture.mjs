/* Review capture only. Uses the shipped artifact and the existing read-only QA state. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { aimAt, launch, startMatch, state, url, waitPhase } from '../../../scripts/chromium.mjs'

const output = new URL('../../../evidence/review-v0.1/', import.meta.url)
await mkdir(output, { recursive: true })
const release = JSON.parse(await readFile(new URL('../../../evidence/deployment.json', import.meta.url)))
const build = {}
for (const [asset, expected] of Object.entries(release.verified.sha256)) {
  const response = await fetch(new URL(asset, url))
  assert.equal(response.status, 200)
  const digest = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')
  assert.equal(digest, expected, asset)
  build[asset] = digest
}
const browser = await launch()
const entries = []
async function capture(filename, scene) {
  const viewport = { width: 1280, height: 800 }
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    recordVideo: { dir: output.pathname, size: viewport }
  })
  const page = await context.newPage()
  const video = page.video()
  const start = performance.now()
  const errors = []
  const mark = () => Number(((performance.now() - start) / 1000).toFixed(2))
  page.on('pageerror', error => errors.push(error.message))
  let details
  try {
    await page.goto(url)
    details = await scene(page, mark)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
  await video.saveAs(new URL(filename, output).pathname)
  await video.delete()
  entries.push({ filename, viewport, speed: 1, details })
}
try {
  await capture('vision-and-five-weapons.webm', async (page, mark) => {
    await page.locator('#range-start').click()
    await waitPhase(page, 'live')
    const checkTarget = (id, drawn) => page.waitForFunction(
      ({ id, drawn }) => window.t120.state().drawnActors.includes(id) === drawn, { id, drawn })
    const save = name => page.screenshot({ path: new URL(name, output).pathname })
    const heldShot = async ms => {
      await page.mouse.down({ button: 'left' })
      await page.waitForTimeout(ms)
      await page.mouse.up({ button: 'left' })
    }
    const checkpoints = {}
    await aimAt(page, 34, 13)
    await checkTarget(2, false)
    await heldShot(530)
    assert.ok((await state(page)).events.some(e => e.type === 'shot' && e.rays.some(r => r.wall)))
    checkpoints.blocked = mark()
    await save('vision-1-obstructed.png')
    await page.waitForTimeout(1050)
    await page.keyboard.down('KeyW')
    await page.waitForFunction(() => window.t120.state().player.y <= 7.7)
    await page.keyboard.up('KeyW')
    await aimAt(page, 34, 13)
    await checkTarget(2, true)
    checkpoints.peek = mark()
    await save('vision-2-visible.png')
    await page.waitForTimeout(1100)
    await aimAt(page, 11, 22)
    await checkTarget(2, false)
    checkpoints.turned = mark()
    await save('vision-3-turned.png')
    await page.waitForTimeout(1100)
    await page.keyboard.down('KeyS')
    await page.waitForFunction(() => window.t120.state().player.y >= 9.35)
    await page.keyboard.up('KeyS')
    await page.keyboard.down('KeyD')
    await page.waitForFunction(() => window.t120.state().player.x >= 16)
    await page.keyboard.up('KeyD')
    const weapons = {}
    for (const id of ['pistol', 'smg', 'rifle', 'shotgun', 'sniper']) {
      if (id === 'pistol') {
        await page.keyboard.press('Digit2')
      } else {
        await page.keyboard.press('Digit1')
        await page.waitForFunction(() => window.t120.state().player.slot === 0)
        await page.locator('#range-weapons-btn').click()
        await page.locator('#lab-weapons [data-gun='+id+']').click()
        await page.waitForTimeout(350)
        await page.locator('#lab .close').click()
      }
      await page.waitForFunction(id => {
        const p = window.t120.state().player
        return p.loadout[p.slot] === id
      }, id)
      await aimAt(page, 27, 8)
      const before = (await state(page)).events.at(-1)?.n ?? 0
      const t = mark()
      await page.mouse.down({ button: 'right' })
      await heldShot(id === 'sniper' ? 700 : 1130)
      await page.mouse.up({ button: 'right' })
      const shots = (await state(page)).events.filter(e=>e.type === 'shot' && e.weapon === id && e.n > before).length
      assert.ok(shots > 0, id)
      weapons[id] = { t, shots }
      await page.waitForTimeout(650)
    }
    return { preset: 'B', seed: (await state(page)).seed ?? 120, checkpoints, weapons }
  })

  await capture('team-command.webm', async (page, mark) => {
    await startMatch(page, 'CT', 'rifle')
    await waitPhase(page, 'live')
    await page.waitForTimeout(670)
    const before = (await state(page)).actors.slice(1, 5)
    await page.keyboard.press('KeyQ')
    await page.waitForTimeout(900)
    await page.locator('[data-call=B]').click()
    await page.waitForFunction(() => window.t120.state().events.some(e=>e.type==='command' && e.key==='B'))
    const order = mark()
    await page.waitForFunction(() => window.t120.state().actors.slice(1, 5).filter(a=>a.bot.mode==='指令支援').length >= 3)
    const reassigned = (await state(page)).actors.slice(1, 5).filter(a=>a.bot.mode==='指令支援').map(a=>a.id)
    await page.waitForTimeout(2400)
    const after = (await state(page)).actors.slice(1, 5)
    const teammates = before.map((a, i) => ({
      slot: a.id,
      distanceMoved: Number(Math.hypot(after[i].x - a.x, after[i].y - a.y).toFixed(2)),
      modeAfter: after[i].bot.mode
    }))
    assert.ok(teammates.filter(a=>a.distanceMoved>2).length>=3)
    await page.screenshot({ path: new URL('team-command.png', output).pathname })
    await page.waitForTimeout(3300)
    return { preset: 'B', command: 'B', order, reassigned, teammates }
  })
  await writeFile(new URL('capture.json', output), JSON.stringify({
    chromium: browser.version(), input: 'Playwright keyboard and mouse', build, entries
  }, null, 2)+'\n')
} finally {
  await browser.close()
}
