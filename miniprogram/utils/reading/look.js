// 照片标签 → 外观铺垫句。
//
// 这是整段文案里唯一「真的看了这张照片」的部分，也是本地组装方案能成立的前提：
// AI 只返回枚举标签（coat/pose/gaze/mouth/scene），一个自然语言的字都不生成，
// 所以不触发《互联网信息服务深度合成管理规定》的篇章生成条款。
//
// 铺垫句只负责交代事实，不负责好笑——笑点全在后半句的翻转（见 voice.js）。
// 这里写得越平实，后面的翻转越响。

const COAT = {
  cream_gold: ['一身奶金色的毛', '毛是奶乎乎的金色', '奶金色的毛，看着就软'],
  orange:     ['一身橘', '橘得很彻底', '标准橘色选手'],
  black:      ['浑身黑得发亮', '一身黑，灯下才看清五官', '黑得只剩两只眼睛'],
  white:      ['白得晃眼', '一身白毛', '白得跟刚洗过似的'],
  grey:       ['灰扑扑一团', '一身灰', '一身高级灰'],
  brown:      ['一身棕毛', '巧克力色的毛'],
  tabby:      ['身上那几道虎斑', '虎斑纹路清清楚楚', '一身小老虎似的斑纹'],
  tuxedo:     ['黑白配的毛色', '穿了身天生的小西装'],
  calico:     ['三花配色', '橘白黑凑了个齐'],
  spotted:    ['一身小斑点', '斑点撒得挺匀'],
  green:      ['一身青绿', '绿得很精神'],
  sand:       ['沙土色的皮', '一身沙色'],
  mixed:      ['毛色挺杂', '什么颜色都掺了点'],
};

// 场所只存地点词，动作由 POSE 的模板拼进去，避免「窝在毯子上，趴着」这种重复
const PLACE = {
  floor:   ['地板上', '地上'],
  sofa:    ['沙发上', '沙发正中间'],
  bed:     ['床上', '你的枕头上'],
  blanket: ['毯子上', '毯子正中间'],
  outdoor: ['外头', '草地上'],
  window:  ['窗台上', '窗边'],
  box:     ['纸箱里', '箱子里'],
  cage:    ['窝里', '笼子里'],
  table:   ['桌上', '桌子正中间'],
  arms:    ['人怀里', '你怀里'],
  other:   ['那儿', '原地'],
};

// {p} 会被 PLACE 替换。两条候选写成不同句长，拼出来的句子节奏才不单调
const POSE = {
  // 模板内不许出现逗号：铺垫句靠逗号分句，模板自带逗号会让整句变成流水账
  sit_upright: ['端端正正坐在{p}', '在{p}坐得笔直'],
  lie_down:    ['整个趴在{p}', '摊在{p}一动不动'],
  belly_up:    ['四脚朝天躺在{p}', '在{p}摊成一张饼'],
  curled:      ['蜷成一团窝在{p}', '在{p}团成一个球'],
  stand:       ['站在{p}', '在{p}站得笔直'],
  walk:        ['在{p}走来走去', '正从{p}挪过去'],
  stretch:     ['在{p}伸懒腰', '在{p}拉伸到一半'],
  half_hide:   ['半个身子藏在{p}', '只在{p}露了一半'],
  climb:       ['扒在{p}不撒手', '攀在{p}'],
};

const GAZE = {
  straight:    ['眼睛直勾勾看着你', '一直盯着镜头', '眼神直直的'],
  side_eye:    ['眼神往旁边瞟', '斜着眼看人', '用眼角余光扫你'],
  half_closed: ['眼睛眯成一条缝', '半眯着眼'],
  wide:        ['眼睛瞪得溜圆', '眼珠子睁得老大'],
  sleepy:      ['一脸没睡醒', '眼皮快撑不住了'],
  away:        ['压根没看镜头', '眼神飘到别处去了'],
};

// 嘴部只在铺垫太短时才补，所以留空选项——没特征就不硬写
const MOUTH = {
  closed:     ['', '嘴闭得紧紧的'],
  tongue_out: ['舌头还挂在外面', '舌头忘了收'],
  open:       ['嘴张着', '像正要说点什么'],
  smile:      ['嘴角咧着', '笑得见牙'],
  yawn:       ['哈欠打到一半', '正打着哈欠'],
};

/** 按随机源从数组取一个，数组为空返回空串 */
function pick(arr, rnd) {
  if (!arr || !arr.length) return '';
  return arr[Math.floor(rnd() * arr.length)];
}

/**
 * 拼外观铺垫句。
 *
 * 目标长度 18~26 字：短了撑不起后面的翻转，长了会把整段挤过 60 字。
 * 所以先拼「毛色 + 姿势@场所」，还有余量才补眼神，仍有余量才补嘴。
 *
 * @param {object} tags AI 返回的枚举标签
 * @param {function} rnd 随机源
 * @returns {string} 不带句号的铺垫句
 */
function buildLook(tags, rnd) {
  const t = tags || {};
  const clauses = [];

  const coat = pick(COAT[t.coat], rnd);
  if (coat) clauses.push(coat);

  const poseTpl = pick(POSE[t.pose], rnd);
  if (poseTpl) {
    const place = pick(PLACE[t.scene], rnd) || '那儿';
    clauses.push(poseTpl.replace('{p}', place));
  } else {
    const place = pick(PLACE[t.scene], rnd);
    if (place) clauses.push('在' + place);
  }

  const len = () => clauses.join('，').length;

  // 阈值卡得比目标长度低，是因为补上去的那句本身还有 4~8 字
  if (len() <= 18) {
    const gaze = pick(GAZE[t.gaze], rnd);
    if (gaze) clauses.push(gaze);
  }
  if (len() <= 14) {
    const mouth = pick(MOUTH[t.mouth], rnd);
    if (mouth) clauses.push(mouth);
  }

  // 一条标签都没命中时返回空串，由调用方只保留后半句。
  // 别在这儿编一句「照片里这个姿势」——照片没看清就不要假装看清了。
  if (!clauses.length) return '';
  return clauses.join('，');
}

module.exports = { buildLook, COAT, PLACE, POSE, GAZE, MOUTH };
