// 文案语料自检。
//
// 本地组装取代 AI 生成之后，文案质量不再靠模型兜底，只能靠语料本身。
// 这个脚本把「上线前必须成立」的几件事固化下来：
//   1. 每个原型在每个语料池里都有条目——漏一个就会出现空白栏
//   2. 字数不超限——结果页的短句栏超了就折行，列表立刻变丑
//   3. 不含半角引号——WXML 里会把排版搞乱
//   4. 随机组合一万次不产生超长或残缺的结果
//
// 用法：node scripts/check-reading-corpus.js

const path = require('path');
const R = path.join(__dirname, '..', 'miniprogram', 'utils');

const { PUNCH, BOND } = require(path.join(R, 'reading/voice.js'));
const { STRENGTHS, OBSTACLES } = require(path.join(R, 'reading/traits.js'));
const { TYPE_SUFFIX, SIGN_NOTE, POP_REF } = require(path.join(R, 'reading/labels.js'));
const { STAGE_TEXT, STAGE_TEXT_CAGE } = require(path.join(R, 'reading/stages.js'));
const { PERSONA_LABEL } = require(path.join(R, 'reading/persona-label.js'));
const { ARCHETYPE_NAMES, classifyTraitDetailed } = require(path.join(R, 'reading/archetype.js'));
const { buildReading, rollRarity, makeRandom } = require(path.join(R, 'reading/index.js'));
const { pickPersona } = require(path.join(R, 'persona.js'));

const ARCHETYPES = Object.keys(ARCHETYPE_NAMES);
let fail = 0;
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { console.log('  ✗ ' + m); fail = 1; };
const say = (m) => console.log('\n\x1b[1m' + m + '\x1b[0m');

// ── 1. 覆盖完整性 ──────────────────────────────────
say('1. 每个原型的语料是否齐全');
const POOLS = { PUNCH, BOND, STRENGTHS, OBSTACLES, TYPE_SUFFIX, SIGN_NOTE, POP_REF, STAGE_TEXT };
Object.keys(POOLS).forEach((name) => {
  const missing = ARCHETYPES.filter((a) => !POOLS[name][a] || !POOLS[name][a].length);
  if (missing.length) bad(name + ' 缺原型: ' + missing.join('、'));
});
const badStage = ARCHETYPES.filter((a) => (STAGE_TEXT[a] || []).length !== 4);
if (badStage.length) bad('STAGE_TEXT 段数不是 4: ' + badStage.join('、'));
const badCage = Object.keys(STAGE_TEXT_CAGE).filter((a) => STAGE_TEXT_CAGE[a].length !== 4);
if (badCage.length) bad('STAGE_TEXT_CAGE 段数不是 4: ' + badCage.join('、'));
if (!fail) ok(ARCHETYPES.length + ' 个原型 × ' + Object.keys(POOLS).length + ' 个语料池，无缺口');

// ── 2. 字数与字符 ──────────────────────────────────
say('2. 字数上限与非法字符');
const LIMITS = [
  ['STRENGTHS', STRENGTHS, 10], ['OBSTACLES', OBSTACLES, 15],
  ['PUNCH', PUNCH, 32], ['BOND', BOND, 36],
  ['SIGN_NOTE', SIGN_NOTE, 16], ['TYPE_SUFFIX', TYPE_SUFFIX, 6], ['POP_REF', POP_REF, 18],
];
let over = 0;
LIMITS.forEach(([name, pool, max]) => {
  ARCHETYPES.forEach((a) => (pool[a] || []).forEach((s) => {
    if (s.length > max) { bad(`${name}.${a} 超 ${max} 字(${s.length}): ${s}`); over = 1; }
  }));
});
ARCHETYPES.forEach((a) => (STAGE_TEXT[a] || []).forEach((stage, i) => stage.forEach((it) => {
  if (it.r.length > 35) { bad(`STAGE_TEXT.${a}[${i}] 超 35 字(${it.r.length}): ${it.r}`); over = 1; }
  if (it.t.length > 8) { bad(`STAGE_TEXT.${a}[${i}] 阶段名超 8 字: ${it.t}`); over = 1; }
})));
Object.keys(STAGE_TEXT_CAGE).forEach((a) => STAGE_TEXT_CAGE[a].forEach((stage, i) => stage.forEach((it) => {
  if (it.r.length > 35) { bad(`STAGE_TEXT_CAGE.${a}[${i}] 超 35 字(${it.r.length}): ${it.r}`); over = 1; }
})));
if (!over) ok('全部在限内');

// 半角引号在 WXML 里会和属性引号打架，统一用直角引号或不用
let quoted = 0;
[PUNCH, BOND, STRENGTHS, OBSTACLES, SIGN_NOTE, POP_REF].forEach((pool) => {
  ARCHETYPES.forEach((a) => (pool[a] || []).forEach((s) => {
    if (/["']/.test(s)) { bad('含半角引号: ' + s); quoted = 1; }
  }));
});
if (!quoted) ok('无半角引号');

// ── 3. 立绘人设名同步 ──────────────────────────────
say('3. 人设名与立绘表同步');
const personaFile = path.join(R, 'persona.js');
const src = require('fs').readFileSync(personaFile, 'utf8');
const files = [...new Set([...src.matchAll(/'([a-z_]+_(?:r|sr|ssr)_[a-z_]+)'/g)].map((m) => m[1]))];
const unlabeled = files.filter((f) => !PERSONA_LABEL[f]);
const orphan = Object.keys(PERSONA_LABEL).filter((k) => files.indexOf(k) < 0);
if (unlabeled.length) bad('立绘没有中文人设名: ' + unlabeled.join('、'));
if (orphan.length) bad('人设名对应的立绘已不存在: ' + orphan.join('、'));
if (!unlabeled.length && !orphan.length) ok(files.length + ' 张立绘全部有人设名');

// ── 4. 题库 trait 的分类覆盖率 ─────────────────────
say('4. 题库 trait 能否落到具体原型');
const { getRandomQuestions } = require(path.join(__dirname, '..', 'miniprogram/pages/pet-quiz/questions.js'));
let total = 0; let fellThrough = 0; const samples = [];
['dog', 'cat', 'reptile', 'small'].forEach((t) => {
  // 取满库：getRandomQuestions 会截断，这里要够大的 n 才能覆盖全部题目
  getRandomQuestions(t, 999).forEach((q) => q.opts.forEach((o) => {
    total++;
    if (!classifyTraitDetailed(o.trait).matched) { fellThrough++; if (samples.length < 8) samples.push(o.trait); }
  }));
});
const rate = total ? ((total - fellThrough) / total * 100).toFixed(1) : 0;
if (fellThrough / total > 0.08) {
  bad(`落到兜底原型的比例 ${(100 - rate).toFixed(1)}% 偏高，示例：${samples.join(' | ')}`);
} else {
  ok(`${total} 条 trait，命中具体原型 ${rate}%（兜底 ${fellThrough} 条）`);
}

// ── 5. 随机组合压测 ────────────────────────────────
say('5. 一万次随机组合');
const TAGS = {
  coat: Object.keys(require(path.join(R, 'reading/look.js')).COAT),
  pose: Object.keys(require(path.join(R, 'reading/look.js')).POSE),
  gaze: Object.keys(require(path.join(R, 'reading/look.js')).GAZE),
  mouth: Object.keys(require(path.join(R, 'reading/look.js')).MOUTH),
  scene: Object.keys(require(path.join(R, 'reading/look.js')).PLACE),
};
const BREEDS = Object.keys(require(path.join(R, 'reading/index.js')).BREED_SPECIES);
const ALL_TRAITS = [];
['dog', 'cat', 'reptile', 'small'].forEach((t) =>
  getRandomQuestions(t, 999).forEach((q) => q.opts.forEach((o) => ALL_TRAITS.push(o.trait))));

const rp = (a) => a[Math.floor(Math.random() * a.length)];
let worstChar = 0; let empty = 0; let longStage = 0;
for (let i = 0; i < 10000; i++) {
  const petType = rp(['dog', 'cat', 'reptile', 'small']);
  const breed = rp(BREEDS);
  const rarity = rollRarity(makeRandom(i));
  const p = pickPersona(breed, rarity);
  const r = buildReading({
    tags: { breed_key: breed, coat: rp(TAGS.coat), pose: rp(TAGS.pose),
            gaze: rp(TAGS.gaze), mouth: rp(TAGS.mouth), scene: rp(TAGS.scene) },
    quizAnswers: [{ trait: rp(ALL_TRAITS) }, { trait: rp(ALL_TRAITS) }, { trait: rp(ALL_TRAITS) }],
    petType, personaFile: p.name, rarity, seed: 'stress-' + i,
  });
  worstChar = Math.max(worstChar, r.character_reading.length);
  if (!r.character_reading || !r.fortune_type || !r.bond_with_owner
      || r.strengths.length !== 3 || r.obstacles.length !== 3
      || r.life_stages.length !== 4 || r.life_stages.some((s) => !s.reading)) empty++;
  if (r.life_stages.some((s) => s.reading.length > 35)) longStage++;
}
if (empty) bad(empty + ' 次出现空字段'); else ok('无空字段');
if (longStage) bad(longStage + ' 次阶段文案超 35 字'); else ok('阶段文案均在 35 字内');
if (worstChar > 60) bad('性格速写最长 ' + worstChar + ' 字，超过 60 字版式上限');
else ok('性格速写最长 ' + worstChar + ' 字');

console.log('\n' + '─'.repeat(50));
if (fail) { console.log('语料自检未通过。'); process.exit(1); }
console.log('语料自检通过。');
