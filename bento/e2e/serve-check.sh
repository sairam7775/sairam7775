#!/usr/bin/env bash
# Checks that `JOURNEY_SERVE=1 npm run journey` serves past the journey's
# deadline (JOURNEY_DEADLINE_MS covers the build and start only) and stops
# cleanly on Ctrl+C: exit 0, nothing left listening. Run from anywhere:
#   bento/e2e/serve-check.sh
# It builds the app (as the journey does) and takes about a minute.
set -u
cd "$(dirname "$0")/.."
APP_PORT=${JOURNEY_APP_PORT:-3417}
FAKE_PORT=${JOURNEY_SUPABASE_PORT:-54329}
DEADLINE_S=45
OUT=$(mktemp -t journey-serve.XXXXXX)
# Its own process group, so the SIGINT below reaches it all, as Ctrl+C does.
JOURNEY_SERVE=1 JOURNEY_DEADLINE_MS=$((DEADLINE_S * 1000)) JOURNEY_APP_PORT=$APP_PORT JOURNEY_SUPABASE_PORT=$FAKE_PORT \
  perl -e 'use POSIX; POSIX::setsid(); exec @ARGV' node_modules/.bin/tsx e2e/journey.ts </dev/null >"$OUT" 2>&1 &
pid=$!
start=$(date +%s)
port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
# Stops the journey so that it cleans up: SIGTERM, which its handler turns
# into killing the server's and the build's own process groups (SIGKILL to
# the journey's group alone would leave `next start`, in a group of its
# own, running). SIGKILL only if it is still there 10 s later.
stop_journey() {
  kill -TERM -- "-$pid" 2>/dev/null
  for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  kill -KILL -- "-$pid" 2>/dev/null
  wait "$pid" 2>/dev/null
  sleep 1
  for port in "$APP_PORT" "$FAKE_PORT"; do
    if port_open "$port"; then echo "port $port is STILL OPEN after stopping the journey: stop what holds it (lsof -nP -iTCP:$port -sTCP:LISTEN)"; fi
  done
}
fail() { echo "serve check FAILED: $1"; tail -20 "$OUT"; stop_journey; exit 1; }
until grep -q "^serving " "$OUT"; do
  kill -0 "$pid" 2>/dev/null || fail "the journey ended before serving"
  [ $(($(date +%s) - start)) -gt $DEADLINE_S ] && fail "not serving within ${DEADLINE_S} s"
  sleep 1
done
while [ $(($(date +%s) - start)) -lt $((DEADLINE_S + 15)) ]; do
  kill -0 "$pid" 2>/dev/null || fail "stopped serving before Ctrl+C"
  sleep 1
done
code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$APP_PORT/manifest.webmanifest")
[ "$code" = 200 ] || fail "the app answered $code $((DEADLINE_S + 15)) s in"
kill -INT -- "-$pid"
wait "$pid"
status=$?
[ "$status" = 0 ] || fail "exit $status after Ctrl+C"
sleep 1
for port in "$APP_PORT" "$FAKE_PORT"; do
  if port_open "$port"; then fail "port $port still open after stopping"; fi
done
echo "serve check passed: served past the ${DEADLINE_S} s deadline, exit 0 on Ctrl+C, ports closed"
rm -f "$OUT"
