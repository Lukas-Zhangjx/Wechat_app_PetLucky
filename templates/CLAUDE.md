# {{PROJECT_NAME}} · 项目规范

> 这份文件同时给人和 AI 协作者看。写清楚「为什么」比罗列「是什么」有用——
> 规则背后的原因没写下来，半年后就会有人（包括你自己）把它改回去。

## 项目信息

- **框架**：原生微信小程序，JavaScript ES6+
- **AppID**：`{{APPID}}`
- **后端**：微信云开发（CloudBase），环境 `{{CLOUD_ENV}}`，无独立服务器
- **主云函数**：`{{MAIN_FUNC}}`
- **云函数运行时**：Nodejs20.19 以上（低版本跑不了新版 `wx-server-sdk`，
  见 `docs/WECHAT-PITFALLS.md`）
- **密钥**：只存于 `cloudfunctions/{{MAIN_FUNC}}/env.js`（已 gitignore），
  **客户端不得持有任何密钥**——小程序包可被解包

## 发布前必做

```bash
bash scripts/pre-release-check.sh     # 静态扫描
node scripts/smoke-test.js            # 冒烟测试（含真实端到端流程）
```

完整流程见 `docs/RELEASE.md`。发版前的安全实测见 `docs/SECURITY-CHECKLIST.md`。

> **不跑冒烟就上传 = 给用户当测试员。**
> 另注意：开发者工具经常不热更新，页面会跑旧代码（表现为新加的 data 字段
> 在页面里不存在）。遇到就 `cli close` 再重开，别浪费时间怀疑代码。

## 分层规则（硬性约束）

- **pages 层**：只做 UI 渲染和事件响应，不写业务逻辑
- **禁止**在 pages 层直接调 `wx.setStorageSync` / `wx.getStorageSync`
- 所有存储操作 → `utils/storage.js`
- 所有网络 / 云数据库操作 → `utils/api.js` → 云函数
- **utils 层**：纯函数，无副作用，不调微信 API（storage 类除外）
- **cloudfunctions 层**：唯一可持有密钥的位置

## 命名规范

- 目录：kebab-case
- JS 变量/函数：camelCase，函数以动词开头
- 常量：UPPER_SNAKE_CASE
- 布尔变量：`is` / `has` / `can` 前缀
- CSS 类名：BEM
- 禁止无意义缩写（`d`、`tmp`、`cb`）

## JS 规范

- 禁止 `var`
- 异步用 `async/await`，回调嵌套不超过 2 层
- 裸 Promise 必须有 `.catch()`
- 函数不超过 40 行，文件不超过 300 行
- 所有 `wx.getStorageSync` 必须有 `try/catch` 和 fallback 默认值
- **不参与渲染的大数据不要放进 `data`**，用实例字段——
  `setData` 单次有 1024KB 硬限制，超了在真机上会失败

## WXML / WXSS 规范

- 超过 2 个属性时每个属性单独一行
- `wx:for` 必须加 `wx:key`
- 禁止模板内写复杂逻辑，提取到 js 后绑定计算字段
- 尺寸单位全部用 `rpx`，禁止 `px`
- 颜色全部用 CSS 变量，禁止硬编码色值
- 图片源图宽度 ≥ 显示 rpx × 1.6（3 倍屏下才不发虚）

## 注释规范（强制）

- **每个文件顶部**说明用途
- **所有函数**要有注释，公共函数用 JSDoc
- **每个非显然的判断/分支**说明意图，重点写**为什么这么做**
- **云函数每个 handler** 注释入参与返回格式
- 禁止无意义注释（`// 设置值`）
- `TODO` / `FIXME` 必须写原因和预期处理方式

> 好注释的标准：删掉它，下一个人会不会做错决定？会，就该留。

## Git 工作流

每个功能开一个分支，测试通过后合并回 main。

> ⚠️ 别在开发者工具开着时做大幅度分支切换——切到落后很多的分支会把
> 已删除的文件还原到工作区，工具的文件索引会卡死在那一刻，之后上传会报
> 莫名其妙的 ENOENT。见 `docs/WECHAT-PITFALLS.md`。

### Commit Message

```
<type>(<scope>): <subject>
```

**type**：`feat` / `fix` / `refactor` / `style` / `docs` / `chore` / `perf` / `security`

**scope**：`{{SCOPES}}`

正文写清楚**为什么**，不只是改了什么：

```
✓ fix(upload): 手机原图压不下来导致真机解读必挂

  wx.compressImage 的 quality 只降画质不降分辨率，4032x3024 压到
  quality 30 仍是原分辨率，base64 常在 800KB~2MB，撞上 setData
  单次 1024KB 的硬限制——这正是「模拟器全过、真机一试就挂」的原因。

✗ fix: 修复图片问题
```

### 提交前 Checklist

- [ ] 无 `console.log`（`console.error` 保留）
- [ ] 无硬编码密钥
- [ ] 新函数有 JSDoc
- [ ] commit message 符合规范
- [ ] **已在开发者工具里跑通核心流程**

## 禁止事项

| 禁止 | 原因 |
|---|---|
| 直接 commit 到 `main` | 无法回滚单个功能 |
| 功能未完成就合并 | 破坏 main 可用性 |
| page 层直接操作 storage | key 散落，难以维护 |
| 密钥写进客户端或提交 git | 小程序包可解包，等于公开 |
| 大数据放进 `setData` | 撞 1024KB 上限，真机失败 |
| 只靠客户端做校验 | 构造请求即可绕过，服务端必须独立校验 |
| 裸 Promise 无错误处理 | 静默失败，用户看不到错误 |
| 魔法数字/字符串 | 提取为常量 |
| `rpx` 以外的尺寸单位 | 多机型适配 |
| 硬编码色值 | 应使用 CSS 变量 |
| 只验数据层就上传 | 必须跑一次真实端到端流程 |
