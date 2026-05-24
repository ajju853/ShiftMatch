#!/usr/bin/env bash
# =============================================================================
# ShiftMatch V3 — Android Keystore Generator
# =============================================================================
#
# Generates a new keystore for code signing and encodes it as base64
# for storage in GitHub Secrets.
#
# Usage:
#   chmod +x scripts/generate-keystore.sh
#   ./scripts/generate-keystore.sh
#
# Output:
#   - shiftmatch-upload-keystore.jks (keystore file)
#   - Base64-encoded version printed to stdout (paste into GitHub secret)
# =============================================================================

set -euo pipefail

KEYSTORE_FILE="shiftmatch-upload-keystore.jks"
KEYSTORE_PASSWORD="${1:-ShiftMatch@2024}"
KEY_ALIAS="${2:-shiftmatch-upload}"
KEY_PASSWORD="${3:-$KEYSTORE_PASSWORD}"
DNAME_CN="${4:-ShiftMatch}"
DNAVE_OU="${5:-Engineering}"
DNAME_O="${6:-ShiftMatch Inc}"
DNAME_L="${7:-San Francisco}"
DNAME_ST="${8:-California}"
DNAME_C="${9:-US}"
VALIDITY_DAYS=10000

echo "============================================"
echo "  ShiftMatch Android Keystore Generator"
echo "============================================"
echo ""

# Check if keytool exists
if ! command -v keytool &> /dev/null; then
  echo "❌ keytool not found. Make sure you have Java JDK installed."
  exit 1
fi

# Generate keystore
echo "🔑 Generating keystore: $KEYSTORE_FILE"
keytool -genkey -v \
  -keystore "$KEYSTORE_FILE" \
  -alias "$KEY_ALIAS" \
  -keyalg RSA \
  -keysize 2048 \
  -validity "$VALIDITY_DAYS" \
  -storepass "$KEYSTORE_PASSWORD" \
  -keypass "$KEY_PASSWORD" \
  -dname "CN=$DNAME_CN, OU=$DNAVE_OU, O=$DNAME_O, L=$DNAME_L, ST=$DNAME_ST, C=$DNAME_C"

echo ""
echo "✅ Keystore created: $KEYSTORE_FILE"
echo ""

# Output base64 for GitHub secrets
echo "============================================"
echo "  Base64 Encoded Keystore (for GitHub Secrets)"
echo "============================================"
BASE64_KEYSTORE=$(base64 < "$KEYSTORE_FILE")
echo "$BASE64_KEYSTORE"
echo ""

echo "============================================"
echo "  Save these in GitHub Secrets:"
echo "============================================"
echo "ANDROID_KEYSTORE_BASE64  = (the base64 string above)"
echo "ANDROID_KEYSTORE_PASSWORD = $KEYSTORE_PASSWORD"
echo "ANDROID_KEY_ALIAS         = $KEY_ALIAS"
echo "ANDROID_KEY_PASSWORD      = $KEY_PASSWORD"
echo ""
echo "📁  Keystore file: $KEYSTORE_FILE"
echo "⚠️  Keep this file and the passwords safe!"
echo "   Add $KEYSTORE_FILE to .gitignore immediately."
