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

## 后续（本轮不做）

云函数侧的 `breed_key` 枚举已覆盖全部四个物种并实测可正确识别，但 `PERSONA_MAP`
里只注册了狗组和人形，**猫 / 爬宠 / 小宠目前 100% 落神秘图兜底**。补图时按下面
的 key 命名，画完上传云存储后在 `miniprogram/utils/persona.js` 注册即可生效：

| 物种 | breed_key 枚举 |
| --- | --- |
| 猫 | `ragdoll` `britishshorthair` `americanshorthair` `siamese` `persian` `mainecoon` `scottishfold` `orangetabby` `tuxedo` `calico` `dragonli` `blackcat` |
| 爬宠 | `turtle` `tortoise` `leopardgecko` `beardeddragon` `chameleon` `snake` `lizard` `pacmanfrog` `axolotl` |
| 小宠 | `hamster` `rabbit` `chinchilla` `guineapig` `hedgehog` `sugarglider` `ferret` `parrot` `goldfish` |

> 枚举改动要同步 `cloudfunctions/aiProxy/prompts.js` 里四份 schema 的 `breed_key`
> 字段（四份内容相同，改时一起改）。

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
