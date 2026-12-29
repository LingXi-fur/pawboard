<script setup lang="ts">
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  Contrast,
  Copy,
  Download,
  ExternalLink,
  FlipHorizontal2,
  FolderOpen,
  Globe,
  ImagePlus,
  LayoutGrid,
  Lock,
  Maximize,
  Palette,
  Pipette,
  RotateCw,
  Save,
  StickyNote,
  Trash2,
  Unlock,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { fileToPortableDataUrl, renderBoardToPngBlob } from './core/boardExporter'
import {
  autoArrangeMasonry,
  CANVAS_BG_META,
  computeFitViewport,
  createDemoMoodboard,
  parseBoardProjectJson,
  screenToWorld,
  serializeBoardProject,
  serializeSwatchesToGpl,
  zoomAroundPoint,
  type BoardItem,
  type BoardViewport,
  type CanvasBgTheme,
  type ImageBoardItem,
  type NoteBoardItem,
  type SwatchBoardItem,
} from './core/boardModel'
import { useLocale } from './i18n'

const { t, isZh, toggleLocale } = useLocale()

const LOGO_URL = `${import.meta.env.BASE_URL}favicon.svg`
const REPO_URL = 'https://github.com/LingXi-fur/pawboard'
const DISCUSSIONS_URL = `${REPO_URL}/discussions`
const FEEDBACK_URL = 'https://lingxi-fur.github.io/?app=pawboard#feedback'
const HUB_URL = 'https://lingxi-fur.github.io/'

const boardTitle = ref('我的兽设 / 外景灵感板')
const bgTheme = ref<CanvasBgTheme>('dark-grid')
const globalGrayscale = ref(false)
const eyedropperMode = ref(false)
const isDraggingFiles = ref(false)
const toastText = ref('')
const copiedHex = ref('')
const shortcutsOpen = ref(false)

function exportGplPalette() {
  const gpl = serializeSwatchesToGpl(boardTitle.value, items.value)
  if (!gpl) {
    showToast(t('画板上还没有色卡！先按 I 键吸色或点击 +色卡', 'No swatches yet! Press I to eyedrop colors first.'))
    return
  }
  const blob = new Blob([gpl], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(boardTitle.value || 'PawBoard').replace(/[\\/:*?"<>|\s]+/g, '_')}.gpl`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1200)
  showToast(t('🎨 已导出 .gpl 色板（可直接导入 Krita / GIMP / Aseprite）！', '🎨 Exported .gpl palette for Krita / GIMP / Aseprite!'))
}

const items = ref<BoardItem[]>(createDemoMoodboard(import.meta.env.BASE_URL))
const selectedId = ref<string | null>(null)
const viewport = reactive<BoardViewport>({ panX: 80, panY: 76, zoom: 0.92 })

const stageRef = ref<HTMLDivElement | null>(null)
const imageInputRef = ref<HTMLInputElement | null>(null)
const projectInputRef = ref<HTMLInputElement | null>(null)

const selectedItem = computed(() => items.value.find((i) => i.id === selectedId.value) ?? null)
const orderedItems = computed(() => [...items.value].sort((a, b) => a.zIndex - b.zIndex))
const maxZ = computed(() => items.value.reduce((acc, cur) => Math.max(acc, cur.zIndex), 1))

const bgMeta = computed(() => CANVAS_BG_META[bgTheme.value])

const stageStyle = computed(() => {
  if (bgTheme.value === 'dark-grid') {
    return {
      backgroundColor: '#141519',
      backgroundImage: 'radial-gradient(rgba(255,255,255,0.11) 1px, transparent 1px)',
      backgroundSize: `${Math.max(12, Math.round(24 * viewport.zoom))}px ${Math.max(12, Math.round(24 * viewport.zoom))}px`,
      backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
    }
  }
  return {
    backgroundColor: bgMeta.value.hex,
  }
})

let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast(msg: string) {
  toastText.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toastText.value = ''), 2600)
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}

function getViewportCenterWorld(): { x: number; y: number } {
  const el = stageRef.value
  const w = el?.clientWidth || window.innerWidth
  const h = el?.clientHeight || window.innerHeight
  return screenToWorld(w / 2, h / 2, viewport)
}

async function addImageFiles(files: FileList | File[], dropScreenPt?: { x: number; y: number }) {
  const valid = Array.from(files).filter((f) => f.type.startsWith('image/'))
  if (!valid.length) return

  const anchor = dropScreenPt
    ? screenToWorld(dropScreenPt.x, dropScreenPt.y, viewport)
    : getViewportCenterWorld()

  for (let i = 0; i < valid.length; i++) {
    const file = valid[i]
    try {
      const { dataUrl, width, height } = await fileToPortableDataUrl(file, 1600)
      const scale = Math.min(1, 360 / Math.max(width, height))
      const cardW = Math.max(120, Math.round(width * scale))
      const cardH = Math.max(120, Math.round(height * scale))
      const item: ImageBoardItem = {
        id: nextId('img'),
        kind: 'image',
        x: Math.round(anchor.x - cardW / 2 + i * 32),
        y: Math.round(anchor.y - cardH / 2 + i * 28),
        width: cardW,
        height: cardH,
        naturalWidth: width,
        naturalHeight: height,
        rotation: 0,
        flipX: false,
        grayscale: false,
        opacity: 1,
        locked: false,
        zIndex: maxZ.value + 1,
        src: dataUrl,
        label: file.name || 'Pasted Image',
      }
      items.value.push(item)
      selectedId.value = item.id
    } catch {
      // skip invalid file
    }
  }
  showToast(t(`已添加 ${valid.length} 张参考图到画板`, `Added ${valid.length} image(s)`))
}

function addStickyNote() {
  const c = getViewportCenterWorld()
  const note: NoteBoardItem = {
    id: nextId('note'),
    kind: 'note',
    x: Math.round(c.x - 140),
    y: Math.round(c.y - 75),
    width: 280,
    height: 150,
    rotation: 0,
    locked: false,
    zIndex: maxZ.value + 1,
    text: t('✏️ 双击或在底部栏编辑备注（例：左耳缺口、外景光位参考）', '✏️ Edit your reference note here...'),
    bgColor: '#FEF3C7',
    textColor: '#292524',
  }
  items.value.push(note)
  selectedId.value = note.id
}

function addSwatch(hex = '#38BDF8', label?: string, pos?: { x: number; y: number }) {
  const c = pos || getViewportCenterWorld()
  const sw: SwatchBoardItem = {
    id: nextId('sw'),
    kind: 'swatch',
    x: Math.round(c.x - 95),
    y: Math.round(c.y - 40),
    width: 196,
    height: 80,
    rotation: 0,
    locked: false,
    zIndex: maxZ.value + 1,
    hex: hex.toUpperCase(),
    label: label || t('参考毛色', 'Swatch'),
  }
  items.value.push(sw)
  selectedId.value = sw.id
}

// --- Pointer Pan, Drag Item & Proportional Corner Resize ---
type InteractionMode = 'none' | 'pan' | 'drag' | 'resize'
let interaction: InteractionMode = 'none'
let dragStartX = 0
let dragStartY = 0
let origPanX = 0
let origPanY = 0
let origItemX = 0
let origItemY = 0
let origItemW = 0
let origItemH = 0
let activeItemRef: BoardItem | null = null
const spacePressed = ref(false)

function onStagePointerDown(e: PointerEvent) {
  if (e.button === 1 || spacePressed.value || e.target === stageRef.value) {
    if (e.target === stageRef.value && !spacePressed.value && e.button === 0) {
      selectedId.value = null
    }
    interaction = 'pan'
    dragStartX = e.clientX
    dragStartY = e.clientY
    origPanX = viewport.panX
    origPanY = viewport.panY
  }
}

function sampleColorFromImageItem(item: ImageBoardItem, e: MouseEvent) {
  const target = e.currentTarget as HTMLElement | null
  const imgEl = target?.querySelector('img') as HTMLImageElement | null
  if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return

  const rect = imgEl.getBoundingClientRect()
  let relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
  if (item.flipX) relX = 1 - relX

  const c = document.createElement('canvas')
  c.width = imgEl.naturalWidth
  c.height = imgEl.naturalHeight
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(imgEl, 0, 0)
  const px = Math.min(imgEl.naturalWidth - 1, Math.floor(relX * imgEl.naturalWidth))
  const py = Math.min(imgEl.naturalHeight - 1, Math.floor(relY * imgEl.naturalHeight))
  const d = ctx.getImageData(px, py, 1, 1).data
  const hex =
    '#' +
    [d[0], d[1], d[2]]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()

  addSwatch(hex, t('吸取色', 'Picked'), { x: item.x + item.width + 115, y: item.y + 42 })
  eyedropperMode.value = false
  showToast(t(`🎯 已吸色 ${hex} 并生成色卡！`, `🎯 Sampled ${hex}!`))
}

function onItemPointerDown(item: BoardItem, e: PointerEvent) {
  if (spacePressed.value || e.button === 1) return // allow space-pan over items
  e.stopPropagation()

  if (eyedropperMode.value && item.kind === 'image') {
    sampleColorFromImageItem(item, e)
    return
  }

  selectedId.value = item.id
  if (item.locked) return

  // Allow direct textarea editing inside sticky notes without hijacking drag
  if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return

  item.zIndex = maxZ.value + 1
  interaction = 'drag'
  activeItemRef = item
  dragStartX = e.clientX
  dragStartY = e.clientY
  origItemX = item.x
  origItemY = item.y
}

function onResizeHandleDown(item: BoardItem, e: PointerEvent) {
  if (item.locked) return
  e.stopPropagation()
  selectedId.value = item.id
  interaction = 'resize'
  activeItemRef = item
  dragStartX = e.clientX
  dragStartY = e.clientY
  origItemW = item.width
  origItemH = item.height
}

function onWindowPointerMove(e: PointerEvent) {
  if (interaction === 'none') return
  const dx = e.clientX - dragStartX
  const dy = e.clientY - dragStartY

  if (interaction === 'pan') {
    viewport.panX = origPanX + dx
    viewport.panY = origPanY + dy
  } else if (interaction === 'drag' && activeItemRef) {
    activeItemRef.x = Math.round(origItemX + dx / viewport.zoom)
    activeItemRef.y = Math.round(origItemY + dy / viewport.zoom)
  } else if (interaction === 'resize' && activeItemRef) {
    const deltaW = dx / viewport.zoom
    const nextW = Math.max(100, Math.round(origItemW + deltaW))
    if (activeItemRef.kind === 'image') {
      const ratio = origItemH / Math.max(1, origItemW)
      activeItemRef.width = nextW
      activeItemRef.height = Math.max(80, Math.round(nextW * ratio))
    } else {
      activeItemRef.width = nextW
      activeItemRef.height = Math.max(72, Math.round(origItemH + dy / viewport.zoom))
    }
  }
}

function onWindowPointerUp() {
  interaction = 'none'
  activeItemRef = null
}

function onStageWheel(e: WheelEvent) {
  e.preventDefault()
  const rect = stageRef.value?.getBoundingClientRect()
  const sx = e.clientX - (rect?.left ?? 0)
  const sy = e.clientY - (rect?.top ?? 0)
  const factor = e.deltaY < 0 ? 1.12 : 0.89
  const next = zoomAroundPoint(viewport, sx, sy, viewport.zoom * factor)
  viewport.panX = next.panX
  viewport.panY = next.panY
  viewport.zoom = next.zoom
}

// --- Toolbar & Keyboard Commands ---
function fitAllToScreen() {
  const el = stageRef.value
  const fit = computeFitViewport(
    items.value,
    el?.clientWidth || window.innerWidth,
    el?.clientHeight || window.innerHeight,
    92,
  )
  viewport.panX = fit.panX
  viewport.panY = fit.panY
  viewport.zoom = fit.zoom
}

function tidyMasonry() {
  items.value = autoArrangeMasonry(items.value, 3, 24, 330)
  fitAllToScreen()
  showToast(t('✨ 已自动整齐排布画板！', '✨ Auto-arranged board!'))
}

function deleteSelected() {
  if (!selectedItem.value) return
  items.value = items.value.filter((i) => i.id !== selectedItem.value!.id)
  selectedId.value = null
}

function bringSelectedToFront() {
  if (!selectedItem.value) return
  selectedItem.value.zIndex = maxZ.value + 1
}

function sendSelectedToBack() {
  if (!selectedItem.value) return
  const minZ = items.value.reduce((acc, cur) => Math.min(acc, cur.zIndex), 1)
  selectedItem.value.zIndex = minZ - 1
}

function duplicateSelected() {
  const cur = selectedItem.value
  if (!cur) return
  const copy = JSON.parse(JSON.stringify(cur)) as BoardItem
  copy.id = nextId(cur.kind)
  copy.x += 36
  copy.y += 36
  copy.locked = false
  copy.zIndex = maxZ.value + 1
  items.value.push(copy)
  selectedId.value = copy.id
}

async function copyHex(hex: string) {
  try {
    await navigator.clipboard.writeText(hex)
    copiedHex.value = hex
    setTimeout(() => (copiedHex.value = ''), 1600)
  } catch {
    // ignore
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function exportMoodboardPng() {
  if (!items.value.length) return
  try {
    showToast(t('正在本地渲染 2400px 高清合图...', 'Rendering 2400px moodboard PNG...'))
    const blob = await renderBoardToPngBlob(items.value, bgMeta.value.hex, globalGrayscale.value, 2400)
    const safe = (boardTitle.value || 'PawBoard').replace(/[\\/:*?"<>|\s]+/g, '_')
    triggerDownload(blob, `${safe}_Moodboard.png`)
    showToast(t('✅ 高清灵感板 PNG 导出成功！', '✅ Exported HD PNG!'))
  } catch {
    showToast(t('导出失败，请重试', 'Export failed'))
  }
}

function saveProjectFile() {
  const json = serializeBoardProject(boardTitle.value, bgTheme.value, items.value)
  const safe = (boardTitle.value || 'PawBoard').replace(/[\\/:*?"<>|\s]+/g, '_')
  triggerDownload(
    new Blob([json], { type: 'application/json;charset=utf-8' }),
    `${safe}.pawboard.json`,
  )
  showToast(t('💾 已保存单文件工程 (.pawboard.json)', '💾 Saved .pawboard.json project!'))
}

async function onLoadProjectFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const parsed = parseBoardProjectJson(await file.text())
  if (!parsed) {
    showToast(t('无效的 .pawboard.json 文件', 'Invalid .pawboard.json file'))
    return
  }
  boardTitle.value = parsed.title
  bgTheme.value = parsed.bgTheme
  items.value = parsed.items
  selectedId.value = null
  setTimeout(fitAllToScreen, 40)
  showToast(t(`已载入工程「${parsed.title}」(${parsed.items.length} 项)`, `Loaded "${parsed.title}"`))
}

function onPaste(e: ClipboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
  const clipItems = Array.from(e.clipboardData?.items ?? [])
  const imgFiles = clipItems
    .filter((i) => i.type.startsWith('image/'))
    .map((i) => i.getAsFile())
    .filter((f): f is File => Boolean(f))
  if (imgFiles.length > 0) {
    e.preventDefault()
    void addImageFiles(imgFiles)
  }
}

function onDropFiles(e: DragEvent) {
  isDraggingFiles.value = false
  if (e.dataTransfer?.files?.length) {
    const rect = stageRef.value?.getBoundingClientRect()
    void addImageFiles(e.dataTransfer.files, {
      x: e.clientX - (rect?.left ?? 0),
      y: e.clientY - (rect?.top ?? 0),
    })
  }
}

function onKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
  if (e.code === 'Space' && !isTyping) {
    e.preventDefault()
    spacePressed.value = true
    return
  }
  if (isTyping) return

  const key = e.key.toLowerCase()
  if (key === 'escape') {
    eyedropperMode.value = false
    selectedId.value = null
  } else if (key === 'f') {
    fitAllToScreen()
  } else if (key === 'p') {
    tidyMasonry()
  } else if (key === 'i') {
    eyedropperMode.value = !eyedropperMode.value
  } else if (key === 'n') {
    addStickyNote()
  } else if (key === 'g' && e.shiftKey) {
    globalGrayscale.value = !globalGrayscale.value
  } else if (selectedItem.value) {
    if (key === 'delete' || key === 'backspace') {
      e.preventDefault()
      deleteSelected()
    } else if (key === 'h' && selectedItem.value.kind === 'image') {
      selectedItem.value.flipX = !selectedItem.value.flipX
    } else if (key === 'g' && selectedItem.value.kind === 'image') {
      selectedItem.value.grayscale = !selectedItem.value.grayscale
    } else if (key === 't' && selectedItem.value.kind === 'image') {
      selectedItem.value.showGuides = !selectedItem.value.showGuides
    } else if (key === 'r') {
      selectedItem.value.rotation = (selectedItem.value.rotation + 90) % 360
    } else if (key === 'l') {
      selectedItem.value.locked = !selectedItem.value.locked
    } else if (key === 'd') {
      duplicateSelected()
    } else if (e.key === ']') {
      bringSelectedToFront()
    } else if (e.key === '[') {
      sendSelectedToBack()
    }
  }
  if (e.key === '?') {
    shortcutsOpen.value = !shortcutsOpen.value
  } else if (e.key === 'Escape' && shortcutsOpen.value) {
    shortcutsOpen.value = false
  }
}

function onKeyup(e: KeyboardEvent) {
  if (e.code === 'Space') spacePressed.value = false
}

onMounted(() => {
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('paste', onPaste)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('keyup', onKeyup)
  setTimeout(fitAllToScreen, 60)
})

onUnmounted(() => {
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('paste', onPaste)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', onKeyup)
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <div
    class="relative w-screen h-screen overflow-hidden select-none"
    @dragover.prevent="isDraggingFiles = true"
    @dragleave.prevent="isDraggingFiles = false"
    @drop.prevent="onDropFiles"
  >
    <!-- INFINITE CANVAS STAGE -->
    <div
      ref="stageRef"
      class="w-full h-full relative overflow-hidden"
      :class="[
        eyedropperMode ? 'cursor-crosshair' : spacePressed ? 'cursor-grab' : 'cursor-default',
      ]"
      :style="stageStyle"
      @pointerdown="onStagePointerDown"
      @wheel="onStageWheel"
    >
      <!-- World Transform Layer -->
      <div
        class="absolute top-0 left-0 origin-top-left will-change-transform"
        :style="{
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
        }"
      >
        <div
          v-for="item in orderedItems"
          :key="item.id"
          class="absolute group"
          :style="{
            left: `${item.x}px`,
            top: `${item.y}px`,
            width: `${item.width}px`,
            height: `${item.height}px`,
            zIndex: item.zIndex,
            transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
          }"
          @pointerdown="(e) => onItemPointerDown(item, e)"
        >
          <!-- Selection Ring -->
          <div
            class="w-full h-full rounded-xl transition-shadow relative"
            :class="
              selectedId === item.id
                ? 'ring-2 ring-amber-400 shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
                : 'shadow-[0_6px_22px_rgba(0,0,0,0.35)] hover:ring-1 hover:ring-white/30'
            "
          >
            <!-- IMAGE CARD -->
            <template v-if="item.kind === 'image'">
              <img
                :src="item.src"
                :alt="item.label"
                crossorigin="anonymous"
                draggable="false"
                class="w-full h-full object-cover rounded-xl block"
                :style="{
                  opacity: item.opacity,
                  transform: item.flipX ? 'scaleX(-1)' : undefined,
                  filter: item.grayscale || globalGrayscale ? 'grayscale(100%)' : undefined,
                }"
              />
              <!-- Optional Rule-of-Thirds & Center Composition Guide Overlay -->
              <div
                v-if="item.showGuides"
                class="pointer-events-none absolute inset-0 rounded-xl overflow-hidden"
              >
                <div class="absolute top-0 bottom-0 left-1/3 w-px bg-amber-300/75 shadow-xs" />
                <div class="absolute top-0 bottom-0 left-2/3 w-px bg-amber-300/75 shadow-xs" />
                <div class="absolute left-0 right-0 top-1/3 h-px bg-amber-300/75 shadow-xs" />
                <div class="absolute left-0 right-0 top-2/3 h-px bg-amber-300/75 shadow-xs" />
                <div class="absolute top-0 bottom-0 left-1/2 w-px border-l border-dashed border-sky-300/70" />
                <div class="absolute left-0 right-0 top-1/2 h-px border-t border-dashed border-sky-300/70" />
              </div>
              <span
                v-if="item.locked"
                class="absolute top-2 right-2 p-1 rounded-lg bg-zinc-950/75 text-amber-400"
              >
                <Lock class="w-3.5 h-3.5" />
              </span>
            </template>

            <!-- STICKY NOTE CARD -->
            <template v-else-if="item.kind === 'note'">
              <div
                class="w-full h-full rounded-xl p-3 flex flex-col border border-black/10"
                :style="{ backgroundColor: item.bgColor, color: item.textColor }"
              >
                <div class="flex items-center justify-between mb-1 opacity-55 text-[10px] font-bold">
                  <span>📝 {{ t('拖边缘移动', 'Drag edge') }}</span>
                  <Lock v-if="item.locked" class="w-3 h-3" />
                </div>
                <textarea
                  v-model="item.text"
                  :readonly="item.locked"
                  class="flex-1 w-full bg-transparent resize-none text-xs font-semibold leading-relaxed focus:outline-none"
                />
              </div>
            </template>

            <!-- COLOR SWATCH CARD -->
            <template v-else>
              <div class="w-full h-full rounded-xl bg-zinc-900 border border-zinc-700 p-2.5 flex items-center gap-3">
                <div
                  class="w-14 h-full rounded-lg border border-white/15 shrink-0"
                  :style="{ backgroundColor: item.hex }"
                />
                <div class="min-w-0 flex-1">
                  <button
                    type="button"
                    class="text-xs font-mono font-extrabold text-white hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                    @click.stop="copyHex(item.hex)"
                  >
                    {{ item.hex }}
                    <Check v-if="copiedHex === item.hex" class="w-3 h-3 text-emerald-400" />
                    <Copy v-else class="w-3 h-3 text-zinc-400" />
                  </button>
                  <p class="text-[11px] text-zinc-400 truncate mt-0.5">{{ item.label }}</p>
                </div>
              </div>
            </template>

            <!-- Bottom-Right Resize Handle -->
            <div
              v-if="selectedId === item.id && !item.locked"
              class="absolute -bottom-2 -right-2 w-5 h-5 rounded-full bg-amber-400 border-2 border-zinc-950 cursor-nwse-resize shadow-md"
              @pointerdown="(e) => onResizeHandleDown(item, e)"
            />
          </div>
        </div>
      </div>

      <!-- Drag-and-Drop Overlay -->
      <div
        v-if="isDraggingFiles"
        class="pointer-events-none absolute inset-4 z-40 rounded-3xl border-2 border-dashed border-amber-400 bg-zinc-950/75 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-amber-300"
      >
        <ImagePlus class="w-10 h-10" />
        <p class="text-base font-extrabold">
          {{ t('松手即可将多张参考图直接贴到无限画板！', 'Drop images anywhere onto the infinite canvas!') }}
        </p>
      </div>
    </div>

    <!-- TOP FLOATING TOOLBAR -->
    <header class="fixed top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      <!-- Brand + Editable Title -->
      <div class="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-700/80 shadow-xl backdrop-blur-md">
        <img :src="LOGO_URL" alt="PawBoard" class="w-7 h-7 rounded-lg" />
        <span class="font-extrabold text-sm text-white tracking-tight">PawBoard</span>
        <span class="text-zinc-600">/</span>
        <input
          v-model="boardTitle"
          type="text"
          class="w-36 sm:w-44 bg-transparent text-xs font-bold text-zinc-200 focus:text-white focus:outline-none truncate"
        />
      </div>

      <!-- Center Tools -->
      <div class="pointer-events-auto flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-700/80 shadow-xl backdrop-blur-md text-xs">
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold transition cursor-pointer"
          @click="imageInputRef?.click()"
        >
          <ImagePlus class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">{{ t('贴图 (⌘V)', 'Add Image') }}</span>
        </button>
        <input ref="imageInputRef" type="file" accept="image/*" multiple class="hidden" @change="(e) => { const f = (e.target as HTMLInputElement).files; if (f) void addImageFiles(f); (e.target as HTMLInputElement).value = '' }" />

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-zinc-800 text-zinc-200 font-bold cursor-pointer"
          :title="t('添加便签 (N)', 'Add Note (N)')"
          @click="addStickyNote"
        >
          <StickyNote class="w-3.5 h-3.5 text-amber-400" />
          <span class="hidden md:inline">{{ t('便签', 'Note') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold transition cursor-pointer"
          :class="eyedropperMode ? 'bg-fuchsia-600 text-white' : 'hover:bg-zinc-800 text-zinc-200'"
          :title="t('点图吸色生成色卡 (I)', 'Eyedropper from any image (I)')"
          @click="eyedropperMode = !eyedropperMode"
        >
          <Pipette class="w-3.5 h-3.5" />
          <span class="hidden md:inline">{{ eyedropperMode ? t('请点图片吸色', 'Click Image') : t('吸色', 'Pick') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-zinc-800 text-zinc-200 font-bold cursor-pointer"
          :title="t('自动整齐排布 (P)', 'Auto-Pack Tidy (P)')"
          @click="tidyMasonry"
        >
          <LayoutGrid class="w-3.5 h-3.5 text-sky-400" />
          <span class="hidden md:inline">{{ t('整齐排布', 'Tidy') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-zinc-800 text-zinc-200 font-bold cursor-pointer"
          :title="t('全览适配窗口 (F)', 'Fit All (F)')"
          @click="fitAllToScreen"
        >
          <Maximize class="w-3.5 h-3.5 text-emerald-400" />
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold transition cursor-pointer"
          :class="globalGrayscale ? 'bg-white text-zinc-950' : 'hover:bg-zinc-800 text-zinc-200'"
          :title="t('全局黑白明度检查 (Shift+G)', 'Global Grayscale Value Check (Shift+G)')"
          @click="globalGrayscale = !globalGrayscale"
        >
          <Contrast class="w-3.5 h-3.5" />
        </button>

        <span class="w-px h-4 bg-zinc-700 mx-0.5" />

        <!-- Background Theme Cycle -->
        <select
          v-model="bgTheme"
          class="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-700 text-[11px] font-bold text-zinc-300 focus:outline-none cursor-pointer"
        >
          <option v-for="(meta, k) in CANVAS_BG_META" :key="k" :value="k">
            {{ t(meta.zh, meta.en) }}
          </option>
        </select>

        <button
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold transition cursor-pointer"
          @click="exportMoodboardPng"
        >
          <Download class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">{{ t('导出合图', 'PNG') }}</span>
        </button>

        <button
          type="button"
          class="p-1.5 rounded-xl hover:bg-zinc-800 text-zinc-300 cursor-pointer"
          :title="t('保存 .pawboard.json 工程文件', 'Save .pawboard.json')"
          @click="saveProjectFile"
        >
          <Save class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          class="p-1.5 rounded-xl hover:bg-zinc-800 text-zinc-300 cursor-pointer"
          :title="t('打开 .pawboard.json 工程文件', 'Open .pawboard.json')"
          @click="projectInputRef?.click()"
        >
          <FolderOpen class="w-3.5 h-3.5" />
        </button>
        <input ref="projectInputRef" type="file" accept=".json,application/json" class="hidden" @change="onLoadProjectFile" />
      </div>

      <!-- Right: Locale + GitHub -->
      <div class="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-700/80 shadow-xl backdrop-blur-md">
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-800 text-xs font-bold text-zinc-300 cursor-pointer"
          @click="toggleLocale"
        >
          <Globe class="w-3.5 h-3.5" />
          {{ isZh ? 'EN' : '中文' }}
        </button>
        <a
          :href="REPO_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-800 text-xs font-bold text-zinc-300"
        >
          GitHub
          <ExternalLink class="w-3 h-3 text-zinc-400" />
        </a>
      </div>
    </header>

    <!-- FLOATING SELECTED ITEM INSPECTOR (Bottom Center) -->
    <div
      v-if="selectedItem"
      class="fixed bottom-12 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-2xl bg-zinc-900/95 border border-amber-400/50 shadow-2xl backdrop-blur-md text-xs text-zinc-200 max-w-[95vw]"
    >
      <!-- Image specific controls -->
      <template v-if="selectedItem.kind === 'image'">
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer"
          :class="selectedItem.flipX ? 'bg-amber-500 text-zinc-950' : 'hover:bg-zinc-800'"
          :title="t('水平镜像 (H)', 'Flip Horizontal (H)')"
          @click="selectedItem.flipX = !selectedItem.flipX"
        >
          <FlipHorizontal2 class="w-3.5 h-3.5" />
          {{ t('镜像', 'Flip') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer"
          :class="selectedItem.grayscale ? 'bg-white text-zinc-950' : 'hover:bg-zinc-800'"
          :title="t('单图灰度检查 (G)', 'Grayscale (G)')"
          @click="selectedItem.grayscale = !selectedItem.grayscale"
        >
          <Contrast class="w-3.5 h-3.5" />
          {{ t('灰度', 'Gray') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer"
          :class="selectedItem.showGuides ? 'bg-sky-400 text-zinc-950' : 'hover:bg-zinc-800'"
          :title="t('三分构图 & 中线辅助网 (T)', 'Rule-of-Thirds & Center Guides (T)')"
          @click="selectedItem.showGuides = !selectedItem.showGuides"
        >
          # {{ t('构图网', 'Grid') }}
        </button>
        <label class="inline-flex items-center gap-1.5 px-2 text-[11px] font-bold">
          <span>{{ Math.round(selectedItem.opacity * 100) }}%</span>
          <input v-model.number="selectedItem.opacity" type="range" min="0.2" max="1" step="0.05" class="w-16 accent-amber-400" />
        </label>
      </template>

      <!-- Note color chips -->
      <template v-else-if="selectedItem.kind === 'note'">
        <div class="flex items-center gap-1 px-1">
          <button
            v-for="pal in [
              { bg: '#FEF3C7', fg: '#292524' },
              { bg: '#FCE7F3', fg: '#831843' },
              { bg: '#E0F2FE', fg: '#0C4A6E' },
              { bg: '#DCFCE7', fg: '#14532D' },
              { bg: '#27272A', fg: '#F4F4F5' },
            ]"
            :key="pal.bg"
            type="button"
            class="w-5 h-5 rounded-full border border-white/40 cursor-pointer"
            :style="{ backgroundColor: pal.bg }"
            @click="
              () => {
                if (selectedItem?.kind === 'note') {
                  selectedItem.bgColor = pal.bg
                  selectedItem.textColor = pal.fg
                }
              }
            "
          />
        </div>
      </template>

      <!-- Swatch color & label editor -->
      <template v-else-if="selectedItem.kind === 'swatch'">
        <input v-model="selectedItem.hex" type="color" class="w-6 h-6 rounded cursor-pointer" />
        <input
          v-model="selectedItem.label"
          type="text"
          class="w-28 px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
        />
      </template>

      <span class="w-px h-4 bg-zinc-700 mx-0.5" />

      <button
        type="button"
        class="p-1.5 rounded-lg hover:bg-zinc-800 cursor-pointer"
        :title="t('旋转 90° (R)', 'Rotate 90° (R)')"
        @click="selectedItem.rotation = (selectedItem.rotation + 90) % 360"
      >
        <RotateCw class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded-lg hover:bg-zinc-800 cursor-pointer"
        :title="t('置顶 (])', 'Bring Front (])')"
        @click="bringSelectedToFront"
      >
        <ArrowUpToLine class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded-lg hover:bg-zinc-800 cursor-pointer"
        :title="t('置底 ([)', 'Send Back ([)')"
        @click="sendSelectedToBack"
      >
        <ArrowDownToLine class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded-lg cursor-pointer"
        :class="selectedItem.locked ? 'bg-amber-500 text-zinc-950' : 'hover:bg-zinc-800'"
        :title="t('锁定/解锁位置 (L)', 'Lock (L)')"
        @click="selectedItem.locked = !selectedItem.locked"
      >
        <Lock v-if="selectedItem.locked" class="w-3.5 h-3.5" />
        <Unlock v-else class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded-lg hover:bg-rose-600 hover:text-white text-rose-400 cursor-pointer"
        :title="t('删除 (Del)', 'Delete')"
        @click="deleteSelected"
      >
        <Trash2 class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- TOAST NOTICE -->
    <div
      v-if="toastText"
      class="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold shadow-xl"
    >
      {{ toastText }}
    </div>

    <!-- BOTTOM HUD & COMMUNITY LINKS -->
    <footer class="fixed bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 text-[11px] pointer-events-none">
      <div class="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/85 border border-zinc-700/70 text-zinc-300 backdrop-blur-md">
        <span class="font-mono font-bold text-amber-400">{{ Math.round(viewport.zoom * 100) }}%</span>
        <span class="text-zinc-600">·</span>
        <span>{{ t(`${items.length} 项 · 滚轮缩放 · 拖空白平移 · ⌘V 直接贴图`, `${items.length} items · Scroll zoom · Drag bg to pan · Ctrl/⌘V paste`) }}</span>
      </div>

      <div class="pointer-events-auto hidden sm:flex items-center gap-2.5 px-3 py-1 rounded-full bg-zinc-900/85 border border-zinc-700/70 text-zinc-400 backdrop-blur-md">
        <button
          type="button"
          class="inline-flex items-center gap-1 hover:text-amber-300 font-semibold cursor-pointer"
          @click="addSwatch()"
        >
          <Palette class="w-3 h-3" />
          {{ t('+色卡', '+Swatch') }}
        </button>
        <span class="text-zinc-700">·</span>
        <button
          type="button"
          class="hover:text-emerald-300 font-semibold cursor-pointer"
          :title="t('导出 Krita / GIMP / Aseprite 通用 .gpl 色板文件', 'Export .gpl palette for Krita/GIMP/Aseprite')"
          @click="exportGplPalette"
        >
          {{ t('导出 .GPL 色板', 'Export .GPL') }}
        </button>
        <span class="text-zinc-700">·</span>
        <button
          type="button"
          class="hover:text-white font-semibold cursor-pointer"
          @click="shortcutsOpen = !shortcutsOpen"
        >
          {{ t('快捷键 (?)', 'Keys (?)') }}
        </button>
        <span class="text-zinc-700">·</span>
        <a :href="FEEDBACK_URL" target="_blank" rel="noopener noreferrer" class="text-amber-400 hover:underline font-bold">
          {{ t('反馈/许愿', 'Feedback') }}
        </a>
        <span class="text-zinc-700">·</span>
        <a :href="DISCUSSIONS_URL" target="_blank" rel="noopener noreferrer" class="hover:text-white">
          Discussions
        </a>
        <span class="text-zinc-700">·</span>
        <a :href="HUB_URL" target="_blank" rel="noopener noreferrer" class="hover:text-amber-300">
          🐾 {{ t('全部开源项目', 'All Apps') }}
        </a>
      </div>
    </footer>

    <!-- KEYBOARD SHORTCUTS CHEAT-SHEET MODAL -->
    <div
      v-if="shortcutsOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      @click.self="shortcutsOpen = false"
    >
      <div class="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700 p-5 text-xs text-zinc-200 space-y-3 shadow-2xl">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-extrabold text-white">⌨️ {{ t('PawBoard 快捷键速查', 'Keyboard Shortcuts') }}</h3>
          <button type="button" class="text-zinc-400 hover:text-white cursor-pointer" @click="shortcutsOpen = false">✕</button>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('贴剪贴板图', 'Paste Image') }}</span><kbd class="font-mono text-amber-400">⌘V / Ctrl+V</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('水平镜像', 'Flip X') }}</span><kbd class="font-mono text-amber-400">H</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('灰度明度检查', 'Grayscale') }}</span><kbd class="font-mono text-amber-400">G / Shift+G</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('三分构图网', 'Thirds Grid') }}</span><kbd class="font-mono text-amber-400">T</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('点图吸色', 'Eyedropper') }}</span><kbd class="font-mono text-amber-400">I</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('一键整齐排布', 'Masonry Pack') }}</span><kbd class="font-mono text-amber-400">P</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('旋转 90°', 'Rotate 90°') }}</span><kbd class="font-mono text-amber-400">R</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('锁定位置', 'Lock Item') }}</span><kbd class="font-mono text-amber-400">L</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('新建便签', 'Add Note') }}</span><kbd class="font-mono text-amber-400">N</kbd></div>
          <div class="px-2.5 py-1.5 rounded-lg bg-zinc-950/70 flex justify-between"><span>{{ t('复制选中项', 'Duplicate') }}</span><kbd class="font-mono text-amber-400">D</kbd></div>
        </div>
      </div>
    </div>
  </div>
</template>
