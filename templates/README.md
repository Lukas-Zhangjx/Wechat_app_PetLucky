# 微信小程序 / AI 应用开发模板

从「宠物星运本」项目里抽出来的一套可复用流程。规范条文到处都能抄，**这套东西真正的价值在 `docs/WECHAT-PITFALLS.md`**——那些坑是一个个踩出来的，有几个直接导致过线上故障。

## 怎么用

新项目起步时：

```bash
cp -r templates/CLAUDE.md          新项目/CLAUDE.md
cp -r templates/docs               新项目/docs
cp -r templates/scripts            新项目/scripts
```

然后全局替换这些占位符：

| 占位符 | 换成 | 例 |
|---|---|---|
| `{{PROJECT_NAME}}` | 项目名 | 宠物星运本 |
| `{{PROJECT_PATH}}` | 项目绝对路径 | `/Users/you/workspace/MyApp` |
| `{{APPID}}` | 小程序 AppID | `wx1234567890abcdef` |
| `{{CLOUD_ENV}}` | 云开发环境 ID | `cloud1-xxxxxxxx` |
| `{{MAIN_FUNC}}` | 主云函数名 | `aiProxy` |
| `{{SCOPES}}` | commit scope 清单 | `ai / cloud / upload / result` |

## 文件清单

```
CLAUDE.md                      项目规范（给 AI 协作者看的，也是给自己看的）
docs/
  RELEASE.md                   发布流程与检查清单 ← 每次发版照着走
  SECURITY-CHECKLIST.md        发版前安全实测（不是走过场，是真打一遍）
  WECHAT-PITFALLS.md           微信小程序踩坑速查 ← 最值钱的一份
  AI-COST.md                   AI 应用成本控制
scripts/
  smoke-test.js                冒烟测试骨架（上传前必跑）
  pre-release-check.sh         静态扫描：死引用 / console / 密钥 / 敏感词
```

## 三条最该记住的

1. **上传前必须跑一次真实的端到端流程**，不是只验数据层和页面渲染。
   本项目吃过亏：改了十几轮，最后一次真实解读停在几小时前，上传后用户真机一试即报错。

2. **模拟器不等于真机**。`setData` 的 1MB 上限、照片真实体积、相册权限弹窗，
   这几类问题模拟器一个都测不出来。

3. **复现不出来就别猜**，先让错误可被诊断（把真实原因暴露到用户可见的地方），
   再等下一次复现。盲猜会浪费整个下午。
