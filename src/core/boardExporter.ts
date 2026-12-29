import { visibleItems } from './handoff'
import { computeBoardBounds, type BoardItem } from './boardModel'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Compress an uploaded or clipboard-pasted File into a portable data URL (<= 1600px long edge)
 * so .pawboard.json project files remain lightweight and 100% self-contained offline.
 */
export async function fileToPortableDataUrl(
  file: Blob,
  maxEdge = 1600,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    if (!img || !img.naturalWidth) {
      throw new Error('Failed to decode image file')
    }
    const sw = img.naturalWidth
    const sh = img.naturalHeight
    const scale = Math.min(1, maxEdge / Math.max(sw, sh))
    const w = Math.max(1, Math.round(sw * scale))
    const h = Math.max(1, Math.round(sh * scale))

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D unavailable')
    ctx.drawImage(img, 0, 0, w, h)

    const isPng = file.type === 'image/png' || file.type === 'image/webp'
    const dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9)
    return { dataUrl, width: w, height: h }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function drawMultilineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineHeight: number,
  maxHeight: number,
) {
  const paragraphs = text.split('\n')
  let curY = y
  for (const para of paragraphs) {
    const chars = Array.from(para)
    let line = ''
    for (const ch of chars) {
      const test = line + ch
      if (ctx.measureText(test).width > maxW && line) {
        if (curY > y + maxHeight) return
        ctx.fillText(line, x, curY)
        curY += lineHeight
        line = ch
      } else {
        line = test
      }
    }
    if (line) {
      if (curY > y + maxHeight) return
      ctx.fillText(line, x, curY)
      curY += lineHeight
    } else {
      curY += lineHeight * 0.6
    }
  }
}

/**
 * Export the full PawBoard moodboard (images, flips, grayscale, notes, swatches) as a crisp HD PNG Blob.
 */
export async function renderBoardToPngBlob(
  items: BoardItem[],
  bgHex: string,
  globalGrayscale = false,
  maxOutputEdge = 2400,
): Promise<Blob> {
  const shared = visibleItems(items)
  const bounds = computeBoardBounds(shared)
  if (!bounds) throw new Error('Board is empty')

  const pad = 48
  const rawW = bounds.width + pad * 2
  const rawH = bounds.height + pad * 2
  const scale = Math.min(2, maxOutputEdge / Math.max(rawW, rawH))
  const outW = Math.max(200, Math.round(rawW * scale))
  const outH = Math.max(200, Math.round(rawH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')

  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, outW, outH)

  ctx.save()
  ctx.scale(scale, scale)
  ctx.translate(-bounds.minX + pad, -bounds.minY + pad)

  const ordered = shared.sort((a, b) => a.zIndex - b.zIndex)
  for (const item of ordered) {
    ctx.save()
    const cx = item.x + item.width / 2
    const cy = item.y + item.height / 2
    ctx.translate(cx, cy)
    if (item.rotation) ctx.rotate((item.rotation * Math.PI) / 180)

    if (item.kind === 'image') {
      const img = await loadImage(item.src)
      if (!img) throw new Error('Missing reference')
      if (img) {
        ctx.globalAlpha = item.opacity
        if (item.grayscale || globalGrayscale) ctx.filter = 'grayscale(100%)'
        if (item.flipX) ctx.scale(-1, 1)
        ctx.beginPath()
        ctx.roundRect(-item.width / 2, -item.height / 2, item.width, item.height, 10)
        ctx.clip()
        ctx.drawImage(img, -item.width / 2, -item.height / 2, item.width, item.height)
      }
    } else if (item.kind === 'note') {
      ctx.fillStyle = item.bgColor
      ctx.beginPath()
      ctx.roundRect(-item.width / 2, -item.height / 2, item.width, item.height, 14)
      ctx.fill()
      ctx.fillStyle = item.textColor
      ctx.font = '600 15px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.textBaseline = 'top'
      drawMultilineText(
        ctx,
        item.text,
        -item.width / 2 + 16,
        -item.height / 2 + 16,
        item.width - 32,
        22,
        item.height - 32,
      )
    } else if (item.kind === 'swatch') {
      ctx.fillStyle = '#18181B'
      ctx.beginPath()
      ctx.roundRect(-item.width / 2, -item.height / 2, item.width, item.height, 14)
      ctx.fill()
      ctx.fillStyle = item.hex
      ctx.beginPath()
      ctx.roundRect(-item.width / 2 + 10, -item.height / 2 + 10, 56, item.height - 20, 10)
      ctx.fill()

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textBaseline = 'middle'
      ctx.fillText(item.hex.toUpperCase(), -item.width / 2 + 78, -8)
      ctx.fillStyle = '#A1A1AA'
      ctx.font = '600 12px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillText(item.label, -item.width / 2 + 78, 14, item.width - 88)
    }

    ctx.restore()
  }

  ctx.restore()

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Failed to export PNG'))
    }, 'image/png')
  })
}
