# Upgrading the production database from Postgres 18 to 19

For a deployment that runs `docker-compose.prod.yml` with data in the `db_data` volume. A new image
tag does not convert data: it is dumped with 18 and restored into 19. Do all of this **before**
merging the change that moves the compose file to Postgres 19.

If you merge first, nothing is lost: Postgres 19 finds the 18 data and refuses to start, so the deploy
fails. Revert the merge, deploy again, and follow these steps.

That refusal depends on the Alpine image. The Debian one (`postgres:19`, `19-trixie`) runs as another
user, does not see the 18 data and starts an empty database beside it. Keep the `-alpine` tag.

This template's own Coolify resource builds from the `Dockerfile` and uses a separate database
resource, so this compose file does not run there. Check what your deployment uses first.

**Downtime:** from step 1 until step 6. **Needs:** a shell on the server, and free disk for one copy of
the volume and one SQL dump.

## 0. Name things

Container and volume names differ per deployment (Coolify adds its own prefixes). Look them up:

```bash
docker ps --format '{{.Names}}\t{{.Image}}'
docker volume ls --format '{{.Name}}' | grep db_data
```

```bash
export APP=edd-app-template        # the app container
export DB=edd-app-template-db      # the database container
export VOL=myproject_db_data       # the database volume
export PGUSER_=$(docker exec $DB printenv POSTGRES_USER)
export PGDB_=$(docker exec $DB printenv POSTGRES_DB)
export PGPASS_=$(docker exec $DB printenv POSTGRES_PASSWORD)
```

Save this count script; it is how you compare before and after.

```bash
cat > counts.sql <<'SQL'
select table_schema || '.' || table_name || ' ' ||
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text
from information_schema.tables
where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema')
order by 1;
SQL
```

## 1. Stop writes

```bash
docker stop $APP
```

## 2. Dump with 18, and check the dump

```bash
docker exec -i $DB psql -U "$PGUSER_" -d "$PGDB_" -tA < counts.sql > counts-18.txt
docker exec $DB pg_dumpall -U "$PGUSER_" > pg18-dump.sql
tail -n 5 pg18-dump.sql | grep 'cluster dump complete'   # must print a line; stop here if not
```

Copy `pg18-dump.sql` off the server. It holds password hashes: treat it as a secret.

## 3. Copy the volume

```bash
docker stop $DB
docker volume create ${VOL}_pg18_backup
docker run --rm -v $VOL:/from:ro -v ${VOL}_pg18_backup:/to alpine cp -a /from/. /to/
docker run --rm -v ${VOL}_pg18_backup:/b:ro alpine cat /b/18/docker/PG_VERSION   # must print 18
```

## 4. Empty the data volume

Irreversible for this volume. Continue only if steps 2 and 3 printed what they should: from here the
old data exists in `${VOL}_pg18_backup` and in `pg18-dump.sql`.

```bash
docker run --rm -v $VOL:/v alpine find /v -mindepth 1 -delete
```

## 5. Restore into 19

```bash
docker run -d --name pg19-restore -e POSTGRES_USER="$PGUSER_" -e POSTGRES_PASSWORD="$PGPASS_" \
  -v $VOL:/var/lib/postgresql postgres:19-alpine
until docker exec pg19-restore pg_isready -h 127.0.0.1 -U "$PGUSER_"; do sleep 2; done
docker exec -i pg19-restore psql -U "$PGUSER_" -d postgres < pg18-dump.sql > restore.log 2>&1
grep ERROR restore.log
```

The only acceptable errors are `role "…" already exists` and `database "…" already exists`, for the
user and database the container creates itself. Anything else: go to [Rollback](#rollback).

```bash
docker exec pg19-restore vacuumdb -U "$PGUSER_" --all --analyze-in-stages
docker exec -i pg19-restore psql -U "$PGUSER_" -d "$PGDB_" -tA < counts.sql > counts-19.txt
diff counts-18.txt counts-19.txt   # must print nothing
docker rm -f pg19-restore
```

## 6. Deploy

Merge the change and deploy. The database starts on the restored data, the migrator applies what is
new, and the app comes back. Check the app's sign-in and a dashboard list.

## Rollback

Until the app has taken writes on 19, going back loses nothing.

```bash
docker rm -f pg19-restore 2>/dev/null
docker stop $APP $DB
docker run --rm -v $VOL:/v alpine find /v -mindepth 1 -delete
docker run --rm -v ${VOL}_pg18_backup:/from:ro -v $VOL:/to alpine cp -a /from/. /to/
```

Then revert the merge and deploy. Writes made on 19 are not in the backup: dump them first if you need
them.

Keep the backup volume and the dump until you have run on 19 long enough to trust it.
