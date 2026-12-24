const { PET_TYPES } = require('../../utils/fortune');

Page({
  data: {
    petTypes: PET_TYPES,
    selectedId: '',
  },

  onLoad() {
    getApp().loadFont();
  },

  onSelectPet(e) {
    const { id } = e.currentTarget.dataset;
    this.setData({ selectedId: id });
    setTimeout(() => {
      wx.navigateTo({ url: `/pages/pet-quiz/index?type=${id}` });
    }, 180);
  },

  /** 分享小程序：统一落地到首页 */
  onShareAppMessage() {
    return {
      title: '🐾 测测你家毛孩子是什么性格！',
      path: '/pages/index/index',
    };
  },

  /** 分享到朋友圈 */
  onShareTimeline() {
    return {
      title: '🐾 测测你家毛孩子是什么性格',
      imageUrl: '/images/share_cover.jpg',
    };
  },
});
