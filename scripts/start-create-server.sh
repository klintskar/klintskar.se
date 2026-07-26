#!/usr/bin/env sh
set -eu

session_name="create-server"
server_directory="/path/to/minecraft-server"

if tmux has-session -t "=${session_name}" 2>/dev/null; then
  echo "The Create Server tmux session is already running." >&2
  exit 1
fi

exec tmux new-session \
  -d \
  -s "${session_name}" \
  -c "${server_directory}" \
  "./run.sh"
