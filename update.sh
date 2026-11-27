#!/usr/bin/env bash
# 拉取上游最新源码（等价于 git pull）
#
# 为什么不用 git：这台机器上 github.com 被代理挡死（CONNECT 502 / TLS handshake 失败），
# 但 codeload.github.com 直连可通，所以改用官方源码包。
#
# 保留：wrangler.toml（你的数据库/桶绑定）、node_modules、web/dist
set -euo pipefail
cd "$(dirname "$0")"

REPO="jkjoy/memos-on-cloudflare"
BRANCH="main"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "== 下载 $REPO@$BRANCH =="
curl -sSL --retry 3 --retry-delay 2 --max-time 180 \
  -o "$TMP/src.tar.gz" "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH"

echo "== 记录依赖哈希 =="
before_pkg="$(md5sum package.json | cut -d' ' -f1)"
before_lock="$(md5sum package-lock.json | cut -d' ' -f1)"
before_web_lock="$(md5sum web/package-lock.json | cut -d' ' -f1)"

echo "== 覆盖源码（保留 wrangler.toml）=="
tar -xzf "$TMP/src.tar.gz" -C . --strip-components=1 --exclude="wrangler.toml"

after_pkg="$(md5sum package.json | cut -d' ' -f1)"
after_lock="$(md5sum package-lock.json | cut -d' ' -f1)"
after_web_lock="$(md5sum web/package-lock.json | cut -d' ' -f1)"

if [ "$before_lock" != "$after_lock" ] || [ "$before_pkg" != "$after_pkg" ]; then
  echo "== 根依赖有变化，重装 =="
  npm ci --no-audit --no-fund
else
  echo "== 根依赖未变化 =="
fi

if [ "$before_web_lock" != "$after_web_lock" ]; then
  echo "== 前端依赖有变化，重装 =="
  ( cd web && npm ci --no-audit --no-fund )
else
  echo "== 前端依赖未变化 =="
fi

echo
echo "源码已更新。下一步："
echo "  node scripts/cf-preflight.mjs          # 体检绑定"
echo "  npm run deploy                          # 构建并部署"
