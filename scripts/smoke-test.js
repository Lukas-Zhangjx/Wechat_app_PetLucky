// 上传前必跑的冒烟测试。
//
// 起因：v2.2.3 上传后用户真机一试就报「喵仙道人打盹了」。我在那之前只验了
// 数据层和页面渲染，没有再跑过一次真实的端到端解读——改动一多就漏了。
// 这个脚本把「真的能跑通吗」这件事固定下来，上传前跑一遍。
//
// 前置：开发者工具开着本项目，且自动化端口已开
//   /Applications/wechatwebdevtools.app/Contents/MacOS/cli auto \
//     --project /Users/pc/workspace/PetLucky --auto-port 9420
//
// 用法：node scripts/smoke-test.js
// 注意：解读用例会消耗每日额度。额度不足时该用例判为 SKIP 而不是 FAIL。

const fs = require('fs');
const path = require('path');
const automator = require('/tmp/node_modules/miniprogram-automator');

const ROOT = path.join(__dirname, '..');
const WS = 'ws://localhost:9420';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
function record(name, status, detail) {
  results.push({ name, status, detail });
  const icon = status === 'PASS' ? '✓' : status === 'SKIP' ? '–' : '✗';
  console.log(`  ${icon} ${name}${detail ? '：' + detail : ''}`);
}

async function run() {
  const mp = await automator.connect({ wsEndpoint: WS });

  // ── 1. 静态自检：数据与资源 ─────────────────────────
  console.log('\n[1/4] 数据与资源');
  const fortune = require(path.join(ROOT, 'miniprogram/utils/fortune.js'));
  const signCount = Object.values(fortune.SIGNS_COMMON).flat().length
    + Object.values(fortune.SPECIES_SIGNS).flatMap((v) => Object.values(v).flat()).length;
  record('灵签库', signCount >= 300 ? 'PASS' : 'FAIL', `${signCount} 条`);

  const { pickPersona } = require(path.join(ROOT, 'miniprogram/utils/persona.js'));
  const holes = [];
  ['corgi', 'golden', 'orangetabby', 'beardeddragon', 'hamster'].forEach((b) => {
    ['R', 'SR', 'SSR'].forEach((t) => { if (pickPersona(b, t).mystery) holes.push(`${b} ${t}`); });
  });
  record('立绘映射抽样', holes.length === 0 ? 'PASS' : 'FAIL', holes.join(',') || '无缺口');

  // 文案改为本地组装后，语料就是产品本身，这里只做存在性确认，
  // 完整校验在 scripts/check-reading-corpus.js
  const { ARCHETYPE_NAMES } = require(path.join(ROOT, 'miniprogram/utils/reading/archetype.js'));
  const { PUNCH } = require(path.join(ROOT, 'miniprogram/utils/reading/voice.js'));
  const archetypes = Object.keys(ARCHETYPE_NAMES);
  const punchCount = archetypes.reduce((n, a) => n + (PUNCH[a] || []).length, 0);
  record('文案语料', punchCount >= archetypes.length * 4 ? 'PASS' : 'FAIL',
    `${archetypes.length} 原型 / ${punchCount} 条速写句`);

  // ── 2. 云函数各 action ──────────────────────────────
  console.log('\n[2/4] 云函数');
  const call = (data) => mp.evaluate(function (d) {
    return new Promise((res) => {
      wx.cloud.callFunction({ name: 'aiProxy', data: d })
        .then((x) => res({ ok: true, result: x.result }))
        .catch((e) => res({ ok: false, err: e.errMsg || String(e) }));
    });
  }, data);

  const usage = await call({ action: 'checkUsage' });
  const remaining = usage.ok && usage.result ? usage.result.remaining : -1;
  record('checkUsage', usage.ok && typeof remaining === 'number' ? 'PASS' : 'FAIL', `剩余 ${remaining} 次`);

  const unknown = await call({ action: '__not_a_real_action__' });
  record('未知 action 兜底',
    unknown.ok && unknown.result && unknown.result.code === 'UNKNOWN_ACTION' ? 'PASS' : 'FAIL');

  // ── 3. 端到端解读（最重要，也最容易漏测）────────────
  console.log('\n[3/4] 端到端解读');
  if (remaining <= 0) {
    record('四物种解读', 'SKIP', '今日额度已用尽，无法验证');
  } else {
    const cases = [
      ['狗', 'dog', 'example_dog.jpg'],
      ['猫', 'cat', 'example_cat.jpg'],
    ].slice(0, remaining);
    for (const [label, type, img] of cases) {
      const b64 = fs.readFileSync(path.join(ROOT, 'miniprogram/images', img)).toString('base64');
      const t0 = Date.now();
      // 云函数现在只收照片：名字、问卷等一律不上送（见 cloudfunctions/aiProxy/prompts.js）
      const r = await call({ action: 'fortune', client: 3, imageBase64: b64 });
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      if (!r.ok) { record(`${label} 解读`, 'FAIL', `调用层：${r.err}`); continue; }
      if (!r.result || !r.result.ok) {
        record(`${label} 解读`, 'FAIL', `${r.result && r.result.code}：${r.result && r.result.message}`);
        continue;
      }
      // 真实端到端必须走到「用户看见的那段文字」为止，只验标签等于没验
      const { composeReading } = require(path.join(ROOT, 'miniprogram/utils/reading/compose.js'));
      const out = composeReading({
        tags: r.result.tags,
        quizAnswers: [{ q: '叫TA时', answer: '抬头看一眼', trait: '独立自主，冷静克制' }],
        petType: type,
        seed: 'smoke-' + type,
      });
      const broken = !out.character_reading || out.life_stages.length !== 4
        || out.strengths.length !== 3 || out.obstacles.length !== 3;
      record(`${label} 解读`, broken ? 'FAIL' : 'PASS',
        `${secs}s ${r.result.tags.breed_key}/${out.rarity} → ${out.fortune_type}｜${out.character_reading.slice(0, 24)}…`);
    }
  }

  // ── 4. 关键页面能否打开 ─────────────────────────────
  console.log('\n[4/4] 页面');
  for (const [label, route] of [
    ['首页', '/pages/index/index'],
    ['灵签', '/pages/fortune-sign/index'],
    ['我的', '/pages/my/index'],
    ['选择宠物', '/pages/select-pet/index'],
    ['上传照片', '/pages/upload-photo/index?type=dog'],
  ]) {
    try {
      const p = await mp.reLaunch(route);
      await sleep(1200);
      record(label, p.path === route.split('?')[0].slice(1) ? 'PASS' : 'FAIL', p.path);
    } catch (e) {
      record(label, 'FAIL', e.message);
    }
  }

  await mp.disconnect();

  const fail = results.filter((r) => r.status === 'FAIL');
  const skip = results.filter((r) => r.status === 'SKIP');
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`通过 ${results.length - fail.length - skip.length} | 跳过 ${skip.length} | 失败 ${fail.length}`);
  if (fail.length) {
    console.log('\n失败项：');
    fail.forEach((f) => console.log(`  ✗ ${f.name} ${f.detail || ''}`));
    process.exit(1);
  }
  if (skip.length) console.log('\n注意：有跳过项，未完全验证');
}

run().catch((e) => { console.error('冒烟测试异常：', e.message); process.exit(1); });
