#!/bin/sh
# Prepare a reviewed static archive. No implicit deployment to a linked project.
set -eu
cd "$(dirname "$0")/.."
node scripts/finish.mjs
printf '%s\n' 'Ready for manual deployment: Merry-Christmas-site.zip'
