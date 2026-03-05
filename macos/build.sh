#!/bin/bash
# Build OpenClaw Screen Control macOS app

set -e

echo "🔨 Building OpenClaw Screen Control (macOS)..."

# Configuration
SCHEME="OpenClawScreenControl"
CONFIGURATION="Release"
BUILD_DIR="build"
ARCHIVE_EXPORT_OPTS="Info.plist"

# Clean
echo "Cleaning build directory..."
xcodebuild clean -scheme "$SCHEME" -configuration "$CONFIGURATION" 2>/dev/null || true

# Build
echo "Building app..."
xcodebuild build \
    -scheme "$SCHEME" \
    -configuration "$CONFIGURATION" \
    -derivedDataPath "$BUILD_DIR" \
    -destination "generic/platform=macOS"

# Archive
echo "Creating archive..."
xcodebuild archive \
    -scheme "$SCHEME" \
    -configuration "$CONFIGURATION" \
    -derivedDataPath "$BUILD_DIR" \
    -archivePath "$BUILD_DIR/OpenClawScreenControl.xcarchive"

# Get app location
APP_PATH="$BUILD_DIR/OpenClawScreenControl.xcarchive/Products/Applications/OpenClawScreenControl.app"

if [ -d "$APP_PATH" ]; then
    echo "✅ Build complete: $APP_PATH"
else
    echo "❌ Build failed"
    exit 1
fi

# Code sign and notarize (for distribution)
if [ "$CODE_SIGN_IDENTITY" != "" ]; then
    echo "Code signing..."
    codesign --deep --force --verify --verbose --sign "$CODE_SIGN_IDENTITY" "$APP_PATH"
fi

echo "✅ OpenClaw Screen Control macOS app ready!"
