#!/usr/bin/env bash
# Stops what npm run dev:all, dev:tunnel and dev:tunnel:fe started, from any terminal.
# dev-all.ts stops its children (next dev, the mock server, cloudflared) when it gets SIGTERM.
set -u

if ! pkill -TERM -f 'node scripts/dev-all.ts'; then
	echo "dev-all is not running."
	exit 0
fi
for _ in 1 2 3 4 5 6 7 8 9 10; do
	pgrep -f 'node scripts/dev-all.ts' >/dev/null || break
	sleep 0.5
done
echo "Stopped dev-all and its children."
