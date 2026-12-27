const https = require('https');
const cloud = require('wx-server-sdk');
const env = require('./env');
const { buildLabelPrompt, BREEDS, ENUMS } = require('./prompts');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const BASE_LIMIT = 1;          // 每日基础额度
const PROFILE_BONUS = 1;       // 完善宠物档案的一次性加成（每周期一次）
const LIMIT_ENABLED = true;
const DEEPSEEK_MODEL = 'deepseek-flash';
// 只需要吐一个六字段的枚举 JSON，实测输出 40~54 token。给到 300 是为了
// 容忍模型偶尔先吐一点废话；不再需要早先那 8000（那是生成长文案时代的值）。
const MAX_TOKENS = 300;
// 单次请求超时。解析失败会重试一次，两次加起来必须留在云函数 120s 超时以内，
// 所以这里不能超过 55s（实测单次 8~36s，留足余量）。
const REQUEST_TIMEOUT = 55 * 1000;

// 入参上限。客户端的 maxlength 只是界面约束，构造请求可以绕过——
// 实测发 3000 字的宠物名能直接打进 prompt。改成只上送照片之后，文本字段
// 已经不进模型，但 claimProfileBonus 仍要校验档案字段，所以上限保留。
const MAX_FIELD = 32;
// 客户端协议版本。3 = 云端只回标签、文案本地组装；低于此值的是旧版小程序。
const CLIENT_MIN = 3;
const MAX_IMAGE_B64 = 400 * 1024;   // 客户端压缩后约 190KB，留一倍余量

// ---- 工具 ----

/** 每日额度以 12:00 为界，返回当前周期起始时间戳 */
function getPeriodStart() {
  const now = new Date();
  const t12 = new Date(now);
  t12.setHours(12, 0, 0, 0);
  if (now < t12) t12.setDate(t12.getDate() - 1);
  return t12.getTime();
}

/** 该周期的实际可用额度 = 基础额度 + 已获得的加成 */
function getEffectiveLimit(doc) {
  return BASE_LIMIT + (doc?.bonus || 0);
}

/** 读取当前周期的用量文档，不存在返回 null */
async function getUsageDoc(openid) {
  const { data } = await db.collection('user_usage')
    .where({ openid, reset_at: db.command.gte(getPeriodStart()) })
    .get();
  return data[0] || null;
}

/** POST 到 DeepSeek Chat Completions，返回解析后的响应体 */
function postDeepSeek(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname: 'api.deepseek.com',
      path: '/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
      timeout: REQUEST_TIMEOUT,
    }, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`DeepSeek HTTP ${res.statusCode}: ${raw.slice(0, 200)}`));
          return;
        }
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(new Error('DeepSeek 返回非 JSON：' + raw.slice(0, 200)));
        }
      });
    });
    req.on('timeout', () => { req.destroy(new Error('DeepSeek 请求超时')); });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * 从模型回复里抽出 JSON 对象。
 * 开了 response_format=json_object 后正常情况就是纯 JSON，先直接 parse；
 * 只有模型违约裹了代码块或前言时才退回正则截取。
 */
function extractJson(content) {
  if (!content) throw new Error('模型返回内容为空');
  try {
    return JSON.parse(content);
  } catch (e) { /* 落到下面的截取逻辑 */ }

  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('返回内容中找不到 JSON：' + content.slice(0, 150));
  return JSON.parse(match[0]);
}

/**
 * 调模型拿一份标签，JSON 解析失败时重试一次。
 *
 * 枚举输出比早先的长文案稳得多（没有长字符串就没有未转义引号的问题），
 * 但重试仍然保留：模型偶尔会把预算烧在内部推理上返回空内容。
 * 扣次数在成功之后，所以重试不会多扣用户的额度。
 *
 * @returns {Promise<object>} 解析后的标签对象
 */
async function requestLabels(system, userContent) {
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await postDeepSeek({
      model: DEEPSEEK_MODEL,
      max_tokens: MAX_TOKENS,
      // 强制 JSON 输出，避免模型裹 markdown 代码块或加前言
      response_format: { type: 'json_object' },
      // 关掉模型的内部推理。deepseek-flash 默认开启，实测它占输出 token 的
      // 一半以上（968 → 422），而这部分用户一个字都看不到，纯烧钱还拖慢响应。
      // 实测关掉后品种识别、文案质量、JSON 有效性都没有下降，耗时还少 40%。
      // 等价写法：reasoning_effort: 'none'（OpenAI 兼容口径，换供应商时用那个）
      thinking: { type: 'disabled' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userContent },
      ],
    });

    const choice = res?.choices?.[0];
    const usage = res?.usage || {};

    // deepseek-flash 偶尔会把整个 token 预算烧在内部推理上，返回
    // finish_reason=length 且 content 为空。这是概率性的，重试一次通常就好，
    // 所以这里走重试而不是直接抛——早先的实现在这里直接 throw，
    // 等于放弃了唯一一次自救机会。
    if (choice?.finish_reason === 'length') {
      lastErr = new Error(
        `模型输出被截断（max_tokens=${MAX_TOKENS}，本次推理 ${usage.completion_tokens_details?.reasoning_tokens ?? '?'} tok）`
      );
      console.warn(`[label] 第 ${attempt} 次被截断：${lastErr.message}`);
      continue;
    }

    try {
      return extractJson(choice?.message?.content);
    } catch (e) {
      lastErr = e;
      console.warn(`[label] 第 ${attempt} 次解析失败：${e.message}｜finish=${choice?.finish_reason}｜输出 ${usage.completion_tokens ?? '?'} tok`);
    }
  }
  throw lastErr;
}

/** 截断并去空白；入参一律当不可信处理 */
function clean(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

// ---- handlers ----

/** 入参：{ remaining } —— 查询当前周期剩余次数 */
async function handleCheckUsage(openid) {
  if (!LIMIT_ENABLED) return { remaining: 99 };
  try {
    const doc = await getUsageDoc(openid);
    return {
      remaining: Math.max(0, getEffectiveLimit(doc) - (doc?.count || 0)),
      bonusClaimed: Boolean(doc?.bonus),
    };
  } catch (e) {
    return { remaining: BASE_LIMIT, bonusClaimed: false };
  }
}

// 枚举白名单。模型偶尔会吐出不在枚举里的值（拼写变体、英文同义词），
// 落不到语料上页面就会退化成兜底文案，所以在服务端先归一化。
const ENUM_FALLBACK = { coat: 'mixed', pose: 'lie_down', gaze: 'straight', mouth: 'closed', scene: 'other' };

/**
 * 把模型返回的标签收进枚举内。
 * 不在白名单的值一律换成该字段的兜底值，而不是原样透传——
 * 客户端语料是按枚举键索引的，透传等于让那一栏变空。
 * @param {object} raw 模型返回的对象
 * @returns {{breed_key:string, coat:string, pose:string, gaze:string, mouth:string, scene:string}}
 */
function normalizeLabels(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const take = (key) => {
    const v = String(o[key] == null ? '' : o[key]).trim().toLowerCase();
    return ENUMS[key].indexOf(v) >= 0 ? v : ENUM_FALLBACK[key];
  };
  const breed = String(o.breed_key == null ? '' : o.breed_key).trim().toLowerCase();
  return {
    breed_key: BREEDS.indexOf(breed) >= 0 ? breed : 'unknown',
    coat: take('coat'),
    pose: take('pose'),
    gaze: take('gaze'),
    mouth: take('mouth'),
    scene: take('scene'),
  };
}

/**
 * 入参：{ imageBase64 }（其余字段客户端自己用，这里不再读取）
 * 返回：{ ok: true, tags, remaining } 或 { ok: false, code, message }
 * 顺序：校验次数 → 调模型打标签 → 扣次数，确保失败时不扣次数
 *
 * 注意这里**不返回任何文案**。文案全部由客户端 utils/reading/ 本地组装，
 * 原因见 prompts.js 顶部。宠物名、问卷答案等也不再上送给模型。
 */
async function handleFortune(openid, event) {
  // 线上旧版本客户端期望这里返回成品文案（result.result）。改成只回标签之后，
  // 它会拿到 undefined 并静默退化成「水晶球罢工」的兜底文案，还照扣一次额度。
  // 所以要求新客户端自报版本，老客户端直接给一句看得懂的提示、不扣次数。
  if (Number(event.client) < CLIENT_MIN) {
    return { ok: false, code: 'CLIENT_OUTDATED', message: '小程序已更新，请退出后重新进入' };
  }

  const imageBase64 = typeof event.imageBase64 === 'string' ? event.imageBase64 : '';

  if (!imageBase64) {
    return { ok: false, code: 'PHOTO_REQUIRED', message: '请先上传一张照片' };
  }
  if (imageBase64.length > MAX_IMAGE_B64) {
    return { ok: false, code: 'IMAGE_TOO_LARGE',
             message: `照片过大（${Math.round(imageBase64.length / 1024)}KB），请重新选择` };
  }

  // 1. 先校验额度，不够直接拒绝，不调模型
  let usageDoc = null;
  if (LIMIT_ENABLED) {
    usageDoc = await getUsageDoc(openid);
    if ((usageDoc?.count || 0) >= getEffectiveLimit(usageDoc)) {
      return { ok: false, code: 'LIMIT_EXCEEDED', message: '今日次数已用完' };
    }
  }

  // 2. 看图打标签
  const { system, user } = buildLabelPrompt();
  const raw = await requestLabels(system, [
    { type: 'text', text: user },
    { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
  ]);
  const tags = normalizeLabels(raw);

  // 3. 成功后才扣次数
  if (LIMIT_ENABLED) {
    if (usageDoc) {
      await db.collection('user_usage').doc(usageDoc._id).update({
        data: { count: db.command.inc(1), updated_at: Date.now() },
      });
    } else {
      await db.collection('user_usage').add({
        data: { openid, count: 1, reset_at: getPeriodStart(), updated_at: Date.now() },
      });
    }
  }

  // 解读历史改存客户端本地（miniprogram/utils/storage.js），云端不再留存与 openid
  // 关联的解读内容：历史只给用户自己回看，云端没有任何一方需要读它。
  // 额度 user_usage 仍然必须留在云端，否则清缓存即可无限免费调用。

  const used = (usageDoc?.count || 0) + 1;
  return { ok: true, tags, remaining: Math.max(0, getEffectiveLimit(usageDoc) - used) };
}

/**
 * 入参：{ pet: { petName, petGender, petBreed, petColor, petAge, petPhoto } }
 * 返回：{ ok, granted, remaining, reason }
 * 档案存于客户端本地，云端无法直接读取，因此由客户端提交字段、云端校验完整性后记账。
 * 每个周期只发放一次，重复调用幂等。
 */
async function handleClaimProfileBonus(openid, event) {
  const pet = event.pet || {};
  const KEYS = ['petName', 'petGender', 'petBreed', 'petColor', 'petAge', 'petPhoto'];
  const vals = KEYS.map(k => clean(pet[k], MAX_FIELD));

  // 注意：档案存在客户端本地，服务端无从核实真伪——这里只能挡住最省事的伪造
  // （全填单字符、六项填一样的值）。它是激励用的糖，不是安全边界：
  // 真正兜住成本的是每日额度，这个加成最多让一个人多算一次。
  const filled = vals.every(v => v !== '');
  const tooShort = vals.some(v => v.length < 1);
  const allSame = new Set(vals).size === 1;
  const photoLooksReal = /[/.]/.test(vals[KEYS.indexOf('petPhoto')]);
  if (!filled || tooShort || allSame || !photoLooksReal) {
    return { ok: false, granted: false, reason: 'INCOMPLETE' };
  }

  const doc = await getUsageDoc(openid);
  if (doc?.bonus) {
    return { ok: true, granted: false, reason: 'ALREADY_CLAIMED',
             remaining: Math.max(0, getEffectiveLimit(doc) - (doc.count || 0)) };
  }

  if (doc) {
    await db.collection('user_usage').doc(doc._id).update({
      data: { bonus: PROFILE_BONUS, updated_at: Date.now() },
    });
  } else {
    await db.collection('user_usage').add({
      data: { openid, count: 0, bonus: PROFILE_BONUS, reset_at: getPeriodStart(), updated_at: Date.now() },
    });
  }
  // 已用次数可能超过「基础 + 加成」（比如加成是在用完额度之后才领的），
  // 不夹到 0 的话客户端会直接显示「今日剩余 -38 次」
  const used = doc?.count || 0;
  return {
    ok: true,
    granted: true,
    remaining: Math.max(0, BASE_LIMIT + PROFILE_BONUS - used),
  };
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();

  switch (event.action) {
    case 'fortune':
      try {
        return await handleFortune(OPENID, event);
      } catch (e) {
        // message 会被客户端弹窗展示（截断到 80 字），线上排查全靠它
        console.error('[fortune] failed:', e && e.message, e && e.stack);
        return { ok: false, code: 'AI_FAILED', message: (e && e.message) || String(e) };
      }
    case 'checkUsage': return handleCheckUsage(OPENID);
    case 'claimProfileBonus':
      try {
        return await handleClaimProfileBonus(OPENID, event);
      } catch (e) {
        console.error('[claimProfileBonus] failed:', e.message);
        return { ok: false, granted: false, reason: 'ERROR' };
      }
    // getRecords 已下线：历史改存客户端本地，云端不再留存解读内容
    default:           return { ok: false, code: 'UNKNOWN_ACTION', message: '未知操作' };
  }
};
