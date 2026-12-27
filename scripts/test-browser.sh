#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "${1:-all}" in
  all) node tests/site.cjs; node tests/gestures-browser.cjs; node tests/hand-ui.cjs; node tests/album-browser.cjs ;;
  gestures) node tests/gestures-browser.cjs; node tests/hand-ui.cjs ;;
  album) node tests/album-browser.cjs ;;
  *) node tests/site.cjs "$@" ;;
esac
