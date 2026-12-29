import { describe, expect, it } from 'vitest'
import { buildBrief, readBrief, visibleItems } from '../handoff'
import { computeBoardBounds, createDemoMoodboard, parseBoardProjectJson, serializeBoardProject, serializeSwatchesToGpl } from '../boardModel'

describe('commission handoff', () => {
  it('excludes private images, credits and notes in handoff output only', () => {
    const board = createDemoMoodboard('./')
    board[0].private = true
    board[4].private = true
    const brief = readBrief({purpose:'头像', permission:'发布前请确认'})
    const text = buildBrief('白狐',brief,board,true)
    expect(text).toContain('头像')
    expect(text).toContain('参考图 2 张')
    expect(text).not.toContain('欢迎使用')
    expect(text).not.toContain('雪白')
    expect(text).not.toContain('.jpg')
    expect(serializeSwatchesToGpl('A',board)).not.toContain('雪白')
    const restored = parseBoardProjectJson(serializeBoardProject('白狐','dark-grid',board,brief))!
    expect(restored.brief).toEqual(brief)
    expect(restored.items).toHaveLength(7)
    expect(visibleItems(restored.items)).toHaveLength(4)
  })
  it('rejects arbitrary remote URLs, partial boards and duplicate IDs', () => {
    const items = createDemoMoodboard('./')
    const project = (value:unknown[]) => parseBoardProjectJson(JSON.stringify({items:value}))
    expect(project([items[0],null])).toBeNull()
    expect(project([{...items[0],src:'https://invalid.test/foo.jpg'}])).toBeNull()
    expect(project([items[1],items[1]])).toBeNull()
  })
  it('accounts for rotation in fit and export bounds', () => {
    const item = {...createDemoMoodboard('./')[0],x:0,y:0,width:200,height:100,rotation:90}
    const box = computeBoardBounds([item])!
    expect(box.width).toBeCloseTo(100)
    expect(box.height).toBeCloseTo(200)
    expect(box.minY).toBeCloseTo(-50)
  })
})
