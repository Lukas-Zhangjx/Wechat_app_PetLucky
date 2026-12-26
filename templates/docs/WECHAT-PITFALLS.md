# 微信小程序踩坑速查

每条都是实际踩过的，标注了现象、原因和解法。排在前面的是**造成过线上故障**的。

---

## 一、造成过线上故障

### 1. `setData` 单次 1024KB 硬限制

**现象**：模拟器怎么测都过，真机一用就挂。

**原因**：把大数据（典型是图片 base64）塞进了 `data`。微信规定 `setData` 单次不得超过 1024KB，超了会失败或截断。模拟器不严格执行，所以测不出来。

**解法**：不参与渲染的大数据**不要放 `data`**，用实例字段。

```js
// ✗ 错
this.setData({ imageBase64: base64 });

// ✓ 对——base64 从不渲染，放 data 只会拖慢 setData 并逼近上限
this._imageBase64 = base64;
this.setData({ imagePreview: tempFilePath });
```

### 2. `wx.compressImage` 只降画质，不降分辨率

**现象**：设了 200KB 上限，实际还是发出去 1~2MB。

**原因**：`quality` 参数只影响 JPEG 压缩率。手机原图 4032×3024，压到 `quality: 30` 仍然是 4032×3024。

**解法**：必须同时用 `compressedWidth` 限制边长（需基础库 2.26.0+，低版本要回落）。多档递减直到达标。

```js
const STEPS = [
  { width: 1280, quality: 75 },
  { width: 1024, quality: 65 },
  { width: 800,  quality: 55 },
  { width: 640,  quality: 45 },
];
for (const step of STEPS) {
  let res;
  try {
    res = await wx.compressImage({ src: filePath, quality: step.quality, compressedWidth: step.width });
  } catch (e) {
    res = await wx.compressImage({ src: filePath, quality: step.quality }); // 低版本回落
  }
  const base64 = wx.getFileSystemManager().readFileSync(res.tempFilePath, 'base64');
  if (base64.length <= MAX_B64) return { base64, tempFilePath: res.tempFilePath };
}
// 关键：循环跑完仍超限要明确失败，不要无条件返回最后一次的结果
```

> 本项目原代码写的是 `if (size <= MAX || quality === 30) return ...`，
> 最后一轮**无条件返回**，上限形同虚设。

### 3. 分享到朋友圈是**另一个**接口

**现象**：「分享给朋友」能用，「分享到朋友圈」菜单项灰着。

**原因**：`onShareAppMessage` 只管转发给好友，朋友圈要单独实现 `onShareTimeline`。

**解法**：每个页面两个都要写。另外注意：
- **没有**可供按钮直接触发朋友圈分享的 API。`open-type="share"` 只对应转发给好友。想引导用户发朋友圈，只能做遮罩指引他点右上角「···」
- 朋友圈封面按 1:1 裁切，准备一张方形图，别用 16:9 的 banner
- 该功能早期仅安卓支持，**现在 iOS 也支持了**，不要按平台屏蔽

### 4. 云函数运行时无法原地修改

**现象**：`tcb config update fn` 报成功，`fn detail` 查出来还是旧运行时。

**原因**：运行时只在首次部署时生效。

**解法**：`tcb fn delete` 后重新 `tcb fn deploy`。删函数不影响数据库和存储。

### 5. Node 16 跑不了新版 `wx-server-sdk`

**现象**：云函数报 `145 code exit unexpected`，**且云端不留任何日志**，无从定位。

**原因**：`wx-server-sdk` 的传递依赖用到了 `WritableStream` 全局对象，Node 18 才有。函数在模块加载阶段就崩，日志都来不及打。

**解法**：运行时用 Nodejs20.19 以上。

**定位技巧**：部署一个探针函数，把 `require` 从模块顶层挪进 handler 里逐个 try，就能看出是哪个模块挂的：

```js
exports.main = async () => {
  const out = { node: process.version };
  for (const m of ['wx-server-sdk', './env', './prompts']) {
    try { require(m); out[m] = 'ok'; } catch (e) { out[m] = String(e.message).slice(0, 200); }
  }
  return out;
};
```

### 6. `package.json` 的 `dependencies` 不能为空

**现象**：云函数报 `Cannot find module 'wx-server-sdk'`。

**原因**：为绕开包体限制清空过 `dependencies`，当时靠开发者工具自动打包兜底；改用「云端安装依赖」后，服务端照 `package.json` 执行 `npm install`，自然装不上。

**解法**：老实声明依赖，用 `.cloudignore` 排除 `node_modules`。

### 7. 云函数子目录导致部署失败

**现象**：部署报 `EISDIR: illegal operation on a directory`。

**原因**：开发者工具 CLI 的打包器处理不了云函数目录下的子目录。

**解法**：云函数目录保持扁平，`utils/x.js` 上移为 `x.js`。

---

## 二、开发期反复浪费时间的

### 8. 开发者工具不热更新

**现象**：改了代码，模拟器还跑旧版（典型表现：新加的 `data` 字段在页面里根本不存在）。

**解法**：`cli close --project <path>` 再重开。**别浪费时间怀疑代码**——先确认工具加载的是不是新版。

### 9. 上传时报不存在的文件

**现象**：`ENOENT: no such file or directory, open '.../pages/xxx/index.js'`，但那个文件早就删了，源码里一处引用都没有。

**原因**：切分支（如 `git checkout main` 到一个落后很多的分支）会把已删除的文件**还原到工作区**，文件监听器抓到了「新增」却漏掉了随后的「删除」，索引就此定格。

**解法**：完全退出开发者工具（`cli quit` + `pkill`）再重开。清编译缓存、关项目重开都没用——索引活在进程里。

**预防**：别在开发者工具开着的时候做大幅度的分支切换。

### 10. 自动化测试的几个坑

用 `miniprogram-automator` 时：

| 现象 | 解法 |
|---|---|
| `navigateTo` 频繁超时 | 改用 `reLaunch` |
| `reLaunch` 到当前已在的页面会挂 | 先跳别的页面再跳回来 |
| 自定义组件内的类选择器查不到且**会一直等** | 先 `page.$('组件标签名')` 拿组件实例，再在组件上查；或直接读 `component.data()` |
| 跑几轮后连接变得不稳 | 重启 `cli auto` 会话 |
| 涉及相册/权限的方法会卡死自动化 | 测试前把对应 `wx.xxx` 方法打桩替换 |

### 11. 云函数日志经常查不到

`tcb logs search` 常常返回空，即便函数确实被调用过。**不要把它当唯一的排查手段**，关键信息要通过返回值带回客户端。

---

## 三、设计上容易做错的

### 12. 失败提示必须带真实原因

**反例**：所有错误都弹同一句「出了点问题，再试一次？」，真实原因只进 `console.error`。真机上用户看不到，反馈时也提供不了任何线索，线上问题完全无法定位。

**正解**：把真实原因截断后带进弹窗。开发期的可诊断性 >> 文案的优雅。

```js
const reason = e.code === 'AI_FAILED' ? e.message : (e.errMsg || e.message || '');
const detail = reason ? `\n\n（${String(reason).slice(0, 80)}）` : '';
wx.showModal({ title: '出了点问题', content: `稍后再试？${detail}` });
```

### 13. 客户端的 `maxlength` 不是校验

界面上的 `maxlength` 构造请求就能绕过。**服务端必须独立做长度和体积上限**，否则成本由调用方决定。

### 14. 客户端提交的数据永远不可信

任何「填完资料送福利」的逻辑，如果资料存在客户端本地，服务端无从核实真伪。这类奖励只能当激励用的糖，**不能当安全边界**——真正的额度控制必须在服务端。

### 15. 文案与素材的对应关系要在同一处约束

如果 AI 生成文案、而配图是事后按字段查表选的，两边会各说各的（文案讲护士、图上是国王）。**把素材目录一并交给模型**，让它选定后照着写。并写一个校验脚本保证两边同步。

---

## 四、合规（国内小程序）

- **封建迷信**是高频驳回点。涉及运势/占卜类内容的，避开「算命、占卜、卦、符、主凶、属阴阳、劫数、化解、应验」这类真·命理术语，老黄历式的「宜/忌」通常可接受
- 注意**注释和 CSS 里的残留词**，清理时容易漏
- **诱导分享**明令禁止：「分享后无需深度互动即可获得利益」会被封分享能力直至封号，规范里直接点名了「续命机会」。想做分享激励，改用激励视频广告
- **隐私保护指引**里每个接口的用途说明必须与该接口的实际能力匹配，写宽了会被驳回。例如「相册（仅写入）」只能说保存图片，不能提 AI 分析或第三方传输
- 类目选错会被驳回，趣味测试类选「工具 → 信息查询」而非占卜算命类
