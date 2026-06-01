# 我的小宠运势 · PetLucky 微信小程序

宠物玄学算命小程序。

## 生产部署前置条件

### 微信公众平台 — request 合法域名

小程序前端通过 `wx.request()` 直接调用 DeepSeek API，**必须**在微信公众平台将该域名加入白名单，否则生产环境所有 AI 请求会被拦截。

配置路径：**微信公众平台 → 开发 → 开发设置 → 服务器域名 → request 合法域名**

需要添加的域名：

```
https://api.deepseek.com
```

> 开发者工具本地调试时，`project.config.json` 中 `"urlCheck": false` 会跳过此检查；
> 但真机预览和正式版均受该白名单约束。

## 本地开发

用微信开发者工具打开项目根目录（`project.config.json` 所在层）即可。

API Key 存放在 `miniprogram/utils/env.js`（已加入 `.gitignore`，不提交到 git）。