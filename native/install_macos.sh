#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_SUPPORT="$HOME/Library/Application Support/Craft Export for ChatGPT"
HOST="$APP_SUPPORT/pdfcraft_bridge.py"
HOST_NAME="cz.urgentsolution.craftexport.pdfcraft"

mkdir -p "$APP_SUPPORT"
cp "$ROOT/native/pdfcraft_bridge.py" "$HOST"
cp "$ROOT/native/export_services.py" "$APP_SUPPORT/export_services.py"
chmod 755 "$HOST"
# The PDFKit inspection helper renders actual PDF pages for the print preview.
# Compilation is local and optional; unsupported systems keep the HTML preview.
if [[ -f "$ROOT/native/pdf_inspect.swift" ]] && command -v swiftc >/dev/null 2>&1; then
  if ! swiftc -O "$ROOT/native/pdf_inspect.swift" -o "$APP_SUPPORT/art-pdf-inspect.tmp"; then
    echo "Warning: PDFKit preview compiler is unavailable; using HTML preview."
    rm -f "$APP_SUPPORT/art-pdf-inspect.tmp"
  else
    chmod 755 "$APP_SUPPORT/art-pdf-inspect.tmp"
    mv -f "$APP_SUPPORT/art-pdf-inspect.tmp" "$APP_SUPPORT/art-pdf-inspect"
    echo "PDFKit preview and page audit installed."
  fi
fi

CHROME_ID="${CRAFT_EXPORT_CHROME_ID:-}"
if [[ -z "$CHROME_ID" ]]; then
  SECURE_PREFS="$HOME/Library/Application Support/Google/Chrome/Default/Secure Preferences"
  if [[ -f "$SECURE_PREFS" ]]; then
    CHROME_ID="$(python3 - "$SECURE_PREFS" <<'PY'
import json, sys
p=sys.argv[1]
try:
    d=json.load(open(p))
except Exception:
    raise SystemExit
for ext_id, cfg in d.get("extensions",{}).get("settings",{}).items():
    path=str(cfg.get("path","")).lower()
    if "craft-export-chromium" in path or "chatgpt-craft-export" in path:
        print(ext_id)
        break
PY
)"
  fi
fi

if [[ -n "$CHROME_ID" ]]; then
  CHROME_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
  mkdir -p "$CHROME_DIR"
  cat > "$CHROME_DIR/$HOST_NAME.json" <<EOF
{
  "name": "$HOST_NAME",
  "description": "Local bridge from Craft Export for ChatGPT to PdfCraft",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$CHROME_ID/"]
}
EOF
  echo "Chrome native host installed for extension ID: $CHROME_ID"
else
  echo "Warning: Chrome extension ID was not detected."
  echo "Set CRAFT_EXPORT_CHROME_ID=<extension-id> and run this script again."
fi

FIREFOX_DIR="$HOME/Library/Application Support/Mozilla/NativeMessagingHosts"
mkdir -p "$FIREFOX_DIR"
cat > "$FIREFOX_DIR/$HOST_NAME.json" <<EOF
{
  "name": "$HOST_NAME",
  "description": "Local bridge from Craft Export for ChatGPT to PdfCraft",
  "path": "$HOST",
  "type": "stdio",
  "allowed_extensions": ["craft-export-for-chatgpt@robertdominik618.github.io"]
}
EOF

echo "Firefox native host installed."
echo "PdfCraft bridge: $HOST"
echo "Restart/reload the browser extension after installation."
