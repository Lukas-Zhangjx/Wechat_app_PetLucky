const { pickPersona } = require('../../utils/persona');
const { composeReading } = require('../../utils/reading/compose');

/** 稀有度 → badge class 映射 */
const RARITY_CLASS = { SSR: 'badge--ssr', SR: 'badge--sr', R: 'badge--r' };
/** 稀有度 → hero 卡片背景 class 映射 */
const HERO_CLASS = { SSR: 'fortune-hero--ssr', SR: 'fortune-hero--sr', R: 'fortune-hero--r' };

// 兜底结果：globalData 丢了 result 时用。直接走和正常流程同一套组装逻辑，
// 字段结构必然一致——手写一份兜底对象的老做法，每次加字段都会漏掉它。
const FALLBACK_RESULT = composeReading({
  tags: {}, quizAnswers: [], petType: 'dog', seed: 'fallback',
});

Page({
  data: {
    result: null,
    petType: '',
    petName: '',
    petEmoji: '🐾',
    petImg: '',
    showTimelineGuide: false,
    personaImg: '',
    personaMystery: false,
    personaLine: '',
    savingImage: false,
    rarityClass: 'badge--r',
    heroClass: 'fortune-hero--r',
  },

  onLoad() {
    getApp().loadFont();
    const app = getApp();
    const payload = app.globalData.lastResult;
    if (!payload) {
      wx.navigateBack();
      return;
    }

    const result = payload.result || FALLBACK_RESULT;
    // 立绘在 utils/reading/compose.js 里已经定好并存进了结果，这里直接用。
    // 重新抽会撞上「文案写上班族、图上画着快递员」——柯基同档有多张立绘。
    // 没有 persona_img 的是本次改版之前存下的旧记录，仍走原来的抽取逻辑。
    const persona = result.persona_img
      ? { img: result.persona_img, mystery: result.persona_mystery, line: result.persona_line }
      : pickPersona(result.breed_key, result.rarity);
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
