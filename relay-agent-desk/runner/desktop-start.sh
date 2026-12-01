#!/bin/sh
set -eu
export DISPLAY=:99
export HOME=/tmp/relay-home
export XDG_RUNTIME_DIR=/tmp/relay-runtime
mkdir -p "$HOME/Desktop" "$HOME/.config" "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"
ln -sfn /work "$HOME/Desktop/Agent files"
Xvfb :99 -screen 0 1024x720x24 -nolisten tcp &
display_pid=$!
trap 'kill "$display_pid" 2>/dev/null || true' EXIT TERM INT
attempt=0
until xdpyinfo -display :99 >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 100 ] || exit 1
  sleep 0.1
done
export NO_AT_BRIDGE=1
xsetroot -solid '#107e90'
dbus-launch --exit-with-session sh -c 'openbox & exec pcmanfm --no-desktop /work' &
wait "$display_pid"
