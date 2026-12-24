const { checkUsage, claimProfileBonus, getRecords } = require('../../utils/api');
const { getPetType, PET_TYPES } = require('../../utils/fortune');
const { getPets, savePet, deletePet } = require('../../utils/petProfile');

// 云函数未响应时的兜底额度，真实值以 checkUsage 返回为准
const FALLBACK_REMAINING = 1;

const AGE_OPTIONS = ['不填写', '< 1岁', '1岁', '2岁', '3岁', '4岁', '5岁', '6岁', '7岁以上'];

Page({
  data: {
    // ===== 宠物档案 =====
    pets: [],
    showPetForm: false,
    editingPetId: null,
    // 表单字段
    formName: '',
    formGender: '',
    formBreed: '',
    formColor: '',
    formAge: '',
    formAgeIndex: 0,
    formType: 'dog',
    formTypeIndex: 0,
    formPhoto: '',
    ageOptions: AGE_OPTIONS,
    petTypeOptions: [],

    // ===== 解读记录 =====
    records: [],
    remaining: FALLBACK_REMAINING,
    expandedId: null,

    // 当前发布版本号，展示在页面底部便于确认线上版本
    version: '',
  },

  onShow() {
    getApp().loadFont();
    this.setData({ version: getApp().globalData.version });
    this._loadPets();
    this._loadRecords();
    this._loadUsage();
  },

  // ──────── 宠物档案 ────────

  _loadPets() {
    const pets = getPets();
    const petsWithMeta = pets.map(p => ({
      ...p,
      emoji: PET_TYPES.find(t => t.id === p.type)?.emoji || '🐾',
      typeName: PET_TYPES.find(t => t.id === p.type)?.name || '宠物',
    }));
    const petTypeOptions = PET_TYPES.map(t => `${t.emoji} ${t.name}`);
    this.setData({ pets: petsWithMeta, petTypeOptions });
  },

  onAddPet() {
    this.setData({
      showPetForm: true,
      editingPetId: null,
      formName: '',
      formGender: '',
      formBreed: '',
      formColor: '',
      formAge: '',
      formAgeIndex: 0,
      formType: PET_TYPES[0].id,
      formTypeIndex: 0,
      formPhoto: '',
    });
  },

  onEditPet(e) {
    const { id } = e.currentTarget.dataset;
    // id stored as number (Date.now())
    const pet = this.data.pets.find(p => p.id == id);
    if (!pet) return;
    const typeIdx = PET_TYPES.findIndex(t => t.id === pet.type);
    const ageIdx = AGE_OPTIONS.indexOf(pet.petAge || '');
    this.setData({
      showPetForm: true,
      editingPetId: pet.id,
      formName: pet.petName || '',
      formGender: pet.petGender || '',
      formBreed: pet.petBreed || '',
      formColor: pet.petColor || '',
      formAge: pet.petAge || '',
      formAgeIndex: ageIdx >= 0 ? ageIdx : 0,
      formType: pet.type || 'dog',
      formTypeIndex: typeIdx >= 0 ? typeIdx : 0,
      formPhoto: pet.petPhoto || '',
    });
  },

  onClosePetForm() {
    this.setData({ showPetForm: false });
  },

  // 阻止 modal 内部点击冒泡到遮罩层
  noop() {},

  // 选择宠物照片，保存到本地永久路径
  onFormChoosePhoto() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempPath = res.tempFilePaths[0];
        wx.getFileSystemManager().saveFile({
          tempFilePath: tempPath,
          success: (saveRes) => {
            this.setData({ formPhoto: saveRes.savedFilePath });
          },
          fail: () => {
            // 保存失败时降级用临时路径（重启后失效但当次可用）
            this.setData({ formPhoto: tempPath });
          },
        });
      },
    });
  },

  // 表单字段处理
  onFormNameInput(e)    { this.setData({ formName: e.detail.value }); },
  onFormGenderSelect(e) { this.setData({ formGender: e.currentTarget.dataset.gender }); },
  onFormBreedInput(e)   { this.setData({ formBreed: e.detail.value }); },
  onFormColorInput(e)   { this.setData({ formColor: e.detail.value }); },
  onFormAgeChange(e) {
    const idx = +e.detail.value;
    this.setData({ formAgeIndex: idx, formAge: idx === 0 ? '' : AGE_OPTIONS[idx] });
  },
  onFormTypeChange(e) {
    const idx = +e.detail.value;
    this.setData({ formTypeIndex: idx, formType: PET_TYPES[idx].id });
  },

  onSavePet() {
    const { formName, formGender, formBreed, formColor, formAge, formType, editingPetId } = this.data;
    if (!formName.trim()) {
      wx.showToast({ title: '请填写宠物名字', icon: 'none' }); return;
    }
    if (!formGender) {
      wx.showToast({ title: '请选择性别', icon: 'none' }); return;
    }
    const { formPhoto } = this.data;
    const pet = {
      ...(editingPetId != null ? { id: editingPetId } : {}),
      petName: formName.trim(),
      petGender: formGender,
      petBreed: formBreed.trim(),
      petColor: formColor.trim(),
      petAge: formAge,
      type: formType,
      petPhoto: formPhoto || '',
    };
    savePet(pet);
    this.setData({ showPetForm: false });
    this._loadPets();
    this._tryClaimBonus(pet);
  },

  /** 档案填满六项即可换当日一次额度，服务端校验并限发一次 */
  async _tryClaimBonus(pet) {
    const complete = ['petName', 'petGender', 'petBreed', 'petColor', 'petAge', 'petPhoto']
      .every(k => String(pet[k] || '').trim() !== '');
    if (!complete) {
      wx.showToast({ title: '保存成功', icon: 'success' });
      return;
    }
    try {
      const res = await claimProfileBonus(pet);
      if (res?.granted) {
        this.setData({ remaining: res.remaining ?? this.data.remaining });
        wx.showToast({ title: '档案完善，今日 +1 次 🎉', icon: 'none', duration: 2200 });
        return;
      }
    } catch (e) {
      // 领取失败不影响保存结果
    }
    wx.showToast({ title: '保存成功', icon: 'success' });
  },

  onDeletePet(e) {
    const { id } = e.currentTarget.dataset;
    const pet = this.data.pets.find(p => p.id == id);
    wx.showModal({
      title: '删除宠物',
      content: `确认删除「${pet?.petName || '该宠物'}」的档案？`,
      confirmText: '删除',
      confirmColor: '#E05050',
      success: (res) => {
        if (res.confirm) {
          deletePet(id);
          this._loadPets();
        }
      },
    });
  },

  // 从档案直接进入解读（跳过填写表单）
  onStartFortuneFromPet(e) {
    const { id } = e.currentTarget.dataset;
    const pet = this.data.pets.find(p => p.id == id);
    if (!pet) return;
    getApp().globalData.petInfo = {
      petName: pet.petName,
      petGender: pet.petGender,
      petBreed: pet.petBreed || '',
      petColor: pet.petColor || '',
      petAge: pet.petAge || '',
      petPhoto: pet.petPhoto || '',
    };
    wx.navigateTo({
      url: `/pages/pet-quiz/index?type=${pet.type}&skipForm=1`,
    });
  },

  // ──────── 解读记录 ────────

  async _loadRecords() {
    try {
      const res = await getRecords();
      const records = (res.records || []).map((r) => ({
        ...r,
        petEmoji: getPetType(r.petType)?.emoji || '🐾',
        dateLabel: this._formatDate(r.created_at),
        fortuneType: r.result?.fortune_type || '',
        rarity: r.result?.rarity || 'R',
        data: r.result,
      }));
      this.setData({ records });
    } catch (e) {
      // 云函数未部署时不报错
    }
  },

  async _loadUsage() {
    try {
      const res = await checkUsage();
      this.setData({ remaining: res.remaining ?? FALLBACK_REMAINING });
    } catch (e) {
      // ignore
    }
  },

  onToggleExpand(e) {
    const { id } = e.currentTarget.dataset;
    this.setData({ expandedId: this.data.expandedId === id ? null : id });
  },

  onGoFortune() {
    wx.switchTab({ url: '/pages/index/index' });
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

  _formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
});
