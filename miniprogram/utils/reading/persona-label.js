// 立绘文件名 → 人设中文名。
//
// 文案要和立绘对得上，就必须知道这次抽到的到底是哪一张。只靠 breed_key +
// rarity 不够——柯基 R 档有 4 张、SR 档有 3 张，同档随机。所以这里按
// **完整文件名**取名，pickPersona 选中哪张就报哪个名字。
//
// ⚠️ 必须与 miniprogram/utils/persona.js 的 PERSONA_MAP 一一对应，
// 由 scripts/check-reading-corpus.js 第 3 项守住；品种枚举与云函数的同步
// 由 scripts/check-persona-sync.js 守住。别手改其中一处就上线。

const PERSONA_LABEL = {
  // ---- 狗 12 种 ----
  corgi_r_wanderer: '流浪汉', corgi_r_empty: '家徒四壁', corgi_r_moocher: '蹭饭的',
  corgi_r_scavenger: '捡破烂的', corgi_sr_office: '上班族', corgi_sr_shopkeeper: '小店老板',
  corgi_sr_courier: '快递员', corgi_ssr_tycoon: '暴发户',
  shiba_r_empty: '家徒四壁', shiba_sr_shopkeeper: '小店老板', shiba_sr_shopkeeper_b: '小店老板',
  shiba_ssr_master: '武林盟主',
  golden_r_moocher: '蹭饭的', golden_sr_nurse: '护士', golden_ssr_royal: '皇室',
  labrador_r_scavenger: '捡破烂的', labrador_sr_courier: '外卖骑手', labrador_ssr_captain: '船长',
  poodle_r_matchgirl: '卖火柴的', poodle_sr_barber: '理发师', poodle_ssr_star: '明星',
  pomeranian_r_shelter: '屋檐躲雨的', pomeranian_sr_trainer: '健身教练',
  pomeranian_ssr_collector: '古董收藏家',
  husky_r_laborer: '搬砖工', husky_sr_courier: '快递员', husky_ssr_astronaut: '宇航员',
  bordercollie_r_dishwasher: '洗碗工', bordercollie_sr_coder: '程序员', bordercollie_ssr_ceo: '总裁',
  frenchie_r_flyer: '发传单的', frenchie_sr_guard: '保安', frenchie_ssr_chef: '米其林大厨',
  samoyed_r_netcafe: '睡网吧的', samoyed_sr_barista: '咖啡师', samoyed_ssr_conductor: '交响乐指挥',
  bichon_r_driver: '代驾', bichon_sr_teacher: '中学老师', bichon_ssr_scientist: '科学家',
  villagedog_r_queue: '排队领救济的', villagedog_sr_taxi: '出租车司机', villagedog_ssr_racer: '赛车手',

  // ---- 猫 8 种 ----
  orangetabby_r_nightmarket: '夜市收摊的', orangetabby_sr_canteen: '食堂打饭的',
  orangetabby_ssr_critic: '美食评论家',
  dragonli_r_ratter: '下水道捕鼠的', dragonli_sr_watchman: '巡夜更夫', dragonli_ssr_guard: '大内侍卫',
  tuxedo_r_plumber: '修水管的', tuxedo_sr_waiter: '西餐侍者', tuxedo_ssr_magician: '魔术师',
  calico_r_marketstall: '菜场摆摊的', calico_sr_tailor: '裁缝', calico_ssr_designer: '时装设计师',
  britishshorthair_r_hauler: '仓库搬运工', britishshorthair_sr_teller: '银行柜员',
  britishshorthair_ssr_earl: '伯爵',
  ragdoll_r_busker: '地铁卖唱的', ragdoll_sr_tuner: '钢琴调律师', ragdoll_ssr_ballerina: '芭蕾首席',
  siamese_r_stoker: '锅炉工', siamese_sr_cleaner: '夜班保洁', siamese_ssr_dancer: '宫廷舞者',
  blackcat_r_postman: '雨夜送信的', blackcat_sr_dj: '深夜电台DJ', blackcat_ssr_detective: '大侦探',

  // ---- 爬宠 5 种 ----
  turtle_r_latecomer: '迟到的考生', turtle_sr_archivist: '档案管理员', turtle_ssr_sage: '长寿仙翁',
  leopardgecko_r_stall: '断尾摆地摊的', leopardgecko_sr_neon: '霓虹招牌电工',
  leopardgecko_ssr_appraiser: '珠宝鉴定师',
  beardeddragon_r_watchman: '工地看守', beardeddragon_sr_chess: '公园下棋的',
  beardeddragon_ssr_overlord: '荒漠领主',
  chameleon_r_painter: '油漆工', chameleon_sr_setpainter: '舞台布景师', chameleon_ssr_artist: '顶级画家',
  snake_r_skiprope: '被当跳绳的', snake_sr_yoga: '瑜伽教练', snake_ssr_healer: '医神权杖',

  // ---- 小宠 6 种 ----
  hamster_r_wheel: '跑轮血汗工', hamster_sr_stocktaker: '仓库盘点员', hamster_ssr_hoarder: '囤货大亨',
  rabbit_r_thief: '偷菜被抓的', rabbit_sr_coach: '田径陪练', rabbit_ssr_moon: '月宫捣药仙',
  chinchilla_r_nosand: '没沙可洗的', chinchilla_sr_drycleaner: '干洗店店员',
  chinchilla_ssr_balloon: '热气球旅行家',
  guineapig_r_lab: '实验室小白鼠', guineapig_sr_inspector: '草料质检员', guineapig_ssr_singer: '歌唱家',
  hedgehog_r_brush: '被当成刷子的', hedgehog_sr_trimmer: '园艺修剪工', hedgehog_ssr_knight: '铠甲骑士',
  parrot_r_shutout: '学舌被赶出门的', parrot_sr_callcentre: '电话客服',
  parrot_ssr_interpreter: '同声传译',

  // ---- 人 ----
  human_m_sr_office: '都市白领', human_m_ssr_redcarpet: '红毯高光',
  human_f_sr_office: '都市白领', human_f_ssr_trophy: '领奖台冠军',
};

// 兜底名要能直接接在「命格」前面：'查无此命' 会拼出「查无此命命格」
const FALLBACK_LABEL = '无名';

/**
 * 取人设中文名。
 * @param {string} fileName 立绘文件名（不含扩展名），由 pickPersona 返回
 * @returns {string} 中文人设名；未登记时返回兜底名
 */
function labelOf(fileName) {
  return PERSONA_LABEL[fileName] || FALLBACK_LABEL;
}

module.exports = { PERSONA_LABEL, labelOf, FALLBACK_LABEL };
