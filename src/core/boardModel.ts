import { readBrief, type Brief } from './handoff'

export type CanvasBgTheme = 'dark-grid' | 'neutral-grey' | 'pure-dark' | 'cream-paper'

export interface BaseBoardItem {
  private?: boolean
  id: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  locked: boolean
  zIndex: number
}

export interface ImageBoardItem extends BaseBoardItem {
  kind: 'image'
  src: string
  label: string
  naturalWidth: number
  naturalHeight: number
  flipX: boolean
  grayscale: boolean
  showGuides?: boolean
  opacity: number // 0.15 .. 1
}

export interface NoteBoardItem extends BaseBoardItem {
  kind: 'note'
  text: string
  bgColor: string
  textColor: string
}

export interface SwatchBoardItem extends BaseBoardItem {
  kind: 'swatch'
  hex: string
  label: string
}

export type BoardItem = ImageBoardItem | NoteBoardItem | SwatchBoardItem

export interface BoardViewport {
  panX: number
  panY: number
  zoom: number
}

export interface BoardBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
  width: number
  height: number
}

export interface PawBoardProjectFile {
  brief?: Brief
  version: 1
  title: string
  bgTheme: CanvasBgTheme
  exportedAt: string
  items: BoardItem[]
}

export const MIN_ZOOM = 0.15
export const MAX_ZOOM = 4.0

export const CANVAS_BG_META: Record<
  CanvasBgTheme,
  { zh: string; en: string; hex: string; isLight: boolean }
> = {
  'dark-grid': { zh: '暗夜点阵', en: 'Dark Grid', hex: '#141519', isLight: false },
  'neutral-grey': { zh: '画师中灰', en: 'Neutral Grey', hex: '#3F424A', isLight: false },
  'pure-dark': { zh: '纯净暗房', en: 'Pure Dark', hex: '#09090B', isLight: false },
  'cream-paper': { zh: '暖白画纸', en: 'Warm Paper', hex: '#F6F3EC', isLight: true },
}

export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z * 1000) / 1000))
}

/**
 * Convert a viewport-local screen pixel coordinate into infinite world canvas coordinates.
 */
export function screenToWorld(
  screenX: number,
  screenY: number,
  vp: BoardViewport,
): { x: number; y: number } {
  return {
    x: (screenX - vp.panX) / vp.zoom,
    y: (screenY - vp.panY) / vp.zoom,
  }
}

/**
 * Zoom smoothly while keeping the world point under (screenX, screenY) strictly fixed (Figma / PureRef feel).
 */
export function zoomAroundPoint(
  vp: BoardViewport,
  screenX: number,
  screenY: number,
  targetZoom: number,
): BoardViewport {
  const nextZoom = clampZoom(targetZoom)
  const worldBefore = screenToWorld(screenX, screenY, vp)
  return {
    zoom: nextZoom,
    panX: screenX - worldBefore.x * nextZoom,
    panY: screenY - worldBefore.y * nextZoom,
  }
}

/**
 * Compute world-space bounding box enclosing all board items.
 */
export function computeBoardBounds(items: BoardItem[]): BoardBounds | null {
  if (items.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const it of items) {
    const angle = it.rotation * Math.PI / 180
    const dx = (Math.abs(Math.cos(angle)) * it.width + Math.abs(Math.sin(angle)) * it.height - it.width) / 2
    const dy = (Math.abs(Math.cos(angle)) * it.height + Math.abs(Math.sin(angle)) * it.width - it.height) / 2
    minX = Math.min(minX, it.x - dx)
    minY = Math.min(minY, it.y - dy)
    maxX = Math.max(maxX, it.x + it.width + dx)
    maxY = Math.max(maxY, it.y + it.height + dy)
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  }
}

/**
 * Compute viewport pan & zoom so all items fit comfortably inside the visible screen.
 */
export function computeFitViewport(
  items: BoardItem[],
  viewportW: number,
  viewportH: number,
  padding = 88,
): BoardViewport {
  const bounds = computeBoardBounds(items)
  if (!bounds || viewportW <= 0 || viewportH <= 0) {
    return { panX: 0, panY: 0, zoom: 1 }
  }
  const availW = Math.max(120, viewportW - padding * 2)
  const availH = Math.max(120, viewportH - padding * 2)
  const zoom = clampZoom(Math.min(1.2, availW / bounds.width, availH / bounds.height))
  const panX = (viewportW - bounds.width * zoom) / 2 - bounds.minX * zoom
  const panY = (viewportH - bounds.height * zoom) / 2 - bounds.minY * zoom
  return { panX, panY, zoom }
}

/**
 * PureRef-style tidy masonry pack: neatly arranges all unlocked items into balanced columns.
 */
export function autoArrangeMasonry(
  items: BoardItem[],
  columns = 3,
  gap = 24,
  targetColWidth = 340,
): BoardItem[] {
  const cols = Math.max(1, Math.min(6, columns))
  const colHeights = new Array<number>(cols).fill(0)

  const sorted = [...items].sort((a, b) => a.zIndex - b.zIndex)
  return sorted.map((item) => {
    if (item.locked) return { ...item }

    // Find shortest column
    let bestCol = 0
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[bestCol]) bestCol = c
    }

    const scale = item.kind === 'swatch' ? 1 : targetColWidth / Math.max(80, item.width)
    const nextW = item.kind === 'swatch' ? Math.min(item.width, targetColWidth) : targetColWidth
    const nextH =
      item.kind === 'swatch' ? item.height : Math.max(110, Math.round(item.height * scale))

    const x = bestCol * (targetColWidth + gap)
    const y = colHeights[bestCol]
    colHeights[bestCol] += nextH + gap

    return {
      ...item,
      x,
      y,
      width: nextW,
      height: nextH,
      rotation: 0,
    }
  })
}

export function createDemoMoodboard(baseUrl = './'): BoardItem[] {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return [
    {
      id: 'demo-img-1',
      kind: 'image',
      x: 40,
      y: 40,
      width: 340,
      height: 340,
      naturalWidth: 1024,
      naturalHeight: 1024,
      rotation: 0,
      flipX: false,
      grayscale: false,
      opacity: 1,
      locked: false,
      zIndex: 1,
      src: `${prefix}demo/DSC_8012.jpg`,
      label: '极地白狐 · 主参考',
    },
    {
      id: 'demo-img-2',
      kind: 'image',
      x: 408,
      y: 40,
      width: 320,
      height: 320,
      naturalWidth: 1024,
      naturalHeight: 1024,
      rotation: 0,
      flipX: false,
      grayscale: false,
      opacity: 1,
      locked: false,
      zIndex: 2,
      src: `${prefix}demo/DSC_8019.jpg`,
      label: '炽焰柴狼 · 构图参考',
    },
    {
      id: 'demo-img-3',
      kind: 'image',
      x: 756,
      y: 40,
      width: 320,
      height: 320,
      naturalWidth: 1024,
      naturalHeight: 1024,
      rotation: 0,
      flipX: false,
      grayscale: false,
      opacity: 1,
      locked: false,
      zIndex: 3,
      src: `${prefix}demo/DSC_8025.jpg`,
      label: '星云雪豹 · 霓虹光效',
    },
    {
      id: 'demo-note-1',
      private: true,
      kind: 'note',
      x: 40,
      y: 404,
      width: 340,
      height: 156,
      rotation: 0,
      locked: false,
      zIndex: 4,
      text: '🐾 欢迎使用 PawBoard 网页版 PureRef！\n• 支持直接拖入多图 或 Ctrl/⌘+V 剪贴板粘贴\n• 滚轮缩放 · 拖空白处平移 · 点「吸色 I」直接从图上吸毛色\n• 选中图片按 H 水平镜像 / G 灰度检查明度 / P 一键整齐排布',
      bgColor: '#FEF3C7',
      textColor: '#292524',
    },
    {
      id: 'demo-swatch-1',
      kind: 'swatch',
      x: 408,
      y: 386,
      width: 196,
      height: 82,
      rotation: 0,
      locked: false,
      zIndex: 5,
      hex: '#F4F6FA',
      label: '主毛 · 雪白',
    },
    {
      id: 'demo-swatch-2',
      kind: 'swatch',
      x: 622,
      y: 386,
      width: 196,
      height: 82,
      rotation: 0,
      locked: false,
      zIndex: 6,
      hex: '#AEDBF5',
      label: '冰蓝围巾/异瞳',
    },
    {
      id: 'demo-swatch-3',
      kind: 'swatch',
      x: 836,
      y: 386,
      width: 196,
      height: 82,
      rotation: 0,
      locked: false,
      zIndex: 7,
      hex: '#E59546',
      label: '炽焰狐狸橘',
    },
  ]
}

export function serializeBoardProject(
  title: string,
  bgTheme: CanvasBgTheme,
  items: BoardItem[],
  brief?: Brief,
): string {
  const payload: PawBoardProjectFile = {
    brief,
    version: 1,
    title: title.trim() || 'PawBoard Moodboard',
    bgTheme,
    exportedAt: new Date().toISOString(),
    items,
  }
  return JSON.stringify(payload, null, 2)
}

export function parseBoardProjectJson(raw: string): PawBoardProjectFile | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PawBoardProjectFile>
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) return null
    if ((parsed.version != null && parsed.version !== 1) || parsed.items.length > 2000) return null
    const ids = new Set<string>()
    for (const it of parsed.items) {
      if (!it || typeof it.id !== 'string' || !it.id || ids.has(it.id)) return null
      ids.add(it.id)
      if (![it.x, it.y, it.zIndex, it.rotation, it.width, it.height].every(Number.isFinite)
        || it.width <= 0 || it.height <= 0 || typeof it.locked !== 'boolean'
        || (it.private != null && typeof it.private !== 'boolean')) return null
      const color = (value: unknown) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
      if (it.kind === 'image') {
        if (typeof it.src !== 'string' || typeof it.label !== 'string' || !Number.isFinite(it.opacity)
          || !Number.isFinite(it.naturalWidth) || !Number.isFinite(it.naturalHeight)
          || it.naturalWidth <= 0 || it.naturalHeight <= 0) return null
        // Only the three bundled references and embedded raster images belong in a project.
        if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(it.src)
          && !/^(?:\.\/|\/pawboard\/|\/)?demo\/DSC_(8012|8019|8025)\.jpg$/.test(it.src)) return null
      } else if (it.kind === 'swatch') {
        if (!color(it.hex) || typeof it.label !== 'string') return null
      } else if (it.kind === 'note') {
        if (typeof it.text !== 'string' || !color(it.bgColor) || !color(it.textColor)) return null
      } else return null
    }
    const bgTheme: CanvasBgTheme =
      parsed.bgTheme && Object.hasOwn(CANVAS_BG_META, parsed.bgTheme) ? parsed.bgTheme : 'dark-grid'
    return {
      version: 1,
      title: typeof parsed.title === 'string' ? parsed.title : 'Imported Board',
      bgTheme,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      items: parsed.items,
      brief: readBrief(parsed.brief),
    }
  } catch {
    return null
  }
}

/**
 * Export all SwatchBoardItems on the moodboard into a standard GIMP/Krita/Aseprite `.gpl` palette file.
 */
export function serializeSwatchesToGpl(title: string, items: BoardItem[]): string | null {
  const swatches = items.filter((i): i is SwatchBoardItem => i.kind === 'swatch' && !i.private)
  if (swatches.length === 0) return null

  const cleanName = (title || 'PawBoard Palette').replace(/[\r\n]+/g, ' ').trim()
  const lines = [
    'GIMP Palette',
    `Name: ${cleanName}`,
    'Columns: 4',
    '# Exported by PawBoard (https://lingxi-fur.github.io/pawboard/)',
  ]
  for (const sw of swatches) {
    const clean = sw.hex.replace(/^#/, '')
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) continue
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    const label = (sw.label || sw.hex).replace(/[\r\n]+/g, ' ').trim()
    lines.push(
      `${String(r).padStart(3, ' ')} ${String(g).padStart(3, ' ')} ${String(b).padStart(3, ' ')}\t${label}`,
    )
  }
  return lines.length > 4 ? `${lines.join('\n')}\n` : null
}
