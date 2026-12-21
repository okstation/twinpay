#!/usr/bin/env bash
set -euo pipefail

# Ensure common tool locations are on PATH when double-clicked from macOS Finder.
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

PORT="${PORT:-8080}"
URL="http://localhost:${PORT}"

pause_on_error() {
  local exit_code=$?
  if [ "$exit_code" -ne 0 ] && [ -t 0 ]; then
    echo ""
    read -r -p "启动失败（退出码 ${exit_code}），按回车关闭窗口..." _
  fi
}
trap pause_on_error EXIT

if [ "${TWINPAY_SKIP_PULL:-0}" != "1" ] && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
    if git diff --quiet && git diff --cached --quiet; then
      echo "→ 正在拉取最新代码..."
      if ! git pull --ff-only; then
        echo "⚠ 拉取失败（可能离线或存在分叉），继续使用当前本地代码启动。"
      fi
    else
      echo "→ 检测到本地有未提交改动，已跳过自动 git pull。"
    fi
  fi
fi

if [ ! -f .env ]; then
  echo "⚠ 当前目录缺少 .env 文件，Supabase 相关功能可能无法连接。"
fi

if command -v bun >/dev/null 2>&1; then
  if [ ! -d node_modules ] || [ bun.lock -nt node_modules ]; then
    echo "→ 正在使用 bun 安装/更新依赖..."
    bun install --frozen-lockfile
    touch node_modules
  fi
  DEV_CMD=(bun run dev)
elif command -v npm >/dev/null 2>&1; then
  if [ ! -d node_modules ] || [ package.json -nt node_modules ]; then
    echo "→ 未检测到 bun，正在使用 npm 安装/更新依赖..."
    npm install
    touch node_modules
  fi
  DEV_CMD=(npm run dev)
else
  echo "✗ 未找到 bun 或 npm，请先安装 Bun (https://bun.sh) 或 Node.js。"
  exit 1
fi

if command -v open >/dev/null 2>&1 && command -v curl >/dev/null 2>&1 && [ "${TWINPAY_NO_OPEN:-0}" != "1" ]; then
  (
    for _ in $(seq 1 40); do
      if curl -fsS --max-time 1 "$URL" >/dev/null 2>&1; then
        open "$URL"
        exit 0
      fi
      sleep 0.5
    done
  ) &
fi

echo "→ 正在启动 TwinPay 开发服务器（${URL}）..."
echo "  提示：按 Ctrl+C 可停止服务。"
"${DEV_CMD[@]}"
