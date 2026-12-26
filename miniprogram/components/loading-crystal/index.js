// 解读等待动画。
//
// 两个阶段都对应真实发生的事：先看图、再推演性格，一次 AI 调用内完成。
// 刻意不做第三个「绘制插画」阶段——立绘是按 breed_key + rarity 从固定图库
// 取的，并不为单个用户生成。谎称「正在为你的宠物作画」只会让用户在看到
// 品种通用立绘时产生落差。
//
// 也不做百分比进度条：没有可读的真实进度，假进度条走到 92% 卡住更难看。

const PHASE_SWITCH_SEC = 8;   // 看图 → 推演 的切换时间
const TEXT_ROTATE_SEC = 3;    // 文案轮换间隔

const TITLES = ['本仙正在端详……', '性格推演中……'];

// 阶段一：看照片。文案要贴住「正在看图」这件真事
const LOOK_TEXTS = {
  dog: [
    '喵仙道人眯眼打量这张照片……',
    '这条狗的眼神，有点东西……',
    '毛色、体态、表情，一样样过……',
    '本仙勉为其难，认真看狗中……',
  ],
  cat: [
    '喵仙道人审视同族，格外挑剔……',
    '这花纹，这坐姿，本仙看懂了……',
    '猫看猫，一眼就知道几斤几两……',
    '端详中……此猫似乎在反过来打量本仙……',
  ],
  reptile: [
    '喵仙道人隔着玻璃观察鳞片……',
    '冷血归冷血，神态骗不了人……',
    '本仙翻阅鳞族图鉴比对中……',
    '这位朋友一动不动，倒是好观察……',
  ],
  small: [
    '喵仙道人凑近了看这个小不点……',
    '小是小了点，气场不小……',
    '本仙正在辨认这是何方神圣……',
    '腮帮、爪子、毛色，逐一记录……',
  ],
  default: [
    '喵仙道人仔细端详照片中……',
    '毛色、体态、神情，一样样过……',
    '本仙看得很认真，别催……',
  ],
};

// 阶段二：推演性格
const THINK_TEXTS = [
  '性格脉络正在成形……',
  '好一个性子，本仙心中有数了……',
  '把测试答案和照片对上了……',
  '命格初现，本仙颇感有趣……',
  '措辞斟酌中，要毒舌也要准……',
  '快了快了，本仙在想一个好梗……',
];

Component({
  properties: {
    visible: { type: Boolean, value: false },
    petType: { type: String, value: '' },
  },

  data: {
    title: TITLES[0],
    currentText: '',
    elapsedSec: 0,
  },

  observers: {
    visible(val) {
      if (val) this._start();
      else this._stop();
    },
  },

  lifetimes: {
    detached() { this._stop(); },
  },

  methods: {
    _start() {
      this._stop();
      const pool = LOOK_TEXTS[this.properties.petType] || LOOK_TEXTS.default;
      this._startedAt = Date.now();
      this._textIndex = 0;
      this.setData({ title: TITLES[0], currentText: pool[0], elapsedSec: 0 });

      this._timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - this._startedAt) / 1000);
        const inThinkPhase = elapsed >= PHASE_SWITCH_SEC;
        const updates = { elapsedSec: elapsed };

        if (inThinkPhase && this.data.title !== TITLES[1]) {
          updates.title = TITLES[1];
          this._textIndex = 0;
        }

        if (elapsed % TEXT_ROTATE_SEC === 0) {
          const texts = inThinkPhase ? THINK_TEXTS : pool;
          this._textIndex = (this._textIndex + 1) % texts.length;
          updates.currentText = texts[this._textIndex];
        }

        this.setData(updates);
      }, 1000);
    },

    _stop() {
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
    },
  },
});
