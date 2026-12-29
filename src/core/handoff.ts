import type { BoardItem } from './boardModel'

export const fields = [
  { key: 'purpose', zh: '用途与交付', en: 'Use and files', hint: '头像 / 立牌、数量、尺寸、文件格式、交付日', example: 'Icon, dimensions, file format, due date' },
  { key: 'must', zh: '必须保留', en: 'Must keep', hint: '例如双眼不同色，粉色领巾，右耳缺口', example: 'Markings, eye colors, accessories' },
  { key: 'avoid', zh: '请避免', en: 'Avoid', hint: '例如不要遮住尾尖，不要加文字', example: 'What to leave out' },
  { key: 'credit', zh: '参考来源与署名', en: 'References and credit', hint: '设定原作者、毛摄署名、哪张只参考动作', example: 'Creator and photographer credits, reference scope' },
  { key: 'permission', zh: '发布与使用范围', en: 'Permission to share', hint: '能否公开草稿、成图、印制或商用', example: 'Posting drafts, public portfolio, printing, commercial use' },
] as const
export type Brief = Record<typeof fields[number]['key'], string>
export function readBrief(raw?: Partial<Brief>): Brief {
  const brief: Brief = { purpose: '', must: '', avoid: '', credit: '', permission: '' }
  for (const { key } of fields) {
    const value = raw?.[key]
    if (typeof value === 'string') brief[key] = value.slice(0, 800)
  }
  return brief
}

export function visibleItems(items: BoardItem[]) {
  return items.filter(item => !item.private)
}

export function buildBrief(title: string, brief: Brief, items: BoardItem[], zh: boolean) {
  const allowed = visibleItems(items)
  const lines = [title.trim() || (zh ? '约稿说明' : 'Commission brief')]
  for (const field of fields) {
    const value = brief[field.key].trim()
    if (value) lines.push((zh ? field.zh : field.en) + '\n' + value)
  }
  const notes: string[] = []
  const palette: string[] = []
  for (const i of allowed) {
    if (i.kind === 'note' && i.text.trim()) notes.push(i.text.trim())
    if (i.kind === 'swatch') palette.push((i.label + ' ' + i.hex.toUpperCase()).trim())
  }
  if (palette.length) lines.push([zh ? '配色' : 'Colors', ...palette].join('\n'))
  if (notes.length) lines.push([zh ? '补充说明' : 'Notes', ...notes].join('\n'))
  const count = allowed.filter(i => i.kind === 'image').length
  if (count) lines.push(zh ? '另附参考图 ' + count + ' 张' : count + ' references attached separately')
  return lines.join('\n\n')
}
