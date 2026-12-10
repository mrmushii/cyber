#!/bin/bash
# Start the stock DVWA services, then plant the per-student flag in its own database (`cv`).
# It is separate from `dvwa` on purpose: DVWA's "Create / Reset Database" button drops `dvwa`.
set -u
/main.sh &
MAIN_PID=$!

until mysqladmin ping --silent 2>/dev/null; do sleep 1; done

FLAG="${CYBERVERSE_FLAG:-CYBERVERSE{dev_dvwa_flag}}"
FLAG="${FLAG//\'/}"   # the flag is HMAC-derived; strip quotes defensively
mysql -e "
  CREATE DATABASE IF NOT EXISTS cv;
  DROP TABLE IF EXISTS cv.secrets;
  CREATE TABLE cv.secrets (secret_name VARCHAR(64), flag VARCHAR(255));
  INSERT INTO cv.secrets VALUES ('root_flag', '${FLAG}');
  GRANT SELECT ON cv.* TO 'dvwa'@'localhost';
  FLUSH PRIVILEGES;"

wait "$MAIN_PID"
