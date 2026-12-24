const https = require('https');
const cloud = require('wx-server-sdk');
const env = require('./env');
const { buildPrompts } = require('./utils/prompts');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const BASE_LIMIT = 1;          // 每日基础额度
const PROFILE_BONUS = 1;       // 完善宠物档案的一次性加成（每周期一次）
const LIMIT_ENABLED = true;
const DEEPSEEK_MODEL = 'deepseek-flash';
const MAX_TOKENS = 2500;
const REQUEST_TIMEOUT = 90 * 1000;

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

/** 从模型回复里抽出 JSON 对象 */
function extractJson(content) {
  const match = content && content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('返回内容中找不到 JSON');
  return JSON.parse(match[0]);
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

/**
 * 入参：{ petType, petName, petAge, petGender, petBreed, petColor, quizAnswers, imageBase64 }
 * 返回：{ ok: true, result, remaining } 或 { ok: false, code, message }
 * 顺序：校验次数 → 调 AI → 扣次数 → 存档，确保失败不扣次数
 */
async function handleFortune(openid, event) {
  const {
    petType, petName, petAge, petGender, petBreed, petColor,
    quizAnswers, imageBase64,
  } = event;

  // 1. 先校验额度，不够直接拒绝，不调 AI
  let usageDoc = null;
  if (LIMIT_ENABLED) {
    usageDoc = await getUsageDoc(openid);
    if ((usageDoc?.count || 0) >= getEffectiveLimit(usageDoc)) {
      return { ok: false, code: 'LIMIT_EXCEEDED', message: '今日次数已用完' };
    }
  }

  // 2. 组装 prompt，有照片时走多模态 content 数组
  const { system, user } = buildPrompts(petType, {
    petName, petAge, petGender, petBreed, petColor,
    quizAnswers,
    hasPhoto: Boolean(imageBase64),
  });

  const userContent = imageBase64
    ? [
        { type: 'text', text: user },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
      ]
    : user;

  const res = await postDeepSeek({
    model: DEEPSEEK_MODEL,
    max_tokens: MAX_TOKENS,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
  });

  const result = extractJson(res?.choices?.[0]?.message?.content);

  // 3. AI 成功后才扣次数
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

  // 4. 存档失败不影响返回结果
  await db.collection('fortune_records').add({
    data: {
      openid,
      petType:   petType   || '',
      petName:   petName   || '',
      petBreed:  petBreed  || '',
      petGender: petGender || '',
      hasPhoto:  Boolean(imageBase64),
      result,
      created_at: Date.now(),
    },
  }).catch(e => console.error('Save record failed:', e.message));

  const used = (usageDoc?.count || 0) + 1;
  return { ok: true, result, remaining: Math.max(0, getEffectiveLimit(usageDoc) - used) };
}

/**
 * 入参：{ pet: { petName, petGender, petBreed, petColor, petAge, petPhoto } }
 * 返回：{ ok, granted, remaining, reason }
 * 档案存于客户端本地，云端无法直接读取，因此由客户端提交字段、云端校验完整性后记账。
 * 每个周期只发放一次，重复调用幂等。
 */
async function handleClaimProfileBonus(openid, event) {
  const pet = event.pet || {};
  const filled = ['petName', 'petGender', 'petBreed', 'petColor', 'petAge', 'petPhoto']
    .every(k => String(pet[k] || '').trim() !== '');
  if (!filled) return { ok: false, granted: false, reason: 'INCOMPLETE' };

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
  const used = doc?.count || 0;
  return { ok: true, granted: true, remaining: BASE_LIMIT + PROFILE_BONUS - used };
}

/** 返回该用户最近 20 条记录 */
async function handleGetRecords(openid) {
  try {
    const { data } = await db.collection('fortune_records')
      .where({ openid })
      .orderBy('created_at', 'desc')
      .limit(20)
      .get();
    return { records: data };
  } catch (e) {
    return { records: [] };
  }
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();

  switch (event.action) {
    case 'fortune':
      try {
        return await handleFortune(OPENID, event);
      } catch (e) {
        console.error('[fortune] failed:', e.message);
        return { ok: false, code: 'AI_FAILED', message: e.message };
      }
    case 'checkUsage': return handleCheckUsage(OPENID);
    case 'claimProfileBonus':
      try {
        return await handleClaimProfileBonus(OPENID, event);
      } catch (e) {
        console.error('[claimProfileBonus] failed:', e.message);
        return { ok: false, granted: false, reason: 'ERROR' };
      }
    case 'getRecords': return handleGetRecords(OPENID);
    default:           return { ok: false, code: 'UNKNOWN_ACTION', message: '未知操作' };
  }
};
