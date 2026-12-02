#!/usr/bin/env bash
# Rebuilds the stack when CI has moved the production branch. Run by the systemd timer.
# Images are tagged with the commit, so a failed deploy goes back to the previous one.
set -euo pipefail

COMPOSE_FILE=docker-compose.prod.yml
WAIT_TIMEOUT_SECONDS=180
IMAGES_TO_KEEP=3
# Remembers a commit that failed to deploy, so the timer does not retry it every 2 minutes.
FAILED_FILE="${XDG_STATE_HOME:-$HOME/.local/state}/transmicaodetela-failed-deploy"

up() {
  APP_VERSION="$1" docker compose -f "$COMPOSE_FILE" up -d --build --remove-orphans \
    --wait --wait-timeout "$WAIT_TIMEOUT_SECONDS"
}

prune_images() {
  local repo
  for repo in transmicaodetela-api transmicaodetela-web; do
    docker image ls "$repo" --format '{{.CreatedAt}}\t{{.Repository}}:{{.Tag}}' |
      sort -r | tail -n +"$((IMAGES_TO_KEEP + 1))" | cut -f2 |
      while read -r image; do docker image rm "$image" >/dev/null || true; done
  done
  docker image prune -f >/dev/null
}

# Wrapped in a function so bash reads it whole before git rewrites this file.
main() {
  cd "$(dirname "$0")/.."
  git fetch --quiet origin production
  local current target
  current="$(git rev-parse HEAD)"
  target="$(git rev-parse origin/production)"
  if [ "$current" = "$target" ]; then
    return
  fi
  if [ "$(cat "$FAILED_FILE" 2>/dev/null)" = "$target" ]; then
    return
  fi

  git merge --ff-only --quiet origin/production
  echo "Deploying ${target:0:12}"
  if up "${target:0:12}"; then
    rm -f "$FAILED_FILE"
    prune_images
    echo "Deployed ${target:0:12}"
    return
  fi

  echo "Deploy of ${target:0:12} failed; rolling back to ${current:0:12}" >&2
  mkdir -p "$(dirname "$FAILED_FILE")"
  echo "$target" >"$FAILED_FILE"
  git reset --hard --quiet "$current"
  up "${current:0:12}"
  return 1
}

# On one line, so bash never reads past it from a file that git may have rewritten.
main "$@"; exit
