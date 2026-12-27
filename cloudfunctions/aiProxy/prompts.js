// 看图打标签的 prompt。
//
// ⚠️ 这里**只做图像分类**，不生成任何自然语言。
// 原因：《互联网信息服务深度合成管理规定》把「篇章生成」列为深度合成技术，
// 该服务类目不向个人主体开放（2026-12-27 提审即因此被驳回）。而图像分类
// 不在该规定的技术范围内。所以分工改成：
//   云函数 → 让模型只吐枚举标签
//   客户端 → miniprogram/utils/reading/ 按标签从预置语料组装全部文案
//
// 对应后果是：**这个文件里一个字都不能要求模型写成句子**。
// 任何时候想加一个「让 AI 顺便写一句」的字段，都等于把类目问题带回来。
//
// 枚举值必须与 miniprogram/utils/reading/look.js 的 COAT/POSE/GAZE/MOUTH/PLACE
// 以及 reading/index.js 的 BREED_SPECIES 完全一致，否则标签落不到语料上，
// 页面会退化成兜底文案。由 scripts/check-reading-corpus.js 守住。

const BREEDS = [
  // 狗 12
  'corgi', 'shiba', 'golden', 'labrador', 'poodle', 'pomeranian',
  'husky', 'bordercollie', 'frenchie', 'samoyed', 'bichon', 'villagedog',
  // 猫 8
  'orangetabby', 'dragonli', 'tuxedo', 'calico',
  'britishshorthair', 'ragdoll', 'siamese', 'blackcat',
  // 爬宠 5
  'turtle', 'leopardgecko', 'beardeddragon', 'chameleon', 'snake',
  // 小宠 6
  'hamster', 'rabbit', 'chinchilla', 'guineapig', 'hedgehog', 'parrot',
  // 人
  'human_m', 'human_f',
];

const ENUMS = {
  coat: ['cream_gold', 'orange', 'black', 'white', 'grey', 'brown', 'tabby',
         'tuxedo', 'calico', 'spotted', 'green', 'sand', 'mixed'],
  pose: ['sit_upright', 'lie_down', 'belly_up', 'curled', 'stand', 'walk',
         'stretch', 'half_hide', 'climb'],
  gaze: ['straight', 'side_eye', 'half_closed', 'wide', 'sleepy', 'away'],
  mouth: ['closed', 'tongue_out', 'open', 'smile', 'yawn'],
  scene: ['floor', 'sofa', 'bed', 'blanket', 'outdoor', 'window', 'box',
          'cage', 'table', 'arms', 'other'],
};

// system prompt 必须保持稳定——它走提示词缓存，命中价约为未命中的 1/50。
// 为了调一个词频繁改动这段，等于让全体用户的缓存失效一阵。
const SYSTEM = [
  '你是图像标注工具。只输出 JSON，不输出任何解释、前言或自然语言句子。',
  '任务：识别照片里动物的客观特征，每个字段只能从给定枚举中选一个值。',
  '',
  '字段与枚举：',
  'breed_key（品种，以照片里真实看到的为准，不受用户填写影响；拿不准填 unknown）：',
  '  ' + BREEDS.join('/') + '/unknown',
  'coat（主体毛色/体色）：' + ENUMS.coat.join('/'),
  'pose（姿态）：' + ENUMS.pose.join('/'),
  'gaze（眼神朝向与开合）：' + ENUMS.gaze.join('/'),
  'mouth（嘴部）：' + ENUMS.mouth.join('/'),
  'scene（所处位置）：' + ENUMS.scene.join('/'),
  '',
  '规则：',
  '1. 六个字段必须全部给出，不确定时选最接近的那个枚举值，不要留空、不要自创值。',
  '2. 只描述照片里能直接看见的东西，不推测性格、不推测年龄、不编造场景。',
  '3. 输出格式固定为：',
  '{"breed_key":"","coat":"","pose":"","gaze":"","mouth":"","scene":""}',
].join('\n');

const USER = '标注这张照片。只返回 JSON。';

/**
 * 取标注用的 prompt。
 *
 * 不接收宠物名、年龄、问卷等任何用户文本——模型只负责看图，
 * 那些信息全部留在客户端参与文案组装。少传一个字段就少一份成本和风险。
 *
 * @returns {{system: string, user: string}}
 */
function buildLabelPrompt() {
  return { system: SYSTEM, user: USER };
}

// 枚举白名单兜底值。模型偶尔会吐出不在枚举里的值（拼写变体、英文同义词），
// 落不到语料上页面就会退化成兜底文案，所以在服务端先归一化。
//
// 放在 prompts.js 而不是 index.js，是因为这里就是枚举的定义处——两边分开
// 迟早会不同步；而且本文件不依赖 wx-server-sdk，可以直接 node 起来测。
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

module.exports = { buildLabelPrompt, normalizeLabels, BREEDS, ENUMS };
