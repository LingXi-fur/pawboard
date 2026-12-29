import { describe, expect, it } from 'vitest'
import {
  autoArrangeMasonry,
  computeBoardBounds,
  computeFitViewport,
  createDemoMoodboard,
  parseBoardProjectJson,
  screenToWorld,
  serializeBoardProject,
  serializeSwatchesToGpl,
  zoomAroundPoint,
} from '../boardModel'

describe('PawBoard core geometry, masonry layout & project serialization', () => {
  it('keeps the world point under cursor strictly invariant when zooming', () => {
    const vp = { panX: 120, panY: -40, zoom: 1 }
    const cursorX = 520
    const cursorY = 340
    const before = screenToWorld(cursorX, cursorY, vp)

    const zoomed = zoomAroundPoint(vp, cursorX, cursorY, 2.25)
    const after = screenToWorld(cursorX, cursorY, zoomed)

    expect(after.x).toBeCloseTo(before.x, 4)
    expect(after.y).toBeCloseTo(before.y, 4)
  })

  it('computes accurate bounding box and fit-to-screen viewport', () => {
    const items = createDemoMoodboard('./')
    const bounds = computeBoardBounds(items)
    expect(bounds).not.toBeNull()
    expect(bounds!.minX).toBe(40)
    expect(bounds!.width).toBeGreaterThan(900)

    const fit = computeFitViewport(items, 1280, 720)
    expect(fit.zoom).toBeGreaterThan(0.15)
    expect(fit.zoom).toBeLessThanOrEqual(1.2)
  })

  it('neatly arranges unlocked items in masonry columns without mutating locked items', () => {
    const items = createDemoMoodboard('./')
    items[0].locked = true
    const lockedX = items[0].x
    const lockedY = items[0].y

    const packed = autoArrangeMasonry(items, 3, 20, 300)
    expect(packed[0].x).toBe(lockedX)
    expect(packed[0].y).toBe(lockedY)
    expect(packed[1].x).toBe(0)
    expect(packed[1].y).toBe(0)
  })

  it('round-trips .pawboard.json project files cleanly and rejects invalid JSON', () => {
    const items = createDemoMoodboard('./')
    const raw = serializeBoardProject('极兽聚外景参考板', 'neutral-grey', items)
    const parsed = parseBoardProjectJson(raw)
    expect(parsed).not.toBeNull()
    expect(parsed!.title).toBe('极兽聚外景参考板')
    expect(parsed!.bgTheme).toBe('neutral-grey')
    expect(parsed!.items).toHaveLength(items.length)

    expect(parseBoardProjectJson('{broken')).toBeNull()
    expect(parseBoardProjectJson('{"hello":1}')).toBeNull()
  })

  it('exports board color swatches to standard GIMP/Krita/Aseprite .gpl format', () => {
    const items = createDemoMoodboard('./')
    const gpl = serializeSwatchesToGpl('白茶狐配色板', items)
    expect(gpl).not.toBeNull()
    expect(gpl).toContain('GIMP Palette')
    expect(gpl).toContain('Name: 白茶狐配色板')
    expect(gpl).toMatch(/\d+\s+\d+\s+\d+\t/)

    expect(serializeSwatchesToGpl('Empty', [])).toBeNull()
  })
})
