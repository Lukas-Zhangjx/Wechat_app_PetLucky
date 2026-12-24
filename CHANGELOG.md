# Changelog

> 版本号唯一来源：`miniprogram/app.js` 的 `globalData.version`。
> 发布流程：改该常量 → 更新本文件 → 打 tag `vX.Y.Z` → 开发者工具按同一版本号上传。

## [v1.2.0] - 2026-12-24

### 新增
- **AI 真正「看见」宠物照片**：接入 DeepSeek 原生多模态模型 `deepseek-flash`，照片以 base64 随 prompt 一并送入，模型据此描述毛色、花纹、体型、表情与环境
  - 此前照片经过最多 3 轮压缩后存入 `imageBase64`，却从未传给 AI——用户完成了整套拍照上传流程，模型实际只收到文字属性，产生了「AI 在看我家宠物」的错误预期
  - prompt 中加入看图指令，并明确照片信息与用户填写冲突时以照片为准

### 安全
- **DeepSeek API Key 下线客户端**：原先 key 写在 `miniprogram/utils/env.js` 并随 `wx.request` 发出，虽已 gitignore，但该文件会原样打进小程序代码包，解包即可提取，导致任何人都能盗用额度
  - AI 调用整体迁入云函数 `aiProxy`，key 仅存于服务端
  - 删除 `miniprogram/utils/env.js` 与 `miniprogram/utils/prompts.js`，云函数侧的 `utils/prompts.js` 成为唯一来源（原客户端副本已清理敏感词，云函数副本仍是旧版，此次一并同步）
  - 客户端不再直连 `api.deepseek.com`，request 合法域名白名单不再是上线前置条件
- **每日次数限制改为服务端强制**：原流程是客户端先调 AI、成功后再调云函数扣次数，限制完全可绕过；现改为云函数内「校验额度 → 调 AI → 扣次数 → 存档」，额度不足直接拒绝且不消耗 AI 调用，AI 失败也不再扣次数

### 变更
- **每日免费额度 5 次 → 1 次**：接入识图后单次调用额外计入图片 token，成本结构变化
- 移除「今日仅剩 1 次」提示：额度为 1 时该文案语义颠倒（尚未使用却提示"仅剩"），页面已有「今日剩余 N 次」角标
- 全站文案去除「算命 / 批命 / 算卦 / 占卜 / 玄学」等表述，统一改为「解读 / 测一测 / 趣味性格测试」，使表述与产品实质（AI 生成的趣味吐槽内容）一致，规避平台对封建迷信内容的限制
  - `prompts.js` 中 AI 角色设定「毒舌算命大师」→「毒舌点评官」，「算命对象」→「解读对象」
  - 宠物测试方式「鼻纹算命」「肉垫占卜」→「鼻纹解读」「肉垫运势」
  - 分享标题「测测你家毛孩子的玄学命格」→「测测你家毛孩子是什么性格」
  - 第二轮清理：「算一卦」→「测一下」，「掐指一算」→「仔细端详」，「命理」→「性格」，「天机」→「剧透」，另清理「符纸 / 宜忌 / 开示 / 命数」
  - 「灵签 / 求签 / 大吉」等签文相关表述按产品决定予以保留

### 优化
- 包体 1.4M → 828K，开发者工具「代码质量」三项转绿：
  - 8 张 PNG 转为 JPG：实测这些图的透明通道 0 个透明像素，白白多存一个 alpha 通道；按 PSNR ≥ 40dB 逐张调质量（q88~95）
  - 启用 `lazyCodeLoading: requiredComponents`（组件按需注入）
- 四张宠物入口图从 `picture/` 下的 1024px 原图重新导出，分辨率 200px → 320px
  - 原 200px 在 3x 屏上需要 208px，属于欠采样；现为 1.54x，留足余量
  - 图片分辨率基准：**源图宽度 ≥ 显示 rpx × 1.6**

### 移除
- 删除残留模板文件 `miniprogram/project.config.json`（appid 仍为 `YOUR_APPID_HERE`，且会被打进包体）
- 删除「今日吉凶」(daily) 模式的全部死代码——该模式此前已停用，但代码仍完整保留在包内：
  - 删除 `pages/choose-mode/` 整页（4 个文件），该页在 `app.json` 注册但无任何入口可达
  - 删除 `prompts.js` 中的 `DAILY_SYSTEM` / `DAILY_USER`（文件 157 行 → 86 行），`buildPrompts` 去掉 `mode` 参数
  - 删除结果页的 daily 分支与 `FALLBACK_RESULT.daily`
  - 拆除 `mode` 在 pet-quiz → upload-photo → api 之间的透传（实际恒为 destiny）
  - 删除无人使用的 `star-rating` 组件

### 修复
- 「我的」页展开记录时多处空白：详情区渲染的 `description` / `daily_fortune` / `lucky_snack` / `lucky_color` 均为 daily 模式专属字段，destiny 输出中不存在，导致描述空白、星级为空、色块无色。改为渲染 `character_reading` 与 `strengths`
- 结果页分享长图的描述行始终为空：同样读取了不存在的 `description`，改为 `character_reading`
- 修正上一轮替换引入的笔误「对对同族性格看得最准」
- 次数用尽时不再误报「喵仙道人打盹了，再试一次」：业务拒绝与调用失败现已区分处理
- 清除全部 `console.log`（含打印 AI 返回内容的那条），符合 CLAUDE.md 提交检查清单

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
