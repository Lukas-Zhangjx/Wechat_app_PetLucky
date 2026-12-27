// 解读文案本地组装入口。
//
// 为什么不让 AI 写文案：
// 《互联网信息服务深度合成管理规定》把「篇章生成」列为深度合成技术，该类目
// 不向个人主体开放（2026-12-27 版本审核即因此被驳回）。而**图像分类不属于
// 深度合成**——模型只输出枚举标签，不产生任何自然语言。所以分工是：
//   AI  → 只看图打标签（breed_key / coat / pose / gaze / mouth / scene）
//   本地 → 全部文案按标签从语料池组装，一个字都不是现场生成的
//
// 这样既保住「照片里这身毛色、这个姿势」的具体感，又不触发资质要求。
//
// 将来主体资质下来想换回 AI 生成，改的是 utils/reading/compose.js 这一层
// （它是唯一决定文案从哪来的地方），本文件和语料池可以原样留着当兜底。

const { classifyAnswers } = require('./archetype');
const { buildLook } = require('./look');
const { PUNCH, BOND } = require('./voice');
const { STRENGTHS, OBSTACLES } = require('./traits');
const { TYPE_SUFFIX, SIGN_NOTE, POP_REF } = require('./labels');
const { STAGE_TEXT, STAGE_TEXT_CAGE, STAGE_LABELS } = require('./stages');
const { labelOf } = require('./persona-label');

// breed_key → 所属物种。用来判断用户选的类型和照片里的动物是不是同一类，
// 只在**物种**这一层比对：给金毛起名叫阿柴是主人的自由，不该被点破。
const BREED_SPECIES = {
  corgi: 'dog', shiba: 'dog', golden: 'dog', labrador: 'dog', poodle: 'dog',
  pomeranian: 'dog', husky: 'dog', bordercollie: 'dog', frenchie: 'dog',
  samoyed: 'dog', bichon: 'dog', villagedog: 'dog',
  orangetabby: 'cat', dragonli: 'cat', tuxedo: 'cat', calico: 'cat',
  britishshorthair: 'cat', ragdoll: 'cat', siamese: 'cat', blackcat: 'cat',
  turtle: 'reptile', leopardgecko: 'reptile', beardeddragon: 'reptile',
  chameleon: 'reptile', snake: 'reptile',
  hamster: 'small', rabbit: 'small', chinchilla: 'small', guineapig: 'small',
  hedgehog: 'small', parrot: 'small',
  human_m: 'human', human_f: 'human',
};

const SPECIES_CN = { dog: '狗', cat: '猫', reptile: '爬宠', small: '小宠' };

/**
 * 简易可重现随机数。
 * 同一次解读刷新页面、从历史记录再打开，结果必须一致，否则用户会以为是乱写的。
 * @param {string|number} seed 种子，通常用记录 id
 * @returns {function():number} [0,1) 随机源
 */
function makeRandom(seed) {
  const str = String(seed == null ? Math.random() : seed);
  let s = 2166136261;
  for (let i = 0; i < str.length; i++) s = (s * 31 + str.charCodeAt(i)) >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 从数组按随机源取一个 */
function pick(arr, rnd) {
  if (!arr || !arr.length) return '';
  return arr[Math.floor(rnd() * arr.length)];
}

// 笼养动物过不了的生活场景。
// 语料按猫狗的日常写，仓鼠不会跟你上厕所、守宫不去宠物医院。这里不逐条
// 维护「哪条适用哪个物种」——那种表迟早会和语料脱节——而是按场景词过滤，
// 以后往池子里加句子不用再想这件事。
const CAGE_UNFIT = /出门|散步|遛|厕所|沙发|家具|邻居|门铃|医院|上床|枕头|拖鞋|网购/;

/**
 * 笼养物种的语料过滤。
 * 全被滤掉时退回原池——宁可偶尔出现一句不太贴切的，也不能让这一栏空着。
 * @param {Array<string>} list 原始语料
 * @param {boolean} caged 是否笼养物种
 * @returns {Array<string>}
 */
function fitCage(list, caged) {
  if (!caged || !list) return list || [];
  const kept = list.filter(function (s) { return !CAGE_UNFIT.test(s); });
  return kept.length ? kept : list;
}

/** 从数组按随机源取 n 个不重复项，不足则有几个取几个 */
function pickMany(arr, n, rnd) {
  const pool = (arr || []).slice();
  const out = [];
  while (pool.length && out.length < n) {
    out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  return out;
}

/**
 * 抽稀有度。原先由模型返回，但模型给的分布不受控（实测 SSR 偏多），
 * 改成本地加权随机，概率才真的是 15/40/45。
 * @param {function} rnd 随机源
 * @returns {'SSR'|'SR'|'R'}
 */
function rollRarity(rnd) {
  const r = rnd();
  if (r < 0.15) return 'SSR';
  if (r < 0.55) return 'SR';
  return 'R';
}

/**
 * 物种乌龙提示。
 * 只有照片里的动物不属于用户所选的那一类时才出文案，品种/年龄/名字对不上一律不算。
 * @param {string} petType 用户选的类型 dog/cat/reptile/small
 * @param {string} breedKey AI 返回的品种枚举
 * @param {function} rnd 随机源
 * @returns {string} 不需要提示时返回空字符串
 */
function buildSpeciesNote(petType, breedKey, rnd) {
  const actual = BREED_SPECIES[breedKey];
  if (!actual || actual === 'human') return '';
  if (!SPECIES_CN[petType] || actual === petType) return '';

  const chose = SPECIES_CN[petType];
  const real = SPECIES_CN[actual];
  return pick([
    `你选的是${chose}，可这张照片里分明是只${real}。不改了，就按${real}算。`,
    `照片一打开是只${real}，你却按${chose}填的表。这次按照片来。`,
    `${chose}那一栏你点得很坚定，照片里这位是${real}。以照片为准。`,
  ], rnd);
}

/**
 * 组装整份解读。
 *
 * @param {object} input
 * @param {object} input.tags        AI 返回的枚举标签 {breed_key, coat, pose, gaze, mouth, scene}
 * @param {Array}  input.quizAnswers 问卷答案 [{q, answer, trait}]
 * @param {string} input.petType     用户所选类型 dog/cat/reptile/small
 * @param {string} input.personaFile 本次抽中的立绘文件名（不含扩展名）
 * @param {string} input.rarity      稀有度，由 rollRarity 先抽好再传进来
 * @param {string|number} input.seed 随机种子，同一条记录必须传同一个值
 * @returns {object} 与原 AI 返回结构一致的结果对象，结果页无需改动
 */
function buildReading(input) {
  const { tags = {}, quizAnswers = [], petType = 'dog', personaFile = '', rarity = 'R' } = input || {};
  const rnd = makeRandom(input && input.seed);

  const { primary, secondary } = classifyAnswers(quizAnswers);
  const persona = labelOf(personaFile);

  // 爬宠和小宠要先走笼养覆盖池，通用池里的拆鞋、散步、门铃对它们是常识错误
  const isCaged = petType === 'reptile' || petType === 'small';

  // 性格速写：前半句来自照片（事实），后半句来自问卷（翻转）。
  // 两头都是真材料，中间不编——这是整段文案可信感的来源。
  const look = buildLook(tags, rnd);
  const characterReading = (look ? look + '。' : '')
    + pick(fitCage(PUNCH[primary], isCaged), rnd) + '。';

  const stagePool = function (key, i) {
    if (isCaged && STAGE_TEXT_CAGE[key]) return STAGE_TEXT_CAGE[key][i];
    return STAGE_TEXT[key] && STAGE_TEXT[key][i];
  };

  // 四段人生里，青年期换用副原型的语料，避免四段一个味道
  const labels = STAGE_LABELS[petType] || STAGE_LABELS.dog;
  const lifeStages = labels.map(function (label, i) {
    const key = i === 1 ? secondary : primary;
    const item = pick(stagePool(key, i), rnd) || pick(stagePool(primary, i), rnd);
    return { stage: label, title: item.t, reading: item.r };
  });

  return {
    breed_key: tags.breed_key || 'unknown',
    species_note: buildSpeciesNote(petType, tags.breed_key, rnd),
    rarity: rarity,
    fortune_type: persona + '命格·' + pick(TYPE_SUFFIX[primary], rnd) + '型',
    character_reading: characterReading,
    life_stages: lifeStages,
    pop_culture_ref: '相当于' + pick(POP_REF[primary], rnd),
    obstacles: pickMany(fitCage(OBSTACLES[primary], isCaged), 3, rnd),
    strengths: pickMany(fitCage(STRENGTHS[primary], isCaged), 3, rnd),
    bond_with_owner: pick(fitCage(BOND[primary], isCaged), rnd),
    fortune_sign: persona + '命格，' + pick(SIGN_NOTE[primary], rnd),
  };
}

module.exports = { buildReading, rollRarity, makeRandom, BREED_SPECIES };
