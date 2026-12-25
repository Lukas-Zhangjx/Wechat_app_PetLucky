// 立绘选取：按 AI 返回的 breed_key + rarity 取对应人设图。
// 图片存于云存储不占包体，命名约定 personas/{breed}_{rarity}_{persona}.jpg
//
// 云存储 fileID 前缀，更换云环境时只需改这一行。
// 取值：tcb storage url personas/<任一文件> -e <envId>，截取主机名中间那段。
// 注意：存储权限必须是「所有用户可读」，否则其他用户读不到会全部裂图。
const BASE = 'cloud://cloud1-d1goyubq4d03c7f9e.636c-cloud1-d1goyubq4d03c7f9e-1436300514/personas/';

// breed_key → rarity → 文件名（不含扩展名）。数组表示该档有多套，随机取一张。
const PERSONA_MAP = {
  corgi: {
    r:   ['corgi_r_wanderer', 'corgi_r_empty', 'corgi_r_moocher', 'corgi_r_scavenger'],
    sr:  ['corgi_sr_office', 'corgi_sr_shopkeeper', 'corgi_sr_courier'],
    ssr: ['corgi_ssr_tycoon'],
  },
  shiba:        { r: ['shiba_r_empty'],      sr: ['shiba_sr_shopkeeper'] },
  golden:       { r: ['golden_r_moocher'],                                ssr: ['golden_ssr_royal'] },
  labrador:     {                            sr: ['labrador_sr_courier'] },
  poodle:       {                                                         ssr: ['poodle_ssr_star'] },
  bordercollie: {                                                         ssr: ['bordercollie_ssr_ceo'] },
  samoyed:      {                            sr: ['samoyed_sr_barista'] },
  human_m:      {                            sr: ['human_m_sr_office'],   ssr: ['human_m_ssr_redcarpet'] },
  human_f:      {                            sr: ['human_f_sr_office'],   ssr: ['human_f_ssr_trophy'] },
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
