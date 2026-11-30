#!/bin/sh
set -e

wget -O index.php https://github.com/vrana/adminer/releases/download/v6.3.1/adminer-6.3.1-mysql-en.php

exec php85 -S 0.0.0.0:8000 -t /app