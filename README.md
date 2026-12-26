<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="PawBoard Logo" />

# 🎨 PawBoard · 开源网页版 PureRef 无限灵感板 & 约稿参考画板

**免费 · 开源 · 无广告 · 100% 浏览器本地零上传的无限画布参考板（支持电脑 / iPad 即开即用！）**

[![Live App](https://img.shields.io/badge/🌐_在线打开画板-lingxi--fur.github.io%2Fpawboard-f59e0b?style=for-the-badge)](https://lingxi-fur.github.io/pawboard/)
[![GitHub Release](https://img.shields.io/github/v/release/LingXi-fur/pawboard?style=for-the-badge&color=059669)](https://github.com/LingXi-fur/pawboard/releases)
[![Unit Tests](https://img.shields.io/badge/Tests-4_Passed-10b981?style=for-the-badge&logo=vitest&logoColor=white)](#%E6%9C%AC%E5%9C%B0%E5%BC%80%E5%8F%91)
[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb?style=for-the-badge)](./LICENSE)

[简体中文](./README.md) · [English](./README_EN.md) · [💬 交流与建议 Discussions](https://github.com/LingXi-fur/pawboard/discussions) · [🐛 反馈 Bug / 许愿](https://github.com/LingXi-fur/pawboard/issues/new/choose)

</div>

---

## ✨ 为什么做 PawBoard？

画师、毛摄、兽装装师和约稿毛毛每天都要同时对照十几张兽设图、构图参考、毛色照片和细节文字：
- 桌面端 PureRef 闭源且没法在 iPad / 网页直接打开；
- 约稿时发给画师 15 张零散截图特别乱，不如拼成一张带色卡和便签的参考板发过去！

**PawBoard** 把 PureRef 级的顺滑体验搬进了纯前端浏览器：
- 📋 **支持 `Ctrl+V` / `⌘V` 直接粘贴剪贴板截图**，也支持一次拖入多张本地图片；所有图片 **100% 留在本地，绝不上传服务器**。
- 🔍 **Figma / PureRef 级丝滑无限画布**：以光标为中心滚轮缩放（`15% ~ 400%`）、拖空白处或按住 `Space` 平移、拖拽角点等比缩放。
- 🎨 **画师 / 毛摄刚需快捷键**：
  - `H`：单图水平镜像（查人体/兽头左右对称神器）
  - `G` / `Shift+G`：单图或全局黑白灰度（检查明度关系与素描层次）
  - `I`：点图吸色——点击画板上任意一张图的任意像素，直接生成带 HEX 值的可复制色卡！
  - `P`：一键瀑布流整齐排布（把乱糟糟的图瞬间整理成画廊）
  - `F`：一键全览适配窗口
  - `N`：新增彩色便签；`R` 旋转 90°；`L` 锁定防误触；`]` / `[` 调整图层前后
- 💾 **一键导出 `2400px` 高清合图 PNG & 单文件 `.pawboard.json` 工程**：可直接发给画师、装师或摄影师对照，对方拖进 PawBoard 就能继续编辑！

---

## 🛠️ 本地开发

```bash
git clone https://github.com/LingXi-fur/pawboard.git
cd pawboard
npm install
npm run dev
npm test
npm run build
```

---

## 🐾 同作者 Furry 开源项目家族

- 🐾 [**FurKit · 毛毛工具箱 (12 合 1)**](https://github.com/LingXi-fur/furkit) — 毛选片 / 画框防盗 / 约稿排单 / 电子名片 / 兽聚日程 / 毛料配对 / 兽设卡 / 无料拼版
- 🎨 [**PawBoard · 网页版 PureRef 无限灵感板**](https://github.com/LingXi-fur/pawboard)（本项目）
- 🎙️ [**PawTuber · 毛爪互动桌宠 & OBS 直播挂件**](https://github.com/LingXi-fur/pawtuber)
- 🃏 [**FurDex · 3D 兽设镭射集换闪卡工坊**](https://github.com/LingXi-fur/furdex)

基于 [MIT License](./LICENSE) 开源，欢迎点个免费的 **⭐ Star**！
