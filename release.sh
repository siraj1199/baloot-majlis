#!/bin/sh
# Run before every commit that goes live: gives the page a new number, so phones holding an old copy load the new one.
cd "$(dirname "$0")" && V=$(date -u +%Y%m%d%H%M%S) && sed -i "s/^const VER='[0-9]*';/const VER='$V';/" index.html && echo "$V" > version.txt && grep -q "^const VER='$V';" index.html && echo "$V"
