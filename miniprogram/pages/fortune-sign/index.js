const { drawFortuneSign, getPetType } = require('../../utils/fortune');
const { getPets } = require('../../utils/petProfile');

// 等级 → 卡片class映射
const GRADE_CLASS = { '大吉': 'grade--daji', '吉': 'grade--ji', '小吉': 'grade--xiaoji' };
// 等级 → 卡片背景class映射
const CARD_CLASS  = { '大吉': 'sign-main-card--daji', '吉': 'sign-main-card--ji', '小吉': 'sign-main-card--xiaoji' };

Page({
  data: {
    hasDrawn: false,      // 今日是否已求签
    todaySign: '',        // 签文内容
    signGrade: '',        // 签文等级：大吉 / 吉 / 小吉
    gradeClass: '',       // badge class
    cardClass: '',        // 卡片背景 class
    isDrawing: false,     // 求签动画中
    shakeAnim: false,     // 已求签后的触摸动画

    // 绑定的宠物决定能不能抽到物种专属签（见 utils/fortune.js 的分池说明）
    boundPet: null,       // { name, typeName, emoji, type }
  },

  onLoad() {
    getApp().loadFont();
    this._loadBoundPet();
    this._checkTodaySign();
  },

  // 档案可能在「我的」页改过，每次回来都重新读
  onShow() {
    this._loadBoundPet();
  },

  /** 取第一只绑定的宠物；没有则为 null，求签时只抽通用池 */
  _loadBoundPet() {
    const pets = getPets();
    if (!pets.length) {
      this.setData({ boundPet: null });
      return;
    }
    const pet = pets[0];
    const t = getPetType(pet.type);
    this.setData({
      boundPet: { name: pet.petName || t.name, typeName: t.name, emoji: t.emoji, type: pet.type },
    });
  },

  /** 去「我的」页绑定宠物 */
  onGoBind() {
    wx.switchTab({ url: '/pages/my/index' });
  },

  /** 返回今日日期字符串，格式 YYYY-MM-DD */
  _getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  /** 检查今日是否已求签（从本地存储读取） */
  _checkTodaySign() {
    const dateStr = this._getTodayDateStr();
    try {
      const saved = wx.getStorageSync('daily_sign');
      if (saved && saved.date === dateStr && saved.text) {
        const grade = saved.grade || '吉';
        this.setData({
          hasDrawn: true,
          todaySign: saved.text,
          signGrade: grade,
          gradeClass: GRADE_CLASS[grade] || 'grade--ji',
          cardClass: CARD_CLASS[grade] || 'sign-main-card--ji',
        });
        return;
      }
    } catch (e) { /* ignore */ }
    this.setData({ hasDrawn: false });
  },

  /** 求签：加权随机抽取一签，动画后揭晓并保存 */
  onDrawSign() {
    if (this.data.isDrawing) return;
    this.setData({ isDrawing: true });

    setTimeout(() => {
      const { text, grade } = drawFortuneSign(this.data.boundPet && this.data.boundPet.type);
      const dateStr = this._getTodayDateStr();

      try {
        wx.setStorageSync('daily_sign', { date: dateStr, text, grade });
      } catch (e) { /* ignore */ }

      this.setData({
        hasDrawn: true,
        todaySign: text,
        signGrade: grade,
        gradeClass: GRADE_CLASS[grade] || 'grade--ji',
        cardClass: CARD_CLASS[grade] || 'sign-main-card--ji',
        isDrawing: false,
      });
    }, 1600);
  },

  /** 已求签时轻触卡片触发抖动动画 */
  onShake() {
    if (!this.data.hasDrawn || this.data.shakeAnim) return;
    this.setData({ shakeAnim: true });
    setTimeout(() => this.setData({ shakeAnim: false }), 800);
  },

  /** 分享小程序：统一落地到首页 */
  onShareAppMessage() {
    return {
      title: '🌿 今日灵签，看看毛孩子的运势如何～',
      path: '/pages/index/index',
    };
  },

  /** 分享到朋友圈 */
  onShareTimeline() {
    return {
      title: '🌿 今日签语，看看毛孩子的运气',
      imageUrl: '/images/share_cover.jpg',
    };
  },
});
