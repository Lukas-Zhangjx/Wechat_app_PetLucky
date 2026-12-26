# 宠物星运本 · 项目规范

## 项目信息
- **产品名称**：宠物星运本（宠物玄学算命微信小程序）
- **框架**：原生微信小程序，JavaScript ES6+，不使用 TypeScript / uni-app / Taro
- **样式**：WXSS + CSS 变量，不引入第三方 UI 框架
- **AI 调用**：全部在云函数 `aiProxy` 内完成（次数校验 → 调 DeepSeek → 扣次数 → 存档）。API Key 只存于 `cloudfunctions/aiProxy/env.js`（`.gitignore` 排除），**客户端不得持有任何密钥**；前端只通过 `wx.cloud.callFunction` 调用，因此无需配 request 合法域名
- **后端**：微信云开发（CloudBase），无独立服务器
- **云函数运行时**：必须 `Nodejs20.19`（见 `cloudbaserc.json`）。`wx-server-sdk` 的传递依赖用到了 `WritableStream` 全局对象，Node 16 没有该全局，函数会在加载阶段直接崩成 `145 code exit unexpected` 且不产生任何日志。运行时**无法原地修改**（`tcb config update fn` 会报成功但不生效），改运行时必须 `tcb fn delete` 后重新 `tcb fn deploy`
- **数据存储**：云数据库（`user_usage`、`fortune_records`）+ 本地 `wx.storage` 缓存

## 发布前必做

**上传任何版本前先跑冒烟测试**，不要只验数据层和页面渲染：

```bash
# 前置：开发者工具开着本项目且自动化端口已开
/Applications/wechatwebdevtools.app/Contents/MacOS/cli auto --project /Users/pc/workspace/PetLucky --auto-port 9420
node scripts/smoke-test.js
```

覆盖：灵签库与立绘映射、云函数各 action、**真实端到端解读**、五个关键页面能否打开。
v2.2.3 就是只验了数据层和渲染、没再跑一次真实解读，上传后用户真机一试即报错。

另外两个常跑的自检：

```bash
bash scripts/pre-release-check.sh    # 静态扫描：死引用/console/密钥/分享接口/敏感词
node scripts/check-persona-sync.js   # 提示词人设目录 vs PERSONA_MAP 是否同步
```

> 本项目的开发流程已抽成可复用模板，见 `templates/`——新项目直接拷过去改占位符。
> 其中 `templates/docs/WECHAT-PITFALLS.md` 记录了所有踩过的坑，最值得先读。

> 开发者工具经常不热更新改动，页面会跑旧代码（表现为新加的 data 字段在页面里不存在）。
> 遇到就 `cli close` 再 `cli auto` 重开，别浪费时间怀疑代码。

## 目录结构
```
PetLucky/
├── project.config.json          # 项目配置（根目录，开发者工具打开此层）
├── CLAUDE.md
├── 产品说明文档.md
│
├── miniprogram/                 # 前端小程序
│   ├── app.js / app.json / app.wxss
│   ├── pages/
│   │   ├── index/               # 首页
│   │   ├── select-pet/          # 选择宠物类型
│   │   ├── upload-photo/        # 上传照片 + 表单
│   │   ├── result/              # 算命结果
│   │   ├── fortune-sign/        # 今日灵签
│   │   └── my/                  # 我的（历史记录）
│   ├── components/
│   │   ├── loading-crystal/     # 道家黄纸加载动画
│   │   └── star-rating/         # 星级运势展示
│   └── utils/
│       ├── api.js               # wx.cloud.callFunction 封装
│       ├── fortune.js           # 灵签数据 + 宠物类型定义
│       ├── prompts.js           # 客户端加载文案
│       └── storage.js           # wx.storage 封装
│
└── cloudfunctions/
    └── aiProxy/                 # 云函数：AI 调用 + 次数限制 + 数据库读写
        ├── index.js
        ├── package.json
        └── utils/prompts.js     # 喵仙道人 System/User Prompt
```

## 分层规则（硬性约束）
- **pages 层**：只做 UI 渲染和事件响应，不写业务逻辑
- **禁止**在 pages 层直接调用 `wx.setStorageSync`、`wx.getStorageSync`
- 所有存储操作 → `utils/storage.js` 或 `utils/petProfile.js`
- 所有 AI / 云数据库操作 → `utils/api.js` → 云函数 `aiProxy`
- **utils 层**：纯函数，无副作用，不调用微信 API（storage 类除外）
- **cloudfunctions 层**：唯一可持有 `DEEPSEEK_API_KEY` 的位置（客户端用 `utils/env.js`，已 gitignore）

## 命名规范
- 目录：kebab-case（`loading-crystal/`）
- JS 变量/函数：camelCase，函数以动词开头（`callFortune`、`getTodaySign`）
- 常量：UPPER_SNAKE_CASE（`FREE_LIMIT`、`MAX_RECORDS`）
- 布尔变量：`is/has/can` 前缀
- CSS 类名：BEM（`talisman-paper__char--filled`）
- 禁止无意义缩写（`d`、`tmp`、`cb`）

## JS 规范
- 禁止 `var`，用 `const`/`let`
- 异步操作用 `async/await`，禁止回调嵌套超过 2 层
- 裸 Promise 必须有 `.catch()`，或改用 `async/await` + `try/catch`
- 函数不超过 40 行，文件不超过 300 行，超出则拆分
- 所有 `wx.getStorageSync` 调用必须有 `try/catch` 和 fallback 默认值
- 所有 `wx.setStorageSync` 调用必须有 `try/catch`

## WXML 规范
- 超过 2 个属性时每个属性单独一行
- `wx:for` 必须加 `wx:key`
- 禁止模板内写复杂逻辑，提取到 js 后绑定计算字段

## WXSS 规范
- 尺寸单位全部用 `rpx`，禁止 `px`
- 颜色全部用 CSS 变量，禁止硬编码色值
- CSS 变量统一定义在 `app.wxss` 的 `page {}` 选择器内

## 注释规范（强制执行）
- **所有函数必须有注释**，公共函数用 JSDoc（`@param`、`@returns`），私有函数用单行说明
- **每个文件顶部**必须有文件用途说明注释
- **每个逻辑块**（if 分支、循环、关键赋值）必须有行内注释说明意图
- **WXML 模板**中每个主要区块（banner、卡片、列表等）用 `<!-- 区块名 -->` 标注
- **云函数每个 handler** 必须注释入参格式和返回格式
- 禁止无意义注释（`// 设置值`、`// 调用函数`）
- `TODO`/`FIXME` 必须说明原因和预期处理方式

---

## Git 工作流

### 原则

**每个功能建一个分支，边开发边往该分支推送，测试通过后合并回 main。**

```
main                  ← 稳定版本，只接受合并，不直接 commit
  ├── feature/xxx     ← 新功能（开发期间持续 push 到此分支）
  ├── fix/xxx         ← Bug 修复
  └── refactor/xxx    ← 重构
```

开发期间随时 commit + push 到功能分支，**不要攒**：
- 随时可回滚到任意一个可用状态
- 出问题能精确定位是哪次改动引入的
- 分支上能看到这个功能完整的开发历史

### 标准流程

**开发新功能：**
```bash
git checkout main && git pull          # 从最新 main 切出
git checkout -b feature/功能名         # 新建功能分支
# ... 开发中，随时 commit + push 到功能分支 ...
git add <相关文件>
git commit -m "feat(scope): 做了什么"
git push -u origin feature/功能名      # 第一次推用 -u，后续直接 git push

# 功能开发完、测试通过后：
git checkout main
git merge feature/功能名 --no-ff       # 合并回 main（保留分支记录）
git branch -d feature/功能名           # 删除本地已合并分支
git push
```

**修复 Bug：**
```bash
git checkout main && git pull
git checkout -b fix/问题描述
# ... 修复、提交 ...
git checkout main
git merge fix/问题描述 --no-ff
git branch -d fix/问题描述
git push
```

### 测试要求（强制）

**每次 push 之前，必须在微信开发者工具中完整跑一遍改动涉及的功能路径。**

测试 Checklist：
- [ ] 改动的页面能正常打开，无白屏/报错
- [ ] 核心操作路径走通（如：选宠物 → 填信息 → 测试 → 上传/跳过 → 结果页）
- [ ] 新增功能在真机预览模式下验证一次（开发者工具模拟器不等于真机）
- [ ] 涉及本地存储的功能，清空缓存后重新测试一次
- [ ] 控制台无新增 `Error`（`Warning` 可接受，`Error` 必须处理后再推）

> **不测试就推送 = 给未来的自己挖坑。**

### Commit Message 格式（Conventional Commits）

```
<type>(<scope>): <subject>
```

**type：**
- `feat` 新功能
- `fix` Bug 修复
- `refactor` 重构（不改功能）
- `style` 样式调整
- `docs` 文档更新
- `chore` 构建/依赖/配置
- `perf` 性能优化

**scope（宠物星运本专用）：**
`ai` / `cloud` / `upload` / `result` / `fortune-sign` / `my` / `index` / `ui` / `prompt`

**合格示例：**
```
feat(upload): 添加图片压缩逻辑，限制最长边 800px
fix(result): 修复 SSR 稀有度标签颜色在深色背景下不可见的问题
refactor(cloud): 将次数检查与 AI 调用合并为单次云函数调用
style(loading): 将水晶球动画替换为道家黄纸符咒风格
feat(prompt): 新增喵仙道人对柴犬品种的差异化毒舌描述
```

**禁止：**
- `fix bug`
- `update code`
- `WIP`
- 一个 commit 包含多个不相关改动

### 提交前 Checklist
- [ ] 无 `console.log`（`console.error` 保留）
- [ ] 无硬编码 API Key 或敏感信息（env.js 已 gitignore，绝不提交）
- [ ] 新函数有 JSDoc
- [ ] commit message 符合 Conventional Commits 格式
- [ ] **已在开发者工具中测试，核心流程跑通无报错**

---

## 禁止事项一览
| 禁止 | 原因 |
|------|------|
| 直接 commit 到 `main` | 污染稳定版本，无法回滚单个功能 |
| 功能未完成就合并 | 破坏 main 可用性 |
| page 层直接操作 storage | key 散落，难以维护 |
| 将 `DEEPSEEK_API_KEY` 硬编码进非 `env.js` 的文件或提交至 git | 严重安全风险；key 只能存于 `env.js`（已 `.gitignore`） |
| `var` | 作用域问题 |
| 裸 Promise 无错误处理 | 静默失败，用户看不到错误 |
| 魔法数字/字符串（如直接写 `5`） | 提取至常量，集中管理 |
| rpx 以外的尺寸单位 | 多机型适配问题 |
| 硬编码色值（如 `#F5A623`） | 应使用 CSS 变量 `var(--color-primary)` |
