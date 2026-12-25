# 宠物立绘清单

结果页按 `breed_key` + `rarity` 取图。图片存云存储，不进小程序包。

## 画风标准（prompt 必带）

`chibi kawaii watercolor, 1:1 square card, sparkles, big round eyes`

| 档位 | 表情 | 色调基调 |
|---|---|---|
| R | 沮丧、耷拉耳朵、含泪 | 偏冷偏灰 |
| SR | 面无表情、平淡麻木 | 中性 |
| SSR | 得意、神气、笑开花 | 偏暖偏亮 |

**背景必须是该人设的专属场景，不得复用。** 色调只定情绪，场景要各不相同——
网吧是网吧、工地是工地、太空是太空、后厨是后厨。同一张背景出现两次即为不合格。

> prompt 必须短，长 prompt 会让 Gemini 网页端卡死。成功率约 70%，失败重试即可。

## 分配表：12 犬种 × 3 档，人设全局唯一

| 犬种 | R | SR | SSR |
|---|---|---|---|
| 柯基 corgi | 流浪 ✅ | 上班族 ✅ | 暴发户 ✅ |
| 柴犬 shiba | 家徒四壁 ✅ | 小店老板 ✅ | 武林盟主 ✅ |
| 金毛 golden | 蹭饭 ✅ | 护士 ✅ | 皇室 ✅ |
| 拉布拉多 labrador | 捡破烂 ✅ | 外卖骑手 ✅ | 船长 ✅ |
| 泰迪 poodle | 卖火柴 ✅ | 理发师 ✅ | 明星 ✅ |
| 博美 pomeranian | 屋檐躲雨 ✅ | 健身教练 ✅ | 古董收藏家 ✅ |
| 哈士奇 husky | 搬砖工 ✅ | 快递员 ✅ | 宇航员 ✅ |
| 边牧 bordercollie | 洗碗工 ✅ | 程序员 ✅ | 总裁 ✅ |
| 法斗 frenchie | 发传单 ✅ | 保安 ✅ | 米其林大厨 ✅ |
| 萨摩耶 samoyed | 睡网吧 ✅ | 咖啡师 ✅ | 交响乐指挥 ✅ |
| 比熊 bichon | 代驾 ✅ | 中学老师 ✅ | 科学家 ✅ |
| 田园犬 villagedog | 排队领救济 ✅ | 出租车司机 ✅ | 赛车手 ✅ |
| **人类♂ human_m** | — | 都市白领（积极）✅ | 红毯高光 ✅ |
| **人类♀ human_f** | — | 都市白领（积极）✅ | 领奖台夺冠 ✅ |

> `human_m` / `human_f`：DeepSeek 识别出照片里是人（自拍）时返回对应 key，
> 文案走「两脚直立猿」梗。
>
> **人类组不设 R 档**：吐槽自家宠物好笑，吐槽用户自己不好笑。
> 自拍的人不想看到凄惨版的自己，所以只给 SR（精神饱满的白领）和 SSR（高光时刻），
> 形象都往好看、积极里做。

**狗组已全部完成**：12 犬种 × 3 档 = 36 张，加柯基随机池 5 张、人类组 4 张、神秘兜底 1 张，共 46 张在云存储。

### 需作废重出

已全部重出，下表仅作记录。

| 文件 | 原因 |
|---|---|
| `shiba_ssr_tycoon` | 与柯基暴发户撞，且两者同为橘色系 |
| `golden_sr_office` | 与柯基上班族撞 |
| `husky_r_scavenger` | 捡破烂改分给拉布拉多 |
| `bichon_r_moocher` | 蹭饭改分给金毛 |
| `frenchie_sr_office` | 与柯基上班族撞 |
| `pomeranian_ssr_tycoon` | 与柯基暴发户撞 |
| `villagedog_r_wanderer` | 与柯基流浪撞，且两者同为黄色系 |
| `shiba_sr_shopkeeper` | 旧文件与 `corgi_sr_courier` 字节完全相同——当初传错了图，柴犬 SR 用户看到的是一只柯基 |

### 柯基额外变体（保留，柯基专属随机池）

`corgi_r_empty` / `corgi_r_moocher` / `corgi_r_scavenger`
`corgi_sr_shopkeeper` / `corgi_sr_courier`

> 这 5 张人设已分给别的犬种，但柯基的版本保留——同一 `breed_key=corgi` 下随机抽，增加复玩变化。

## 猫 / 爬宠 / 小宠分配表（人设与狗组全局不重复）

| 物种 | 品种 | R | SR | SSR |
|---|---|---|---|---|
| 猫 | 橘猫 orangetabby | 夜市收摊 ✅ | 食堂打饭 ✅ | 美食评论家 ✅ |
| 猫 | 狸花 dragonli | 下水道捕鼠 ✅ | 巡夜更夫 ✅ | 大内侍卫 ✅ |
| 猫 | 奶牛 tuxedo | 修水管 ✅ | 西餐侍者 ✅ | 魔术师 ✅ |
| 猫 | 三花 calico | 菜场摆摊 ✅ | 裁缝 ✅ | 时装设计师 ✅ |
| 猫 | 英短 britishshorthair | 仓库搬运 ✅ | 银行柜员 ✅ | 伯爵 ✅ |
| 猫 | 布偶 ragdoll | 地铁卖唱 ✅ | 钢琴调律师 ✅ | 芭蕾首席 ✅ |
| 猫 | 暹罗 siamese | 锅炉工 ✅ | 夜班保洁 ✅ | 宫廷舞者 ✅ |
| 猫 | 黑猫 blackcat | 雨夜送信 ✅ | 深夜电台 DJ ✅ | 大侦探 ✅ |
| 爬宠 | 乌龟 turtle | 迟到的考生 ✅ | 档案管理员 ✅ | 长寿仙翁 ✅ |
| 爬宠 | 豹纹守宫 leopardgecko | 断尾摆地摊 ✅ | 霓虹招牌电工 ✅ | 珠宝鉴定师 ✅ |
| 爬宠 | 鬃狮蜥 beardeddragon | 工地看守 ✅ | 公园下棋 ✅ | 荒漠领主 ✅ |
| 爬宠 | 变色龙 chameleon | 油漆工 ✅ | 舞台布景师 ✅ | 顶级画家 ✅ |
| 爬宠 | 蛇 snake | 被当跳绳 ✅ | 瑜伽教练 ✅ | 医神权杖 ✅ |
| 小宠 | 仓鼠 hamster | 跑轮血汗工厂 ✅ | 仓库盘点员 ✅ | 囤货大亨 ✅ |
| 小宠 | 兔子 rabbit | 偷菜被抓 ✅ | 田径陪练 ✅ | 月宫捣药仙 ✅ |
| 小宠 | 龙猫 chinchilla | 没沙的澡盆 ✅ | 干洗店店员 ✅ | 热气球旅行家 ✅ |
| 小宠 | 荷兰猪 guineapig | 实验室小白鼠 ✅ | 草料质检员 ✅ | 歌唱家 ✅ |
| 小宠 | 刺猬 hedgehog | 被当成刷子 ✅ | 园艺修剪工 ✅ | 铠甲骑士 ✅ |
| 小宠 | 鹦鹉 parrot | 学舌被赶出门 ✅ | 电话客服 ✅ | 同声传译 ✅ |

**全部完成**：31 个品种 × 3 档 = 93 张，加柯基随机池 5 张、柴犬 SR 变体 1 张、
人类组 4 张、神秘兜底 1 张，云存储共 104 张，`PERSONA_MAP` 注册 103 个，无缺口。

### 本批画风（猫/爬宠/小宠 + 4 张狗补缺）

狗组前 26 张沿用旧画风不动。本批在旧 prompt 基础上去掉「很 AI」的数码质感：

```
chibi kawaii character, very big head, tiny short body, huge round sparkly eyes, super cute.
Painted as a hand-made children's picture book: soft flat watercolor washes on visibly
textured paper, thin slightly uneven ink outlines, limited muted palette, matte finish.
No digital gloss, no airbrush, no glow, no 3D shading, no photorealism,
no realistic body proportions. 1:1 square, a few simple sparkles, no text.
```

> 注意：`chibi / 大头小身 / 超大圆眼` 这几项不能省。只写「绘本水彩」会画成写实身材，
> 与现有立绘和产品定位都对不上。

一次 prompt 可出 3-4 张（一个品种的 R/SR/SSR），比逐张生成快得多。
但 Chrome 对同一域名的**多次自动下载**默认拦截，触发后该域名的下载权限会被置为
「阻止」，连单张都存不下来，且页面内无法解除——必须在
`chrome://settings/content/automaticDownloads` 把 gemini.google.com 加入允许。

## 产出规格

- 原图 `*_hires.jpg` 存档（2048px）
- 投产版 320px，JPEG q88，约 25K/张
- 上传云存储后由 `breed_key` + `rarity` 映射 fileID

## 上传方式

```bash
tcb login --flow device                    # 首次需浏览器授权
tcb storage upload <本地目录> personas -e cloud1-d1goyubq4d03c7f9e
tcb storage url personas/<任一文件> -e cloud1-d1goyubq4d03c7f9e   # 取 bucket 段
```

当前 fileID 前缀（已写入 `miniprogram/utils/persona.js`）：

```
cloud://cloud1-d1goyubq4d03c7f9e.636c-cloud1-d1goyubq4d03c7f9e-1436300514/personas/
```

补新立绘时：生成 → 放本地任意目录 → `tcb storage upload` → 在 `persona.js` 的 `PERSONA_MAP` 里登记，**不要**放进 `miniprogram/images/`。

**存储权限必须是「所有用户可读」**，否则管理员上传的文件其他用户读不到，立绘会全部裂图：

```bash
tcb storage rules get -e cloud1-d1goyubq4d03c7f9e      # 应为 All users can read
tcb storage rules update --acl READONLY -e cloud1-d1goyubq4d03c7f9e
```

该设置属付费能力，免费体验版会报「暂不支持开启该增值能力」。
