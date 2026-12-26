// 上传前冒烟测试骨架。
//
// 为什么需要它：改动一多就容易只验数据层和页面渲染，忘了跑一次真实业务流程。
// 本项目吃过亏——十几轮改动后上传，用户真机一试即报错，而最后一次真实调用
// 其实停在几小时前。
//
// 前置：
//   /Applications/wechatwebdevtools.app/Contents/MacOS/cli auto \
//     --project {{PROJECT_PATH}} --auto-port 9420
// 用法：
//   node scripts/smoke-test.js
//
// 注意：
// - 消耗额度的用例在额度不足时应判 SKIP 而不是 FAIL
// - 这是模拟器环境，测不出 setData 上限、真实照片体积、权限弹窗等真机问题，
//   它不能替代真机验证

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

  // 统一的云函数调用封装
  const call = (data) => mp.evaluate(function (d) {
    return new Promise((res) => {
      wx.cloud.callFunction({ name: '{{MAIN_FUNC}}', data: d })
        .then((x) => res({ ok: true, result: x.result }))
        .catch((e) => res({ ok: false, err: e.errMsg || String(e) }));
    });
  }, data);

  // ── 1. 静态数据自检 ────────────────────────────────
  // 把「数据完整性」固化下来，例如资源表项数、映射有无缺口
  console.log('\n[1/4] 数据与资源');
  // 示例：
  // const data = require(path.join(ROOT, 'miniprogram/utils/xxx.js'));
  // record('XX 数据表', data.LIST.length >= 100 ? 'PASS' : 'FAIL', `${data.LIST.length} 条`);
  record('（按项目补充）', 'SKIP', '替换为本项目的数据完整性检查');

  // ── 2. 云函数各 action ─────────────────────────────
  console.log('\n[2/4] 云函数');

  // 未知 action 必须有兜底，不能 500
  const unknown = await call({ action: '__not_a_real_action__' });
  record('未知 action 兜底',
    unknown.ok && unknown.result && unknown.result.code === 'UNKNOWN_ACTION' ? 'PASS' : 'FAIL');

  // 示例：查询类接口
  // const usage = await call({ action: 'checkUsage' });
  // record('checkUsage', usage.ok ? 'PASS' : 'FAIL', JSON.stringify(usage.result));

  // ── 3. 真实端到端业务流程（最重要，也最容易漏测）───
  console.log('\n[3/4] 端到端');
  // 必须真的跑一次完整业务调用，而不是只检查接口可达。
  // 若该流程消耗额度，额度不足时判 SKIP：
  //
  // if (remaining <= 0) {
  //   record('核心流程', 'SKIP', '额度已用尽，无法验证');
  // } else {
  //   const t0 = Date.now();
  //   const r = await call({ action: 'xxx', ...realPayload });
  //   if (!r.ok)            record('核心流程', 'FAIL', `调用层：${r.err}`);
  //   else if (!r.result.ok) record('核心流程', 'FAIL', `${r.result.code}：${r.result.message}`);
  //   else record('核心流程', 'PASS', `${((Date.now()-t0)/1000).toFixed(1)}s`);
  // }
  record('（按项目补充）', 'SKIP', '替换为本项目的核心业务流程');

  // ── 4. 关键页面能否打开 ────────────────────────────
  console.log('\n[4/4] 页面');
  const PAGES = [
    ['首页', '/pages/index/index'],
    // ['xxx', '/pages/xxx/index'],
  ];
  for (const [label, route] of PAGES) {
    try {
      // 用 reLaunch 而不是 navigateTo——后者在自动化里频繁超时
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
