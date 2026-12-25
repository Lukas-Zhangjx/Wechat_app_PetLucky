// 立绘选取：按 AI 返回的 breed_key + rarity 取对应人设图。
// 图片存于云存储不占包体，命名约定 personas/{breed}_{rarity}_{persona}.jpg
//
// 云存储 fileID 前缀，更换云环境时只需改这一行。
// 取值：tcb storage url personas/<任一文件> -e <envId>，截取主机名中间那段。
// 注意：存储权限必须是「所有用户可读」，否则其他用户读不到会全部裂图。
const BASE = 'cloud://cloud1-d1goyubq4d03c7f9e.636c-cloud1-d1goyubq4d03c7f9e-1436300514/personas/';

// breed_key → rarity → 文件名（不含扩展名）。数组表示该档有多套，随机取一张。
const PERSONA_MAP = {
  // 12 个犬种三档齐全。人设全局唯一：同一个职业不在两个犬种下复用，
  // 否则不同品种抽到同档会撞图，稀有度之外的「这是我家狗的专属形象」就没了。
  corgi: {
    // 柯基是唯一有随机池的犬种：这 5 个人设虽已分给别的犬种，但柯基版本保留，
    // 同档随机抽一张，增加复玩变化
    r:   ['corgi_r_wanderer', 'corgi_r_empty', 'corgi_r_moocher', 'corgi_r_scavenger'],
    sr:  ['corgi_sr_office', 'corgi_sr_shopkeeper', 'corgi_sr_courier'],
    ssr: ['corgi_ssr_tycoon'],
  },
  // 柴犬 R 待补：原 shiba_r_empty 存的其实是 banner 原画（柯基+猫+水晶球），已退役
  shiba:        {                                    sr: ['shiba_sr_shopkeeper', 'shiba_sr_shopkeeper_b'],
                                                                                        ssr: ['shiba_ssr_master'] },
  golden:       { r: ['golden_r_moocher'],           sr: ['golden_sr_nurse'],           ssr: ['golden_ssr_royal'] },
  labrador:     { r: ['labrador_r_scavenger'],       sr: ['labrador_sr_courier'],       ssr: ['labrador_ssr_captain'] },
  // 泰迪 SSR 待补：原 poodle_ssr_star 存的是拉布拉多外卖骑手，已改名归位
  poodle:       { r: ['poodle_r_matchgirl'],         sr: ['poodle_sr_barber'] },
  pomeranian:   { r: ['pomeranian_r_shelter'],       sr: ['pomeranian_sr_trainer'],     ssr: ['pomeranian_ssr_collector'] },
  husky:        { r: ['husky_r_laborer'],            sr: ['husky_sr_courier'],          ssr: ['husky_ssr_astronaut'] },
  // 边牧 SSR 待补：原 bordercollie_ssr_ceo 存的是哈士奇捡破烂，已退役
  bordercollie: { r: ['bordercollie_r_dishwasher'],  sr: ['bordercollie_sr_coder'] },
  frenchie:     { r: ['frenchie_r_flyer'],           sr: ['frenchie_sr_guard'],         ssr: ['frenchie_ssr_chef'] },
  // 萨摩耶 SR 待补：原 samoyed_sr_barista 存的是法斗办公，已退役
  samoyed:      { r: ['samoyed_r_netcafe'],                                             ssr: ['samoyed_ssr_conductor'] },
  bichon:       { r: ['bichon_r_driver'],            sr: ['bichon_sr_teacher'],         ssr: ['bichon_ssr_scientist'] },
  villagedog:   { r: ['villagedog_r_queue'],         sr: ['villagedog_sr_taxi'],        ssr: ['villagedog_ssr_racer'] },

  // 人类组不设 R 档：吐槽自家宠物好笑，吐槽用户自己不好笑
  human_m:      {                                    sr: ['human_m_sr_office'],         ssr: ['human_m_ssr_redcarpet'] },
  human_f:      {                                    sr: ['human_f_sr_office'],         ssr: ['human_f_ssr_trophy'] },
};

// 立绘未覆盖时的兜底：与其给一张没有人设的通用图（看起来像加载失败），
// 不如给一张「天机不可测」的神秘图，把缺失变成一个梗
const MYSTERY = BASE + 'unknown_mystery.jpg';
const MYSTERY_LINE = '跳出三界外，不在五行中';

/**
 * 取立绘路径。
 *
 * 只认精确的「品种 + 档位」命中。档位对不上时走神秘图，不拿别的档位顶替——
 * 否则会出现文案写 SR、图上却是国王的情况，稀有度这条线就废了。
 *
 * @param {string} breedKey - AI 返回的品种枚举，未识别时为 'unknown'
 * @param {string} rarity - 'SSR' | 'SR' | 'R'
 * @returns {{img: string, mystery: boolean, line: string}} mystery 为 true 时页面需展示 line
 */
function pickPersona(breedKey, rarity) {
  const tiers = PERSONA_MAP[breedKey];
  const tier = String(rarity || '').toLowerCase();
  const candidates = tiers && tiers[tier];

  if (candidates && candidates.length) {
    const name = candidates[Math.floor(Math.random() * candidates.length)];
    return { img: BASE + name + '.jpg', mystery: false, line: '' };
  }
  // human 档位缺失时回落到它自己的白领形象，不走神秘图
  if (breedKey === 'human_m') return { img: BASE + 'human_m_sr_office.jpg', mystery: false, line: '' };
  if (breedKey === 'human_f') return { img: BASE + 'human_f_sr_office.jpg', mystery: false, line: '' };

  return { img: MYSTERY, mystery: true, line: MYSTERY_LINE };
}

module.exports = { pickPersona };
