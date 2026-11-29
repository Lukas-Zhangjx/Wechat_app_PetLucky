# Changelog

> 版本号唯一来源：`miniprogram/app.js` 的 `globalData.version`。
> 发布流程：改该常量 → 更新本文件 → 打 tag `vX.Y.Z` → 开发者工具按同一版本号上传。

## [v1.1.0] - 2026-11-29

### 新增
- 全部 9 个页面实现 `onShareAppMessage`，解决「分享给朋友」按钮置灰、小程序无法转发的问题
- 「我的」页底部展示当前版本号，便于确认手机上运行的是哪一版

### 优化
- 小程序名称统一为「我的小宠运势」，适配个人主体备案要求（app.json、页面文案、AI prompt、文档全量替换）
- 主包体积 3.7M → 1.4M，通过开发者工具「主包尺寸 < 1.5M」检查：
  - 删除未被引用的字体 `huangyou.woff2`(1.7M)、`huangyou-b64.js`(237K)、`huangyou-sub.woff2`(178K)、`kuaile-sub.woff2`(83K)，实际仅 `kuaile-b64.js` 经 `wx.loadFontFace` 注入
  - 删除未被引用的图片 `pet_cat.jpg`、`pet_dog.jpg`、`wizard_dog.png`
  - 8 张 PNG 转为 JPG：这些图的透明通道实测 0 个透明像素，白白多存一个通道；按 PSNR ≥ 40dB 逐张调质量，图片目录 944K → 244K
  - 启用 `lazyCodeLoading: requiredComponents`（组件按需注入）
  - 删除残留模板文件 `miniprogram/project.config.json`（appid 仍为 `YOUR_APPID_HERE`，且会被打进包体）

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
