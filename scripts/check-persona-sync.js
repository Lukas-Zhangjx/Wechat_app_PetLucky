// 校验：云函数提示词里的人设目录(PERSONA_CATALOG) 必须与客户端 PERSONA_MAP 一致。
//
// 两边一旦不同步，AI 会照着目录里的人设写文案，页面却按 PERSONA_MAP 取图，
// 结果就是文案讲护士、图上是国王。改动任一侧后跑一次：
//   node scripts/check-persona-sync.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { pickPersona } = require(path.join(ROOT, 'miniprogram/utils/persona.js'));

const promptsSrc = fs.readFileSync(path.join(ROOT, 'cloudfunctions/aiProxy/prompts.js'), 'utf8');
const block = promptsSrc.match(/const PERSONA_CATALOG = `([\s\S]*?)`;/);
if (!block) {
  console.error('✗ prompts.js 里找不到 PERSONA_CATALOG');
  process.exit(1);
}

// 目录格式：`狗 corgi柯基:R流浪/SR上班族/SSR暴发户；shiba柴犬:...`
const catalog = {};
block[1].split('\n').forEach((line) => {
  line.replace(/^[^ ]+ /, '').split('；').forEach((entry) => {
    const m = entry.match(/^([a-z_]+)[^:]*:(.+)$/);
    if (!m) return;
    catalog[m[1]] = m[2].split('/').map((x) => x.match(/^(SSR|SR|R)/)[1].toLowerCase());
  });
});

let bad = 0;

// 目录列了，但客户端没有对应立绘 → AI 会写一个根本展示不出来的人设
Object.entries(catalog).forEach(([breed, tiers]) => {
  tiers.forEach((tier) => {
    if (pickPersona(breed, tier).mystery) {
      console.log(`  目录有、立绘无: ${breed} ${tier.toUpperCase()}`);
      bad++;
    }
  });
});

// 客户端有立绘，但目录没列 → AI 永远不会写到这个人设，图白做了
const personaSrc = fs.readFileSync(path.join(ROOT, 'miniprogram/utils/persona.js'), 'utf8');
[...personaSrc.matchAll(/^ {2}([a-z_0-9]+):\s*\{/gm)].map((m) => m[1]).forEach((breed) => {
  if (!catalog[breed]) {
    console.log(`  立绘有、目录漏: ${breed}`);
    bad++;
  }
});

if (bad) {
  console.log(`✗ ${bad} 处不一致`);
  process.exit(1);
}
console.log(`✓ 目录 ${Object.keys(catalog).length} 个品种与 PERSONA_MAP 完全一致`);
