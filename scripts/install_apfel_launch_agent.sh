#!/bin/sh
set -eu

LABEL="com.urm8.waifu-idle.apfel"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TEMPLATE="$ROOT_DIR/launchd/$LABEL.plist"
TARGET="$HOME/Library/LaunchAgents/$LABEL.plist"
APFEL_PATH="$(command -v apfel || true)"

if [ -z "$APFEL_PATH" ]; then
  echo "apfel was not found on PATH. Install it first: brew install apfel" >&2
  exit 1
fi

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"

sed \
  -e "s#__APFEL_PATH__#$APFEL_PATH#g" \
  -e "s#__HOME__#$HOME#g" \
  "$TEMPLATE" > "$TARGET"

plutil -lint "$TARGET"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$TARGET"
launchctl enable "gui/$(id -u)/$LABEL"
launchctl kickstart -k "gui/$(id -u)/$LABEL"

echo "Installed and started $LABEL"
echo "Logs:"
echo "  $HOME/Library/Logs/waifu-idle-apfel.out.log"
echo "  $HOME/Library/Logs/waifu-idle-apfel.err.log"
