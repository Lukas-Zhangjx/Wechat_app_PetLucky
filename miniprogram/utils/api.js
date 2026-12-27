// 云函数 aiProxy 的调用封装。DeepSeek 的 API Key 只存在于云函数侧，客户端不持有。

/** 统一走 aiProxy，返回云函数的 result 字段 */
async function callAiProxy(data) {
  const res = await wx.cloud.callFunction({ name: 'aiProxy', data });
  return res.result;
}

/**
 * 让云端看一眼照片，取回枚举标签。
 *
 * 云函数只做图像分类、不生成任何文案（原因见 cloudfunctions/aiProxy/prompts.js）。
 * 文案由 utils/reading/compose.js 在本地组装，所以除了照片之外不上送任何
 * 宠物信息——名字、年龄、问卷答案全部留在客户端。
 *
 * @param {string} imageBase64 压缩后的照片
 * @returns {Promise<{breed_key:string, coat:string, pose:string, gaze:string, mouth:string, scene:string}>}
 * @throws {Error} 次数用尽时 error.code 为 'LIMIT_EXCEEDED'
 */
async function fetchPetLabels(imageBase64) {
  // client 是协议版本，云函数据此挡住期望旧返回结构的历史版本
  const result = await callAiProxy({ action: 'fortune', client: 3, imageBase64 });

  if (!result || !result.ok) {
    const err = new Error(result?.message || '识别失败');
    err.code = result?.code || 'UNKNOWN';
    throw err;
  }
  return result.tags;
}

/** 查询当日剩余次数 */
async function checkUsage() {
  return callAiProxy({ action: 'checkUsage' });
}

/**
 * 提交完整宠物档案换取当日额度加成，每日仅一次。
 * @param {object} pet - 需含 petName/petGender/petBreed/petColor/petAge/petPhoto
 * @returns {Promise<{ok:boolean, granted:boolean, remaining?:number, reason?:string}>}
 */
async function claimProfileBonus(pet) {
  return callAiProxy({ action: 'claimProfileBonus', pet });
}

module.exports = { fetchPetLabels, checkUsage, claimProfileBonus };
