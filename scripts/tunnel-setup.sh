#!/usr/bin/env bash
# One-time setup for `npm run dev:all` and `npm run dev:tunnel:fe`: log in, create the named tunnel, and route the hostname to it.
# Safe to rerun. It never overwrites an existing DNS record.
set -euo pipefail

hostname="${1:?usage: tunnel-setup.sh <hostname> [tunnel-name]}"
name="${2:-commerce-fe-dev}"

if [[ ! -f "${TUNNEL_ORIGIN_CERT:-$HOME/.cloudflared/cert.pem}" ]]; then
	echo "No cert.pem: opening the Cloudflare login. Pick the zone that owns $hostname."
	cloudflared tunnel login
fi

if cloudflared tunnel info "$name" >/dev/null 2>&1; then
	echo "Tunnel $name exists."
else
	cloudflared tunnel create "$name"
fi

if ! out="$(cloudflared tunnel route dns "$name" "$hostname" 2>&1)"; then
	echo "$out"
	echo "DNS route failed. If $hostname already has a record, delete it in the Cloudflare dashboard or point it at tunnel $name, then rerun."
	exit 1
fi
echo "$out"
echo "Done. Run: npm run dev:all"
