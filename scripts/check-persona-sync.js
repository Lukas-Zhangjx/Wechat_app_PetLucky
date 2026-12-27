// 校验：品种枚举三方同步。
//
// 改成「AI 只打标签、文案本地拼」之后，提示词里不再有人设目录（模型压根
// 不知道人设的存在），但品种枚举仍然横跨三处，任一处漏改都会悄悄降级：
//
//   cloudfunctions/aiProxy/prompts.js  BREEDS        ← 模型能返回的品种
//   miniprogram/utils/persona.js       PERSONA_MAP   ← 有立绘的品种
//   miniprogram/utils/reading/index.js BREED_SPECIES ← 品种属于哪个物种
//
// 漏在 prompts 里 → 模型永远不会返回这个品种，立绘白做；
// 漏在 PERSONA_MAP 里 → 识别出来了却只能显示神秘图；
// 漏在 BREED_SPECIES 里 → 物种乌龙提示判不出来，选猫传狗也不会被点破。
//
// 用法：node scripts/check-persona-sync.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { BREEDS } = require(path.join(ROOT, 'cloudfunctions/aiProxy/prompts.js'));
const { BREED_SPECIES } = require(path.join(ROOT, 'miniprogram/utils/reading/index.js'));

// PERSONA_MAP 没有导出，直接从源码取键，免得为了测试去改生产代码的导出面
const personaSrc = fs.readFileSync(path.join(ROOT, 'miniprogram/utils/persona.js'), 'utf8');
const mapBlock = personaSrc.match(/const PERSONA_MAP = \{([\s\S]*?)\n\};/);
if (!mapBlock) {
  console.error('✗ persona.js 里找不到 PERSONA_MAP');
  process.exit(1);
}
// 只取顶层键（行首两个空格 + 键名 + 冒号）
const mapBreeds = [...mapBlock[1].matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]);

const promptSet = new Set(BREEDS);
const mapSet = new Set(mapBreeds);
const speciesSet = new Set(Object.keys(BREED_SPECIES));

let bad = 0;
const diff = (label, a, b) => {
  const missing = [...a].filter((x) => !b.has(x));
  if (missing.length) { console.log(`  ✗ ${label}: ${missing.join('、')}`); bad++; }
};

console.log('品种枚举三方比对：');
diff('提示词有、立绘无（识别出来只能显示神秘图）', promptSet, mapSet);
diff('立绘有、提示词无（模型永远不会返回它，立绘白做）', mapSet, promptSet);
diff('提示词有、物种表无（物种乌龙判不出来）', promptSet, speciesSet);
diff('物种表有、提示词无', speciesSet, promptSet);

if (bad) {
  console.log('\n品种枚举未同步，修完再发。');
  process.exit(1);
}
console.log(`  ✓ ${BREEDS.length} 个品种三方一致`);
