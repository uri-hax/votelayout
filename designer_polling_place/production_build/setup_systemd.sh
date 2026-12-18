#!/usr/bin/env bash

set -e
set -o pipefail

# can only run as root :)
if [[ "$EUID" -ne 0 ]]; then
  echo "Error: This script must be run as root." >&2
  exit 1
fi

# --- CONFIGURATION ---

chmod +x votelayout.service
cp votelayout.service /etc/systemd/system/

systemctl daemon-reload
systemctl enable votelayout
systemctl start votelayout

# get logs ;)
# journalctl -u votelayout -f
