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
  shiba:        { r: ['shiba_r_empty'],              sr: ['shiba_sr_shopkeeper', 'shiba_sr_shopkeeper_b'],
                                                                                        ssr: ['shiba_ssr_master'] },
  golden:       { r: ['golden_r_moocher'],           sr: ['golden_sr_nurse'],           ssr: ['golden_ssr_royal'] },
  labrador:     { r: ['labrador_r_scavenger'],       sr: ['labrador_sr_courier'],       ssr: ['labrador_ssr_captain'] },
  poodle:       { r: ['poodle_r_matchgirl'],         sr: ['poodle_sr_barber'],          ssr: ['poodle_ssr_star'] },
  pomeranian:   { r: ['pomeranian_r_shelter'],       sr: ['pomeranian_sr_trainer'],     ssr: ['pomeranian_ssr_collector'] },
  husky:        { r: ['husky_r_laborer'],            sr: ['husky_sr_courier'],          ssr: ['husky_ssr_astronaut'] },
  bordercollie: { r: ['bordercollie_r_dishwasher'],  sr: ['bordercollie_sr_coder'],     ssr: ['bordercollie_ssr_ceo'] },
  frenchie:     { r: ['frenchie_r_flyer'],           sr: ['frenchie_sr_guard'],         ssr: ['frenchie_ssr_chef'] },
  samoyed:      { r: ['samoyed_r_netcafe'],          sr: ['samoyed_sr_barista'],        ssr: ['samoyed_ssr_conductor'] },
  bichon:       { r: ['bichon_r_driver'],            sr: ['bichon_sr_teacher'],         ssr: ['bichon_ssr_scientist'] },
  villagedog:   { r: ['villagedog_r_queue'],         sr: ['villagedog_sr_taxi'],        ssr: ['villagedog_ssr_racer'] },

  // ---- 猫 8 种 ----
  orangetabby:      { r: ['orangetabby_r_nightmarket'],   sr: ['orangetabby_sr_canteen'],      ssr: ['orangetabby_ssr_critic'] },
  dragonli:         { r: ['dragonli_r_ratter'],           sr: ['dragonli_sr_watchman'],        ssr: ['dragonli_ssr_guard'] },
  tuxedo:           { r: ['tuxedo_r_plumber'],            sr: ['tuxedo_sr_waiter'],            ssr: ['tuxedo_ssr_magician'] },
  calico:           { r: ['calico_r_marketstall'],        sr: ['calico_sr_tailor'],            ssr: ['calico_ssr_designer'] },
  britishshorthair: { r: ['britishshorthair_r_hauler'],   sr: ['britishshorthair_sr_teller'],  ssr: ['britishshorthair_ssr_earl'] },
  ragdoll:          { r: ['ragdoll_r_busker'],            sr: ['ragdoll_sr_tuner'],            ssr: ['ragdoll_ssr_ballerina'] },
  siamese:          { r: ['siamese_r_stoker'],            sr: ['siamese_sr_cleaner'],          ssr: ['siamese_ssr_dancer'] },
  blackcat:         { r: ['blackcat_r_postman'],          sr: ['blackcat_sr_dj'],              ssr: ['blackcat_ssr_detective'] },

  // ---- 爬宠 5 种 ----
  turtle:           { r: ['turtle_r_latecomer'],          sr: ['turtle_sr_archivist'],         ssr: ['turtle_ssr_sage'] },
  leopardgecko:     { r: ['leopardgecko_r_stall'],        sr: ['leopardgecko_sr_neon'],        ssr: ['leopardgecko_ssr_appraiser'] },
  beardeddragon:    { r: ['beardeddragon_r_watchman'],    sr: ['beardeddragon_sr_chess'],      ssr: ['beardeddragon_ssr_overlord'] },
  chameleon:        { r: ['chameleon_r_painter'],         sr: ['chameleon_sr_setpainter'],     ssr: ['chameleon_ssr_artist'] },
  snake:            { r: ['snake_r_skiprope'],            sr: ['snake_sr_yoga'],               ssr: ['snake_ssr_healer'] },

  // ---- 小宠 6 种 ----
  hamster:          { r: ['hamster_r_wheel'],             sr: ['hamster_sr_stocktaker'],       ssr: ['hamster_ssr_hoarder'] },
  rabbit:           { r: ['rabbit_r_thief'],              sr: ['rabbit_sr_coach'],             ssr: ['rabbit_ssr_moon'] },
  chinchilla:       { r: ['chinchilla_r_nosand'],         sr: ['chinchilla_sr_drycleaner'],    ssr: ['chinchilla_ssr_balloon'] },
  guineapig:        { r: ['guineapig_r_lab'],             sr: ['guineapig_sr_inspector'],      ssr: ['guineapig_ssr_singer'] },
  hedgehog:         { r: ['hedgehog_r_brush'],            sr: ['hedgehog_sr_trimmer'],         ssr: ['hedgehog_ssr_knight'] },
  parrot:           { r: ['parrot_r_shutout'],            sr: ['parrot_sr_callcentre'],        ssr: ['parrot_ssr_interpreter'] },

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
 * @returns {{img: string, name: string, mystery: boolean, line: string}}
 *   name 是选中的立绘文件名（不含扩展名）。文案要按这个名字去
 *   utils/reading/persona-label.js 取人设中文名，否则柯基这种同档多图的
 *   品种会出现「文案写上班族、图上画的是快递员」。mystery 为 true 时页面需展示 line
 */
function pickPersona(breedKey, rarity) {
  const tiers = PERSONA_MAP[breedKey];
  const tier = String(rarity || '').toLowerCase();
  const candidates = tiers && tiers[tier];

  if (candidates && candidates.length) {
    const name = candidates[Math.floor(Math.random() * candidates.length)];
    return { img: BASE + name + '.jpg', name: name, mystery: false, line: '' };
  }
  // human 档位缺失时回落到它自己的白领形象，不走神秘图
  if (breedKey === 'human_m') {
    return { img: BASE + 'human_m_sr_office.jpg', name: 'human_m_sr_office', mystery: false, line: '' };
  }
  if (breedKey === 'human_f') {
    return { img: BASE + 'human_f_sr_office.jpg', name: 'human_f_sr_office', mystery: false, line: '' };
  }

  return { img: MYSTERY, name: '', mystery: true, line: MYSTERY_LINE };
}

module.exports = { pickPersona };
