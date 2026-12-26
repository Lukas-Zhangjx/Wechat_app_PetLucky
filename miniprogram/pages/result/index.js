const { pickPersona } = require('../../utils/persona');

/** 稀有度 → badge class 映射 */
const RARITY_CLASS = { SSR: 'badge--ssr', SR: 'badge--sr', R: 'badge--r' };
/** 稀有度 → hero 卡片背景 class 映射 */
const HERO_CLASS = { SSR: 'fortune-hero--ssr', SR: 'fortune-hero--sr', R: 'fortune-hero--r' };

const FALLBACK_RESULT = {
  rarity: 'R',
  fortune_type: '剧透未遂·本仙水晶球暂时罢工但TA命格必定不凡型',
  character_reading: '此子命格深藏，本仙感受到一股"我就是与众不同"的气场扑面而来。剧透不能太多，但有一点可以确定——TA绝对不是普通宠物。',
  life_stages: [
    { stage: '幼年期（0-1岁）', title: '懵懂萌新·舔舔一切就是我', reading: '刚来到这个世界，对所有事物充满好奇。见什么咬什么，嗅什么都是宝。与主人的缘分在此阶段迅速升温，主人被萌得失去理智，成为终身铲屎官。' },
    { stage: '青年期（1-3岁）', title: '热血青春·我是宇宙中心', reading: '命格进入全面爆发期，精力无限，探索欲达到顶峰。会经历第一道坎，但凭借天生魅力总能转危为安。主人对你的爱在此阶段经受考验并得到升华。' },
    { stage: '壮年期（3-7岁）', title: '人生巅峰·威望如日中天', reading: '命格最稳定的时期。已深谙与主人相处之道，该撒娇时撒娇，该装酷时装酷，把主人拿捏得死死的。社会地位达到顶峰。' },
    { stage: '晚年期（7岁+）', title: '功成名就·岁月静好型', reading: '命格进入收获期，享受多年积累的宠爱与信任。任务是：好好休息，多晒太阳，偶尔卖个惨让主人心疼。与主人的情感在岁月中愈发深厚。' },
  ],
  pop_culture_ref: '整体命格相当于《狮子王》辛巴——天生王者，经历波折，最终走向属于自己的荣耀之巅',
  obstacles: ['第一坎：幼年期可能经历短暂环境变化，需适应新家', '第二坎：中年期会遇到一次健康小挑战，多注意饮食', '第三坎：晚年需要更多关爱，与主人相处模式会迎来新变化'],
  strengths: ['天生亲和力爆表，见谁都能迅速拿下', '感知能力超强，主人情绪一变立刻感应', '治愈系光环，存在本身就是一种幸福'],
  bond_with_owner: '此生与主人缘分天注定，两者相遇是宇宙级别的安排。主人治愈你的孤独，你治愈主人的世界。',
  fortune_sign: '命途虽未全明，缘分已深种；此生无需问天意，安心做自己便是最好的命格。',
};

Page({
  data: {
    result: null,
    petType: '',
    petName: '',
    petEmoji: '🐾',
    petImg: '',
    showTimelineGuide: false,
    // iOS 微信不支持小程序分享到朋友圈，「···」里压根没有这一项，
    // 指引过去只会让用户扑空，所以按平台分流
    timelineSupported: true,
    personaImg: '',
    personaMystery: false,
    personaLine: '',
    savingImage: false,
    rarityClass: 'badge--r',
    heroClass: 'fortune-hero--r',
  },

  onLoad() {
    getApp().loadFont();
    // devtools 当作支持，方便在模拟器里核对指引样式
    const platform = (wx.getSystemInfoSync() || {}).platform;
    this.setData({ timelineSupported: platform !== 'ios' });
    const app = getApp();
    const payload = app.globalData.lastResult;
    if (!payload) {
      wx.navigateBack();
      return;
    }

    const result = payload.result || FALLBACK_RESULT;
    // AI 从照片识别出品种后取专属人设立绘，识别不出则回落通用图
    const persona = pickPersona(result.breed_key, result.rarity);
    this.setData({
      result,
      petType: payload.petType || '',
      petName: payload.petName || '',
      petEmoji: payload.petEmoji || '🐾',
      personaImg: persona.img,
      personaMystery: persona.mystery,
      personaLine: persona.line,
      petImg: payload.petImg || '/images/pet_dog.jpg',
      rarityClass: RARITY_CLASS[result.rarity] || 'badge--r',
      heroClass: HERO_CLASS[result.rarity] || 'fortune-hero--r',
    });
  },

  /** 朋友圈没有可按钮触发的接口，只能把用户引到右上角「···」 */
  onShowTimelineGuide() {
    this.setData({ showTimelineGuide: true });
  },

  onHideTimelineGuide() {
    this.setData({ showTimelineGuide: false });
  },

  /** 遮罩上用，阻止滚动穿透 */
  noop() {},

  onRetry() {
    wx.navigateBack();
  },

  // ───── 生成分享图并保存到相册 ─────
  async onSaveShareImage() {
    if (this.data.savingImage) return;
    this.setData({ savingImage: true });
    try {
      const tempPath = await this._drawShareCard();
      await wx.saveImageToPhotosAlbum({ filePath: tempPath });
      wx.showToast({ title: '已存相册，去朋友圈晒吧 🌈', icon: 'none', duration: 2600 });
    } catch (e) {
      if (e && (e.errMsg || '').includes('auth')) {
        wx.showModal({
          title: '需要相册权限',
          content: '请在设置中开启相册写入权限',
          confirmText: '去设置',
          success: (r) => { if (r.confirm) wx.openSetting(); },
        });
      } else {
        wx.showToast({ title: '生成失败，请重试', icon: 'none' });
      }
    } finally {
      this.setData({ savingImage: false });
    }
  },

  /** 用 2D Canvas 画分享卡片，返回临时文件路径 */
  _drawShareCard() {
    return new Promise((resolve, reject) => {
      const { result, petName, petEmoji, petImg, personaImg } = this.data;
      const rarity  = result?.rarity || 'R';
      const fType   = result?.fortune_type || '';
      const desc    = result?.character_reading || '';
      const photoSrc = personaImg || petImg || '/images/pet_dog.jpg';

      // 卡片尺寸（px，2 倍清晰度）
      const W = 750, H = 1120;

      const query = wx.createSelectorQuery();
      query.select('#shareCanvas').fields({ node: true, size: true }).exec((res) => {
        if (!res[0] || !res[0].node) { reject(new Error('canvas not found')); return; }
        const canvas = res[0].node;
        canvas.width  = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // ── 背景渐变 ──
        const RARITY_BG = {
          SSR: ['#FFF9E0', '#FFE080'],
          SR:  ['#F8F0FF', '#DFC8FF'],
          R:   ['#FFF5E4', '#FFDDB8'],
        };
        const [c1, c2] = RARITY_BG[rarity] || RARITY_BG.R;
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // ── 顶部 App 名 ──
        ctx.fillStyle = '#8B6030';
        ctx.font = `bold 38px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('🐾 宠物星运本', W / 2, 80);
        ctx.font = `26px sans-serif`;
        ctx.fillStyle = '#B08050';
        ctx.fillText('宠物趣味性格解读', W / 2, 122);

        // ── 稀有度 badge ──
        const BADGE_BG = { SSR: '#F5A623', SR: '#9B72D4', R: '#8B9DAF' };
        ctx.fillStyle = BADGE_BG[rarity] || '#8B9DAF';
        const bw = 110, bh = 46, bx = (W - bw) / 2, by = 148;
        this._roundRect(ctx, bx, by, bw, bh, 23);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold 28px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(rarity, W / 2, by + 32);

        const drawTextAndQR = () => {
          // ── 宠物名 ──
          ctx.fillStyle = '#3A2A1A';
          ctx.font = `bold 52px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(`${petEmoji} ${petName}`, W / 2, 460);

          // ── 命格名 ──
          ctx.fillStyle = '#5A3A0A';
          ctx.font = `bold 40px sans-serif`;
          this._fillWrappedText(ctx, fType, W / 2, 530, 640, 52);

          // ── 一句描述 ──
          ctx.fillStyle = '#7A5A30';
          ctx.font = `30px sans-serif`;
          const descLine = desc.length > 40 ? desc.slice(0, 40) + '…' : desc;
          this._fillWrappedText(ctx, descLine, W / 2, 650, 660, 42);

          // ── 分割线 ──
          ctx.strokeStyle = 'rgba(180,120,40,0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(80, 740); ctx.lineTo(W - 80, 740); ctx.stroke();

          // ── 底部 QR 码区域 ──
          ctx.fillStyle = '#9A7040';
          ctx.font = `26px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('扫码给你的宠物测一下 👇', W / 2, 800);

          // 尝试加载 QR 码
          const qrImg = canvas.createImage();
          qrImg.onload = () => {
            const qrSize = 200;
            ctx.drawImage(qrImg, (W - qrSize) / 2, 830, qrSize, qrSize);
            ctx.fillStyle = '#B08050';
            ctx.font = `24px sans-serif`;
            ctx.fillText('宠物星运本 · 仅供娱乐', W / 2, 1070);
            _toFile();
          };
          qrImg.onerror = () => {
            // 没有 qrcode.png 时跳过
            ctx.fillStyle = '#C8B090';
            ctx.font = `24px sans-serif`;
            ctx.fillText('宠物星运本 · 仅供娱乐', W / 2, 880);
            _toFile();
          };
          qrImg.src = '/images/qrcode.png';
        };

        const _toFile = () => {
          wx.canvasToTempFilePath({
            canvas,
            x: 0, y: 0, width: W, height: H,
            destWidth: W, destHeight: H,
            fileType: 'jpg',
            quality: 0.92,
            success: (r) => resolve(r.tempFilePath),
            fail: reject,
          });
        };

        // ── 宠物照片（圆形） ──
        const img = canvas.createImage();
        img.onload = () => {
          const r = 140, cx = W / 2, cy = 310;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
          ctx.restore();
          // 圆形描边
          ctx.strokeStyle = 'rgba(180,120,40,0.4)';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
          drawTextAndQR();
        };
        img.onerror = () => drawTextAndQR(); // 没照片就跳过
        img.src = photoSrc;
      });
    });
  },

  /** 辅助：画圆角矩形路径 */
  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    ctx.lineTo(x + w, y + h - r);
    ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, -Math.PI / 2);
    ctx.closePath();
  },

  /** 辅助：自动换行文字 */
  _fillWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const chars = text.split('');
    let line = '';
    let curY = y;
    chars.forEach(ch => {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = ch;
        curY += lineHeight;
      } else {
        line = test;
      }
    });
    if (line) ctx.fillText(line, x, curY);
  },

  /** 分享结果页：标题带上宠物名与命格，落地到首页 */
  onShareAppMessage() {
    const { result, petName, petEmoji } = this.data;
    const rarity = result?.rarity || '';
    const fortuneType = result?.fortune_type || '神秘命格';
    return {
      title: `${petEmoji}${petName} 测出了${rarity ? '【' + rarity + '】' : ''}命格：${fortuneType}！快来测测你的毛孩子～`,
      path: '/pages/index/index',
      imageUrl: '/images/share_cover.jpg',  // 分享卡片封面图
    };
  },

  /** 分享到朋友圈：标题带命格，query 留空则落在当前页 */
  onShareTimeline() {
    const { result, petName, petEmoji } = this.data;
    const rarity = result?.rarity || '';
    const fortuneType = result?.fortune_type || '神秘性格';
    return {
      title: `${petEmoji}${petName} 测出了${rarity ? '【' + rarity + '】' : ''}${fortuneType}！`,
      imageUrl: '/images/share_cover.jpg',
    };
  },
});
