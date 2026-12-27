#!/bin/bash
# 发版前静态检查。只做扫描，不改动任何文件。
# 用法：bash scripts/pre-release-check.sh
#
# 这些都是实际漏过的：删了图但引用还在（线上破图）、CSS 注释里残留敏感词、
# 分享接口只实现了一半（朋友圈菜单灰着）。

set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

MP_DIR="miniprogram"          # 小程序根目录
CF_DIR="cloudfunctions"       # 云函数根目录
FAIL=0

say()  { printf '\n\033[1m%s\033[0m\n' "$1"; }
ok()   { printf '  ✓ %s\n' "$1"; }
bad()  { printf '  ✗ %s\n' "$1"; FAIL=1; }

say "1. 图片死引用（引用了但文件不存在 → 线上破图）"
grep -rhoE "/images/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|gif|svg)" \
  "$MP_DIR"/pages "$MP_DIR"/components "$MP_DIR"/utils "$MP_DIR"/app.wxss "$MP_DIR"/app.json 2>/dev/null \
  | sed 's|^/images/||' | sort -u > /tmp/_refs.txt
ls "$MP_DIR/images" 2>/dev/null | sort -u > /tmp/_have.txt
miss=0
while read -r f; do
  [ -z "$f" ] && continue
  grep -qx "$f" /tmp/_have.txt || { bad "引用了但不存在: $f"; miss=1; }
done < /tmp/_refs.txt
[ $miss -eq 0 ] && ok "无死引用"

say "2. 未被引用的图片（白占包体）"
unused=0
while read -r f; do
  [ -z "$f" ] && continue
  grep -qx "$f" /tmp/_refs.txt || { printf '  · 未引用: %s\n' "$f"; unused=1; }
done < /tmp/_have.txt
[ $unused -eq 0 ] && ok "无冗余图片"

say "3. console.log 残留（console.error 保留）"
if grep -rn "console\.log" "$MP_DIR"/pages "$MP_DIR"/utils "$MP_DIR"/components 2>/dev/null | head -5 | grep -q .; then
  grep -rn "console\.log" "$MP_DIR"/pages "$MP_DIR"/utils "$MP_DIR"/components 2>/dev/null | head -5
  bad "存在 console.log"
else
  ok "无 console.log"
fi

say "4. 密钥泄露"
if grep -rniE "sk-[a-zA-Z0-9]{20,}|api[_-]?key[[:space:]]*[:=][[:space:]]*['\"][^'\"]{20,}" "$MP_DIR" 2>/dev/null | head -3 | grep -q .; then
  bad "客户端疑似包含密钥"
else
  ok "客户端无密钥"
fi
if git ls-files 2>/dev/null | grep -qiE "env\.js$|^\.env$"; then
  bad "密钥文件被 git 跟踪"
else
  ok "密钥文件未被跟踪"
fi

say "5. 分享接口覆盖（两个接口都要有）"
sbad=0
for d in "$MP_DIR"/pages/*/; do
  f="$d/index.js"; [ -f "$f" ] || continue
  a=$(grep -c "onShareAppMessage" "$f"); t=$(grep -c "onShareTimeline" "$f")
  if [ "$a" -eq 0 ] || [ "$t" -eq 0 ]; then
    bad "$(basename "$d"): AppMessage=$a Timeline=$t"; sbad=1
  fi
done
[ $sbad -eq 0 ] && ok "全部页面两个接口齐全"

say "6. app.json 注册页与实际文件"
node -e '
const fs=require("fs"), p=require("path");
const root="'"$MP_DIR"'";
const app=JSON.parse(fs.readFileSync(p.join(root,"app.json"),"utf8"));
let bad=0;
app.pages.forEach(pg=>["js","wxml","json"].forEach(ext=>{
  if(!fs.existsSync(p.join(root,pg+"."+ext))){console.log("  ✗ 缺文件: "+pg+"."+ext);bad=1;}
}));
const dirs=fs.readdirSync(p.join(root,"pages")).filter(d=>fs.statSync(p.join(root,"pages",d)).isDirectory());
dirs.map(d=>"pages/"+d+"/index").forEach(r=>{
  if(!app.pages.includes(r)) console.log("  · 未注册的孤儿页: "+r);
});
if(!bad) console.log("  ✓ 注册 "+app.pages.length+" 页，文件齐全");
' 2>/dev/null || bad "app.json 检查失败"

say "7. JS 语法"
syn=0
for f in "$MP_DIR"/pages/*/index.js "$MP_DIR"/components/*/index.js "$MP_DIR"/utils/*.js "$MP_DIR"/app.js "$CF_DIR"/*/index.js; do
  [ -f "$f" ] || continue
  node --check "$f" >/dev/null 2>&1 || { bad "语法错误: $f"; syn=1; }
done
[ $syn -eq 0 ] && ok "全部通过"

say "8. 敏感词（按项目调整 PATTERN）"
# 国内小程序常见驳回点，按业务替换
PATTERN="算命|占卜|玄学|符咒|业障|渡劫|国家级"  # 注意「第一」「最佳」误报率高，按需开启
if grep -rnE "$PATTERN" "$MP_DIR"/pages "$MP_DIR"/utils "$MP_DIR"/components 2>/dev/null | head -5 | grep -q .; then
  grep -rnE "$PATTERN" "$MP_DIR"/pages "$MP_DIR"/utils "$MP_DIR"/components 2>/dev/null | head -5
  printf '  ! 命中敏感词，逐条确认（注意注释和 CSS 里的残留也要清）\n'
else
  ok "未命中"
fi

say "9. 文案语料与品种枚举"
# 文案改为本地组装后，质量不再有模型兜底，语料本身就是产品
if node scripts/check-reading-corpus.js >/tmp/_corpus.txt 2>&1; then
  ok "语料自检通过"
else
  tail -20 /tmp/_corpus.txt
  bad "语料自检未通过"
fi
if node scripts/check-persona-sync.js >/tmp/_breed.txt 2>&1; then
  ok "品种枚举三方一致"
else
  cat /tmp/_breed.txt
  bad "品种枚举未同步"
fi

say "10. 包体与版本"
printf '  包体: %s\n' "$(du -sh "$MP_DIR" | awk '{print $1}')"
grep -n "version:" "$MP_DIR/app.js" | head -1 | sed 's/^/  /'

printf '\n%s\n' "──────────────────────────────────────────"
if [ $FAIL -eq 0 ]; then
  printf '静态检查通过。下一步：跑冒烟测试 node scripts/smoke-test.js\n'
else
  printf '存在未通过项，修完再发。\n'; exit 1
fi
