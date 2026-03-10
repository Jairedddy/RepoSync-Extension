#!/usr/bin/env bash
# RepoSync build script
# Usage: ./scripts/build.sh [--clean] [--package]

set -e

CLEAN=false
PACKAGE=false

for arg in "$@"; do
  case $arg in
    --clean)   CLEAN=true ;;
    --package) PACKAGE=true ;;
  esac
done

echo "==> RepoSync Build"
echo ""

# Clean previous output
if [ "$CLEAN" = true ]; then
  echo "--> Cleaning output directory..."
  rm -rf out/
  echo "    Done."
fi

# Install dependencies
echo "--> Installing dependencies..."
npm install
echo "    Done."

# Compile TypeScript
echo "--> Compiling TypeScript..."
npm run compile
echo "    Done."

# Run tests
echo "--> Running tests..."
npm test
echo "    Done."

# Package VSIX (optional)
if [ "$PACKAGE" = true ]; then
  echo "--> Packaging extension..."
  npm run package
  echo "    Done. Check for *.vsix in the project root."
fi

echo ""
echo "==> Build complete."