const { getPetType } = require('../../utils/fortune');
const { fetchPetLabels, checkUsage } = require('../../utils/api');
const { composeReading } = require('../../utils/reading/compose');
const { saveFortuneRecord } = require('../../utils/storage');

// 云函数未响应时的兜底额度，真实值以 checkUsage 返回为准
const FALLBACK_REMAINING = 1;

const AGE_OPTIONS = ['不填写', '< 1岁', '1岁', '2岁', '3岁', '4岁', '5岁', '6岁', '7岁以上'];

Page({
  data: {
    petType: null,
    imagePreview: '',
    petName: '',
    petAge: '',
    petGender: '',
    petBreed: '',
    petColor: '',
    ageOptions: AGE_OPTIONS,
    ageIndex: 0,
    loading: false,
    remaining: FALLBACK_REMAINING,
    submitDisabled: false,
  },

  onLoad(options) {
    getApp().loadFont();
    const petType = getPetType(options.type || 'dog');
    wx.setNavigationBarTitle({ title: `${petType.name} · 性格解读` });

    // 从上一步（性格测试页）读取已填写的宠物信息
    const petInfo = getApp().globalData.petInfo || {};
    const ageIdx = AGE_OPTIONS.indexOf(petInfo.petAge || '');
    // 如果档案里有照片，自动预填
    const savedPhoto = petInfo.petPhoto || '';
    this.setData({
      petType,
      petName:      petInfo.petName   || '',
      petGender:    petInfo.petGender || '',
      petBreed:     petInfo.petBreed  || '',
      petColor:     petInfo.petColor  || '',
      petAge:       petInfo.petAge    || '',
      ageIndex:     ageIdx >= 0 ? ageIdx : 0,
      imagePreview: savedPhoto,
    });
    this._checkUsage();
    // 档案照片只给了本地路径，需补算 base64，否则提交校验会误拦
    if (savedPhoto) this._loadBase64(savedPhoto);
  },

  /** 把已有本地图片补算成 base64，失败则清空预览让用户重选 */
  async _loadBase64(filePath) {
    try {
      const { base64, tempFilePath } = await this._compressToLimit(filePath);
      this._imageBase64 = base64;
      this.setData({ imagePreview: tempFilePath });
    } catch (e) {
      this._imageBase64 = '';
      this.setData({ imagePreview: '' });
    }
  },

  async _checkUsage() {
    try {
      const res = await checkUsage();
      const remaining = res.remaining ?? FALLBACK_REMAINING;
      this.setData({ remaining });
      if (remaining <= 0) {
        this.setData({ submitDisabled: true });
        wx.showModal({
          title: '今日次数已用完 🌙',
          content: '喵仙道人今日已卸甲，明日12:00再来吧～',
          showCancel: false,
          confirmText: '好的',
        });
      }
    } catch (e) {
      // 网络异常不阻断上传流程
    }
  },

  // 迭代压缩：最多3轮，每轮降质量，保证 base64 ≤ 200KB
  async _compressToLimit(filePath) {
    // wx.compressImage 的 quality 只降画质、不降分辨率。手机原图动辄
    // 4032x3024，光降画质压不下来——必须同时限制边长，否则 base64 常在
    // 800KB~2MB，既超 AI 侧的必要体积，也会撞上 setData 单次 1024KB 的硬限制。
    const MAX_B64 = 200 * 1024;
    const STEPS = [
      { width: 1280, quality: 75 },
      { width: 1024, quality: 65 },
      { width: 800,  quality: 55 },
      { width: 640,  quality: 45 },
    ];

    let last = null;
    for (const step of STEPS) {
      let res;
      try {
        res = await wx.compressImage({
          src: filePath,
          quality: step.quality,
          compressedWidth: step.width,
        });
      } catch (e) {
        // compressedWidth 需基础库 2.26.0+，低版本回落到只降画质
        res = await wx.compressImage({ src: filePath, quality: step.quality });
      }
      const base64 = wx.getFileSystemManager().readFileSync(res.tempFilePath, 'base64');
      last = { base64, tempFilePath: res.tempFilePath };
      if (base64.length <= MAX_B64) return last;
    }
    // 四轮仍超限：宁可明确失败，也不要把超大 base64 塞进 setData
    if (last && last.base64.length > 1000 * 1024) {
      throw new Error(`照片压缩后仍有 ${Math.round(last.base64.length / 1024)}KB，请换一张`);
    }
    return last;
  },

  /** 从相册选 */
  onChooseFromAlbum() { this._pickImage('album'); },

  /** 直接调相机拍 */
  onTakePhoto() { this._pickImage('camera'); },

  /** @param {'album'|'camera'} source */
  async _pickImage(source) {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: [source],
        camera: 'back',
        sizeType: ['compressed'],
      });
      const filePath = res.tempFiles[0].tempFilePath;
      const { base64, tempFilePath } = await this._compressToLimit(filePath);
      if (base64.length < 5000) {
        wx.showToast({ title: '图片分辨率太低，换一张吧～', icon: 'none' });
        return;
      }
      this._imageBase64 = base64;
      this.setData({ imagePreview: tempFilePath });
    } catch (e) {
      if (e.errMsg && (e.errMsg.includes('auth') || e.errMsg.includes('authorize'))) {
        wx.showModal({
          title: '需要相册/相机权限',
          content: '请在设置中开启权限',
          confirmText: '去设置',
          success: (r) => { if (r.confirm) wx.openSetting(); },
        });
        return;
      }
      // 压缩失败（如照片过大）必须让用户看见，否则会停在没有照片的状态
      // 却不知道为什么，点「开始解读」只提示「请先上传一张照片」
      if (e.message) {
        wx.showToast({ title: e.message, icon: 'none', duration: 2600 });
      }
    }
  },

  onRemovePhoto() {
    this._imageBase64 = '';
    this.setData({ imagePreview: '' });
  },

  onNameInput(e) { this.setData({ petName: e.detail.value }); },

  onAgeChange(e) {
    const idx = e.detail.value;
    this.setData({ ageIndex: idx, petAge: idx === 0 ? '' : AGE_OPTIONS[idx] });
  },

  onGenderSelect(e) { this.setData({ petGender: e.currentTarget.dataset.gender }); },

  onBreedInput(e) { this.setData({ petBreed: e.detail.value }); },

  onColorInput(e) { this.setData({ petColor: e.detail.value }); },

  async onSubmit() {
    const { petName, petGender, petBreed, petColor, petAge, petType, submitDisabled, loading } = this.data;
    const imageBase64 = this._imageBase64;
    if (submitDisabled || loading) return;

    if (!petName || !petName.trim()) {
      wx.showToast({ title: '请填写宠物名字', icon: 'none', duration: 2000 });
      return;
    }
    if (!petGender) {
      wx.showToast({ title: '请选择宠物性别', icon: 'none', duration: 2000 });
      return;
    }
    // 照片是识别品种、毛色、神态的唯一来源，没有它只剩问卷，结果会很空
    if (!imageBase64) {
      wx.showToast({ title: '请先上传一张照片', icon: 'none', duration: 2000 });
      return;
    }

    this.setData({ loading: true });
    try {
      const quizAnswers = getApp().globalData.quizAnswers || [];
      // 云端只回标签，文案在本地拼。种子存进结果里不需要——结果本身就存下来了，
      // 重新打开历史记录渲染的是同一份文本。
      const tags = await fetchPetLabels(imageBase64);
      const result = composeReading({
        tags,
        quizAnswers,
        petType: petType.id,
        seed: Date.now() + ':' + petName.trim(),
      });

      saveFortuneRecord({ petType: petType.id, petName, data: result });

      const app = getApp();
      app.globalData.lastResult = {
        result,
        petType: petType.id,
        petName,
        petEmoji: petType.emoji,
        petImg: petType.img,
      };

      wx.redirectTo({ url: '/pages/result/index' });
    } catch (e) {
      console.error('Fortune error:', e.message || e.errMsg || JSON.stringify(e));
      this.setData({ loading: false });
      if (e.code === 'LIMIT_EXCEEDED') {
        this.setData({ submitDisabled: true, remaining: 0 });
        wx.showModal({
          title: '今日次数已用完 🌙',
          content: '喵仙道人今日已卸甲，明日12:00再来吧～',
          showCancel: false,
          confirmText: '好的',
        });
        return;
      }
      // 把真实原因带出来。此前所有失败都只显示「喵仙道人打盹了」，
      // 用户反馈时提供不了任何线索，线上出问题完全没法定位。
      const reason = e.code === 'LABEL_FAILED' ? (e.message || '')
        : e.errMsg ? e.errMsg
        : (e.message || '');
      const detail = reason ? `\n\n（${String(reason).slice(0, 80)}）` : '';
      wx.showModal({
        title: '出了点问题',
        content: `喵仙道人打盹了，再试一次？${detail}`,
        confirmText: '再试一次',
        cancelText: '算了',
        success: (r) => { if (r.confirm) this.onSubmit(); },
      });
    }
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
