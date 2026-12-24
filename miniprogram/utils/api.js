// 云函数 aiProxy 的调用封装。DeepSeek 的 API Key 只存在于云函数侧，客户端不持有。

/** 统一走 aiProxy，返回云函数的 result 字段 */
async function callAiProxy(data) {
  const res = await wx.cloud.callFunction({ name: 'aiProxy', data });
  return res.result;
}

/**
 * 请求一次性格解读。
 * @param {object} params - petType/petName/petAge/petGender/petBreed/petColor/quizAnswers/imageBase64
 * @returns {Promise<object>} AI 返回的解读结果
 * @throws {Error} 次数用尽时 error.code 为 'LIMIT_EXCEEDED'
 */
async function callFortune(params) {
  const result = await callAiProxy({ action: 'fortune', ...params });

  if (!result || !result.ok) {
    const err = new Error(result?.message || '解读失败');
    err.code = result?.code || 'UNKNOWN';
    throw err;
  }
  return result.result;
}

/** 查询当日剩余次数 */
async function checkUsage() {
  return callAiProxy({ action: 'checkUsage' });
}

/** 拉取历史解读记录 */
async function getRecords() {
  return callAiProxy({ action: 'getRecords' });
}

module.exports = { callFortune, checkUsage, getRecords };
