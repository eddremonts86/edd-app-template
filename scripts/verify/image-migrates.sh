#!/usr/bin/env bash
# Check that the production image migrates its database before it serves, and refuses to serve when a
# migration fails. Uses its own throwaway Postgres and network; publishes no port.
#
#   docker build --target prod -t edd-app-template:ci . && bash scripts/verify/image-migrates.sh edd-app-template:ci
set -euo pipefail

IMAGE=${1:?usage: image-migrates.sh <image>}
RUN="image-migrates-$$"
BAD=$(mktemp)
cleanup() {
  docker rm -f "$RUN-app" "$RUN-bad" "$RUN-db" >/dev/null 2>&1 || true
  docker network rm "$RUN" >/dev/null 2>&1 || true
  rm -f "$BAD"
}
trap cleanup EXIT
fail() { echo "FAIL: $1"; docker logs --tail 30 "$2" 2>&1 || true; exit 1; }

ENVS=(-e "DATABASE_URL=postgres://postgres:postgres@$RUN-db:5432/postgres" -e AUTH_MODE=local
  -e BETTER_AUTH_SECRET=throwaway-secret-for-this-check-only -e DB_CONFIG_SECRET=throwaway-secret-for-this-check-only
  -e APP_URL=http://localhost:2999 -e BETTER_AUTH_URL=http://localhost:2999)
psql() { docker exec "$RUN-db" psql -h 127.0.0.1 -U postgres -Atc "$1"; }
# No `grep -q` on the pipe: it closes early and pipefail then reports the match as a failure.
logged() { docker logs "$1" 2>&1 | grep "$2" >/dev/null; }
healthy() { docker exec "$RUN-app" node -e "fetch('http://127.0.0.1:2999/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; }
wait_healthy() { for _ in $(seq 1 40); do healthy && return; sleep 1; done; fail "the app never became healthy" "$RUN-app"; }

docker network create "$RUN" >/dev/null
docker run -d --name "$RUN-db" --network "$RUN" -e POSTGRES_PASSWORD=postgres postgres:19-alpine >/dev/null
for _ in $(seq 1 40); do psql 'select 1' >/dev/null 2>&1 && break; sleep 1; done

docker run -d --name "$RUN-app" --network "$RUN" "${ENVS[@]}" "$IMAGE" >/dev/null
wait_healthy
want=$(git ls-files 'drizzle/*.sql' 'src/modules/*/migrations/*.sql' | grep -vc '^drizzle/.*/')
got=$(psql 'select count(*) from __migrations')
[ "$got" = "$want" ] || fail "$got of $want migrations applied" "$RUN-app"
echo "ok: an empty database got all $want migrations before the app served"

docker restart "$RUN-app" >/dev/null
wait_healthy
logged "$RUN-app" 'Schema up to date' || fail "a second start did not find the schema up to date" "$RUN-app"
echo "ok: a second start changes nothing"

echo 'CREATE TABLE half_done (id int); --> statement-breakpoint
SELECT * FROM no_such_table;' >"$BAD"
chmod 644 "$BAD"
docker run -d --name "$RUN-bad" --network "$RUN" "${ENVS[@]}" -v "$BAD:/app/drizzle/9999_broken.sql:ro" "$IMAGE" >/dev/null
for _ in $(seq 1 30); do [ "$(docker inspect -f '{{.State.Running}}' "$RUN-bad")" = false ] && break; sleep 1; done
[ "$(docker inspect -f '{{.State.Running}} {{.State.ExitCode}}' "$RUN-bad")" = 'false 1' ] || fail "a failed migration did not stop the container" "$RUN-bad"
logged "$RUN-bad" 'no_such_table' || fail "it stopped for another reason" "$RUN-bad"
[ -z "$(psql "select to_regclass('half_done')")" ] || fail "the failed migration left half its changes" "$RUN-bad"
healthy || fail "the version already running stopped answering" "$RUN-app"
echo "ok: a failed migration stops the new container, rolls back, and the running one still answers"
