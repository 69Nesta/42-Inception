# Developer documentation

This document explains how to set up, build, run and maintain the Inception stack.
For day-to-day usage, see [USER_DOC.md](USER_DOC.md).

## Set up the environment from scratch

### Prerequisites

- A Linux virtual machine (the project must run in a VM). The `make kvm` and `make ssh`
  targets start and connect to the QEMU/KVM image used during development.
- Docker Engine and the Docker Compose plugin (`docker compose version`)
- `make`
- Write access to `/home/rpetit/data` (persistent data location)

### Domain names

Add the project domains to `/etc/hosts`:

```
127.0.0.1   rpetit.42.fr inception.42.fr
```

### Configuration files and secrets

The stack reads all its configuration and credentials from **`srcs/.env`**, which is
ignored by git. Create it from the template:

```sh
cp srcs/.env.example srcs/.env
```

Then fill in every empty value. Strong passwords can be generated with
`openssl rand -base64 24`.

| Group      | Variables                                                                     |
|------------|-------------------------------------------------------------------------------|
| Database   | `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `DB_HOST`            |
| WordPress  | `WORDPRESS_SITE_URL`, `WORDPRESS_SITE_TITLE`                                  |
| Admin user | `WORDPRESS_ADMIN_USER`, `WORDPRESS_ADMIN_EMAIL`, `WORDPRESS_ADMIN_PASSWORD`   |
| Second user| `WORDPRESS_USER`, `WORDPRESS_EMAIL`, `WORDPRESS_PASSWORD`                     |
| First post | `WORDPRESS_DEFAULT_POST_TITLE`, `_CONTENT`, `_STATUS`, `_AUTHOR`              |
| Redis      | `WORDPRESS_REDIS_HOST`, `_PORT`, `_DATABASE`, `_PREFIX`, `_TIMEOUT`, `_READ_TIMEOUT` |
| FTP        | `FTP_USER`, `FTP_PASSWORD`                                                    |

Rules:

- The administrator username must not contain `admin` or `administrator`.
- Every variable is marked as required in `compose.yaml` (`${VAR:?...}`): Compose refuses
  to start and names the missing variable if one is empty.
- Never put a password in a Dockerfile or commit `srcs/.env`.

The data directory is set by `DATA_DIR` in the `Makefile` (`/home/rpetit`) and exported
to Docker Compose. When calling `docker compose` directly instead of `make`, export it
first: `export DATA_DIR=/home/rpetit`.

## Build and launch the project

The `Makefile` wraps Docker Compose with `srcs/compose.yaml`:

| Target        | Command run                                              | Effect                                         |
|---------------|----------------------------------------------------------|------------------------------------------------|
| `make` / `up` | `mkdir -p` data dirs + `docker compose up -d --build`    | Build the images and start everything          |
| `make build`  | `docker compose build --no-cache`                        | Rebuild every image from scratch               |
| `make start`  | `docker compose start`                                   | Start existing containers                      |
| `make down`   | `docker compose down`                                    | Stop and remove containers and networks        |
| `make re`     | `down` + `build` + `up`                                  | Full rebuild and restart                       |
| `make boom`   | `down` + `docker compose down --rmi all`                 | Also remove the built images                   |
| `make nuke`   | `boom` + `docker system prune -af`                       | Clean every unused Docker object on the machine|
| `make erase`  | `nuke` + `rm -rf` data dirs                              | **Delete all persistent data**                 |
| `make compose ARGS="..."` | `docker compose <ARGS>`                      | Run any Compose command, e.g. `ARGS="ps"`      |

`ARGS` can be passed to most targets to forward extra options, e.g.
`make up ARGS=--force-recreate` or `make build ARGS=wordpress` to rebuild one service.

### Startup order

Healthchecks and `depends_on: condition: service_healthy` enforce the order:

```
mariadb, redis  →  wordpress  →  nginx  ←  static-website
```

On first start:

1. **mariadb** (`tools/entrypoint.sh`) initialises the data directory, creates the
   database and users, then writes `/var/lib/mysql/.initialized`.
2. **wordpress** (`tools/entrypoint.sh`) uses WP-CLI to download WordPress, create
   `wp-config.php`, install the site, create the second user and the first post, and
   enable the Redis object cache. Each step is skipped if already done.
3. **nginx** starts once WordPress and the static site are healthy.

## Manage containers and volumes

### Containers

```sh
docker ps                                  # running containers and health
make compose ARGS="ps"                     # same, scoped to the project
docker logs -f <container>                 # follow logs
docker exec -it <container> sh             # open a shell inside a container
make build ARGS=<service> && make up       # rebuild and restart one service
docker inspect --format '{{json .State.Health}}' <container>   # healthcheck details
```

Useful commands inside containers:

```sh
docker exec -it mariadb mariadb -u root -p             # MariaDB shell
docker exec -it wordpress wp user list                 # WP-CLI
docker exec -it wordpress wp redis status              # Redis cache status
docker exec -it redis redis-cli monitor                # watch cache traffic
docker exec nginx nginx -t                             # check nginx config
```

### Networks

```sh
docker network ls
docker network inspect inception_backend
```

Networks have an explicit `name:` in `compose.yaml`, so they are not prefixed with the
Compose project name.

| Network                | Members                                          |
|------------------------|--------------------------------------------------|
| `inception_frontend`   | nginx, wordpress, static-website                 |
| `inception_backend`    | wordpress, mariadb, redis, proftpd, adminer      |
| `inception_monitoring` | netdata                                          |

### Volumes

```sh
docker volume ls
docker volume inspect srcs_db_volume
```

Volumes have no explicit `name:`, so Docker prefixes them with the Compose project name
(`srcs`, the folder of `compose.yaml`): `srcs_db_volume` and `srcs_web_volume`.

`make down` keeps the volumes. To reset the data, use `make erase` (destructive).

## Where the data is stored and how it persists

The project uses two Docker **named volumes**, declared in `srcs/compose.yaml` with the
`local` driver and `driver_opts` so their content lives in a fixed host directory:

| Volume       | Mounted in                                                  | Host path                        | Content                  |
|--------------|-------------------------------------------------------------|----------------------------------|--------------------------|
| `db_volume`  | `mariadb:/var/lib/mysql`                                    | `/home/rpetit/data/db_volume`    | MariaDB database files   |
| `web_volume` | `wordpress:/var/www/html`, `nginx` (read-only), `proftpd:/srv/ftp` | `/home/rpetit/data/web_volume` | WordPress files, uploads, plugins |

Persistence:

- Data survives `make down`, `make re`, container crashes and VM reboots, because it is
  written to `/home/rpetit/data` on the host.
- Removing the Docker volume objects (`docker volume rm`) does **not** delete the files
  in `/home/rpetit/data`; only `make erase` (or a manual `rm -rf`) does.
- The entrypoints detect existing data (`.initialized`, `.downloaded`,
  `wp core is-installed`), so a restart never re-initialises or overwrites it.

## Project layout

```
.
├── Makefile
├── README.md / USER_DOC.md / DEV_DOC.md
└── srcs
    ├── compose.yaml
    ├── .env.example
    └── requirements
        ├── mariadb/    Dockerfile, tools/entrypoint.sh
        ├── nginx/      Dockerfile, conf/{nginx,mandatory,static,redirect}.conf
        ├── wordpress/  Dockerfile, tools/entrypoint.sh
        └── bonus/
            ├── adminer/   Dockerfile
            ├── ftp/       Dockerfile, conf/proftpd.conf, tools/entrypoint.sh
            ├── netdata/   Dockerfile
            ├── redis/     Dockerfile, conf/redis.conf
            └── site/      Dockerfile, src/ (React + Vite app)
```

Every image is built from `alpine:3.23` and tagged `<service>:inception`.
