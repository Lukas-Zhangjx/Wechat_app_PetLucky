// 立绘选取：按 AI 返回的 breed_key + rarity 取对应人设图。
// 图片命名约定 personas/{breed}_{rarity}_{persona}.jpg，下表即现有清单。

const BASE = '/images/personas/';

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

// 该物种的通用 Q 版图，立绘未覆盖时回落到这里
const SPECIES_FALLBACK = {
  dog:    '/images/pet_dog.jpg',
  cat:    '/images/pet_cat.jpg',
  rabbit: '/images/pet_rabbit.jpg',
  small:  '/images/pet_small.jpg',
};

/**
 * 取立绘路径。
 *
 * 只认精确的「品种 + 档位」命中。档位对不上时宁可回落通用图，也不拿别的档位顶替——
 * 否则会出现文案写 SR、图上却是国王的情况，稀有度这条线就废了。
 *
 * @param {string} breedKey - AI 返回的品种枚举，未识别时为 'unknown'
 * @param {string} rarity - 'SSR' | 'SR' | 'R'
 * @param {string} petType - 'dog' | 'cat' | 'rabbit' | 'small'，用于回落到同物种通用图
 * @returns {string} 图片路径，必定返回一个可用值
 */
function pickPersona(breedKey, rarity, petType) {
  const tiers = PERSONA_MAP[breedKey];
  const tier = String(rarity || '').toLowerCase();
  const candidates = tiers && tiers[tier];

  if (candidates && candidates.length) {
    return BASE + candidates[Math.floor(Math.random() * candidates.length)] + '.jpg';
  }
  // human 没有通用图，回落到它自己的白领形象
  if (breedKey === 'human_m') return BASE + 'human_m_sr_office.jpg';
  if (breedKey === 'human_f') return BASE + 'human_f_sr_office.jpg';
  return SPECIES_FALLBACK[petType] || SPECIES_FALLBACK.dog;
}

module.exports = { pickPersona };
