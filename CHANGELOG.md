# Changelog

> 版本号唯一来源：`miniprogram/app.js` 的 `globalData.version`。
> 发布流程：改该常量 → 更新本文件 → 打 tag `vX.Y.Z` → 开发者工具按同一版本号上传。

## [v1.1.1] - 2026-11-29

### 优化
- 包体 1.4M → 828K，开发者工具「代码质量」三项转绿：
  - 8 张 PNG 转为 JPG：实测这些图的透明通道 0 个透明像素，白白多存一个 alpha 通道；按 PSNR ≥ 40dB 逐张调质量（q88~95）
  - 启用 `lazyCodeLoading: requiredComponents`（组件按需注入）
- 四张宠物入口图从 `picture/` 下的 1024px 原图重新导出，分辨率 200px → 320px
  - 原 200px 在 3x 屏上需要 208px，属于欠采样；现为 1.54x，留足余量
  - 图片分辨率基准：**源图宽度 ≥ 显示 rpx × 1.6**

### 移除
- 删除残留模板文件 `miniprogram/project.config.json`（appid 仍为 `YOUR_APPID_HERE`，且会被打进包体）

### 已知问题
- `banner.jpg`(0.65x) 与三张 `example_*.jpg`(0.44x) 在 3x 屏上欠采样发虚。banner 有 1376px 原始素材但构图与线上版不一致，需确认后替换；示例图的原始素材仅 162px，比线上版还小，需重新出图才能解决

---

## [v1.1.0] - 2026-11-29

### 新增
- 全部 9 个页面实现 `onShareAppMessage`，解决「分享给朋友」按钮置灰、小程序无法转发的问题
- 「我的」页底部展示当前版本号，便于确认手机上运行的是哪一版

### 优化
- 小程序名称统一为「我的小宠运势」，适配个人主体备案要求（app.json、页面文案、AI prompt、文档全量替换）
- 主包体积 3.7M → 1.4M：删除未被引用的字体 `huangyou.woff2`(1.7M)、`huangyou-b64.js`(237K)、`huangyou-sub.woff2`(178K)、`kuaile-sub.woff2`(83K)，实际仅 `kuaile-b64.js` 经 `wx.loadFontFace` 注入；另删除零引用图片 `pet_cat.jpg`、`pet_dog.jpg`、`wizard_dog.png`

### 修复
- 修正 `banner.png` 失效引用：v1.0.1 压缩图片时该文件已删除，但 `select-pet` 页 banner 与结果页分享卡片封面仍指向它，导致选择宠物页显示破图、分享卡片无封面

---

## [v1.0.1] - 2026-05-25

### 新增
- 结果页底部添加「AI 生成内容，仅供娱乐，请勿过度解读」免责声明

### 优化
- 压缩所有图片资源，体积从 2.2MB 降至 1.0MB
- 删除冗余的 banner.png（代码引用 .jpg）

### 修复
- 云函数 .cloudignore 排除 node_modules，解决上传超 2MB 问题
- 移除 wx-server-sdk 依赖声明，避免工具自动打包导致超限

---

## [v1.0.0] - 2026-05-25

### 新增
- 灵签功能完整实现：每日限抽一签，分大吉 / 吉 / 小吉三档（10% / 60% / 30%概率）
- 400+ 条宠物主题搞笑签文，口语化有趣
- 未求签状态：CSS 签筒动画（木质签桶 + 竹签摇晃效果）
- 首页「今日灵签」区块通过 onShow + localStorage 实时同步抽签结果
- 开启云函数每日算命次数限制（5次 / 天）

### 优化
- 移除灵签页等级概率说明（grade legend）

### 修复
- 修复 Canvas roundRect 参数错误导致分享图生成崩溃
- 改用 base64 data URL 加载字体，修复 DevTools HTTP 500 错误
