// 一次解读的编排层：把「云端给的标签」变成「结果页能直接渲染的对象」。
//
// 放在 utils 而不是 page 里，是因为这里全是业务逻辑（抽档位、选立绘、拼文案），
// 页面只负责渲染。
//
// 关键约束：**立绘必须在这里一次性定下来，并随结果一起存起来**。
// 柯基 R 档有 4 张立绘、SR 档有 3 张，同档随机；而文案里写了人设名
//（「上班族命格·躺平到底型」）。如果结果页每次 onLoad 再抽一次，
// 从历史记录里重新打开就会出现文案写上班族、图上画着快递员。

const { pickPersona } = require('../persona');
const { buildReading, rollRarity, makeRandom } = require('./index');

/**
 * 编排一次完整解读。
 *
 * @param {object} input
 * @param {object} input.tags        云函数返回的枚举标签
 * @param {Array}  input.quizAnswers 问卷答案 [{q, answer, trait}]
 * @param {string} input.petType     dog/cat/reptile/small
 * @param {string|number} [input.seed] 随机种子，不传则用时间戳
 * @returns {object} 解读结果，额外带 persona_img / persona_mystery / persona_line
 */
function composeReading(input) {
  const { tags, quizAnswers, petType } = input || {};
  const seed = (input && input.seed) || Date.now();

  // 档位改为本地加权随机。早先由模型返回，但模型给的分布完全不受控
  // （实测 SSR 明显偏多），稀有度这条线就失去意义了。
  const rarity = rollRarity(makeRandom(String(seed) + ':rarity'));
  const persona = pickPersona(tags && tags.breed_key, rarity);

  const reading = buildReading({
    tags: tags || {},
    quizAnswers: quizAnswers || [],
    petType: petType || 'dog',
    personaFile: persona.name,
    rarity,
    seed,
  });

  reading.persona_img = persona.img;
  reading.persona_mystery = persona.mystery;
  reading.persona_line = persona.line;
  return reading;
}

module.exports = { composeReading };
