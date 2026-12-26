# 发布流程

> 版本号唯一来源：`miniprogram/app.js` 的 `globalData.version`。
> 三处必须一致：该常量、git tag、上传时填的版本号。

## 流程

```
改版本号 → 更新 CHANGELOG → 跑静态检查 → 跑冒烟测试 → commit + tag → 上传 → 平台提审
```

### 1. 改版本号

```js
// miniprogram/app.js
globalData: { version: 'X.Y.Z' }
```

语义化：`X` 不兼容改动 / `Y` 新功能 / `Z` 修复。

### 2. 更新 CHANGELOG

把 `## [未发布]` 改成 `## [vX.Y.Z] - YYYY-MM-DD`。

写法要求：**说清楚「为什么」而不只是「做了什么」**。

```markdown
✗ 修复了图片压缩问题
✓ 手机原图压不下来导致真机解读必挂：wx.compressImage 的 quality 只降画质
  不降分辨率，4032×3024 压到 quality 30 仍是原分辨率，base64 常在 800KB~2MB，
  撞上 setData 单次 1024KB 的硬限制。改为同时限制边长。
```

半年后回头看，只有第二种写法救得了你。

### 3. 静态检查

```bash
bash scripts/pre-release-check.sh
```

覆盖：图片死引用、未引用资源、`console.log` 残留、密钥泄露、分享接口覆盖、JS 语法、包体、敏感词。

### 4. 冒烟测试（不可跳过）

```bash
# 前置：开发者工具开着本项目
/Applications/wechatwebdevtools.app/Contents/MacOS/cli auto --project {{PROJECT_PATH}} --auto-port 9420
node scripts/smoke-test.js
```

**必须包含一次真实的端到端业务流程**，不能只验数据层和页面能否打开。

> 本项目的教训：改了十几轮，只验了数据层和页面渲染就上传，
> 用户真机一试即报错。最后一次真实业务调用其实停在几小时前。

### 5. 提交并打 tag

```bash
git add -A
git commit -m "chore(release): vX.Y.Z"
git tag -a vX.Y.Z -m "vX.Y.Z"
```

### 6. 上传

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli upload \
  --project {{PROJECT_PATH}} -v X.Y.Z -d "一句话说明本版改了什么"
```

上传只是把开发版放到平台，**不会自动提审或发布**。

### 7. 真机验一遍（模拟器测不出的部分）

- [ ] 核心流程完整走通
- [ ] 涉及相册/相机/定位的权限弹窗
- [ ] 大文件场景（真实手机照片，不是测试图）
- [ ] 分享给好友、分享到朋友圈的封面裁切
- [ ] 清掉本地缓存后重新走一遍

生成预览码：

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli preview \
  --project {{PROJECT_PATH}} --qr-format image --qr-output ~/Downloads/preview_qr.png
```

> 输出路径的目录必须已存在，否则报「二维码输出路径无效」。预览码约 25 分钟过期。

### 8. 平台提审

公众平台 → 管理 → 版本管理 → 开发版本 → 提交审核。

- **类目要选对**（选错是常见驳回原因）
- 功能页面路径一般填首页
- 「补充说明」栏值得写：说明内容性质、是否收费、有无特殊资质要求，能减少误判

审核通过后回版本管理点「发布」。

## 发布后盯什么

- [ ] 成本（AI 类应用按调用量估，见 `AI-COST.md`）
- [ ] 云服务套餐到期日 ← **过期会悄悄改权限**，例如云存储退回「仅创建者可读写」，
      所有通过 `cloud://` 引用的图片会对其他用户全部裂图
- [ ] 用户反馈入口的内容

## 回滚

平台版本管理里可以「回退到上一版本」。所以**每次发布都要打 tag**，否则对不上代码。
