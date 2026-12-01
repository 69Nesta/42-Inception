*This project has been created as part of the 42 curriculum by rpetit.*

# Inception

## Description

Inception is a system administration project from the 42 curriculum. The goal is to
build a small, self-hosted web infrastructure with **Docker Compose**, inside a virtual
machine, where every service runs in its own container built from a hand-written
Dockerfile (no ready-made images from Docker Hub, only the `alpine` base image).

The mandatory stack serves a WordPress website over HTTPS:

```mermaid
flowchart TB
    user(["Browser / client<br/>rpetit.42.fr → 127.0.0.1"])

    subgraph frontend["inception_frontend"]
        nginx["nginx<br/>TLSv1.2 / TLSv1.3"]
        wordpress["wordpress<br/>php-fpm"]
        site["static-website"]
    end

    subgraph backend["inception_backend"]
        mariadb["mariadb"]
        redis["redis"]
        proftpd["proftpd"]
        adminer["adminer"]
    end

    subgraph monitoring["inception_monitoring"]
        netdata["netdata"]
    end

    db_volume[("db_volume<br/>/home/rpetit/data/db_volume")]
    web_volume[("web_volume<br/>/home/rpetit/data/web_volume")]

    user -- ":443" --> nginx
    user -. ":80 → 301 to HTTPS" .-> nginx
    user -. ":21, :50000-50100" .-> proftpd
    user -. ":8000" .-> adminer
    user -. ":19999" .-> netdata

    nginx -- "FastCGI :9000" --> wordpress
    nginx -- "HTTP :8080" --> site
    wordpress -- ":3306" --> mariadb
    wordpress -- ":6379" --> redis
    adminer -- ":3306" --> mariadb

    mariadb --- db_volume
    wordpress --- web_volume
    nginx --- web_volume
    proftpd --- web_volume
```

Solid arrows are the mandatory flow; dotted arrows are the ports opened for bonus services.
`wordpress` is attached to both `inception_frontend` and `inception_backend`.

### Services

| Service          | Part      | Role                                                                 | Exposed on host        |
|------------------|-----------|----------------------------------------------------------------------|------------------------|
| `nginx`          | mandatory | Only HTTPS entrypoint, TLSv1.2/1.3, reverse proxy to php-fpm and the static site | `443` (+ `80`, redirect only, bonus) |
| `wordpress`      | mandatory | WordPress + php-fpm 8.5, installed and configured with WP-CLI        | –                      |
| `mariadb`        | mandatory | MariaDB database for WordPress                                       | –                      |
| `redis`          | bonus     | Object cache for WordPress (`redis-cache` plugin)                    | –                      |
| `proftpd`        | bonus     | FTP server pointing to the WordPress files volume                    | `21`, `50000-50100`    |
| `static-website` | bonus     | Static site (React + Vite, no PHP) served at `inception.42.fr`       | via nginx              |
| `adminer`        | bonus     | Web UI to manage the MariaDB database                                | `8000`                 |
| `netdata`        | bonus     | Real-time monitoring of the host and containers (service of choice), isolated in its own network | `19999`                |

## Instructions

### Prerequisites

- A Linux virtual machine with Docker Engine and the Docker Compose plugin
- `make`
- The domain names pointing to the local machine, in `/etc/hosts`:

  ```
  127.0.0.1   rpetit.42.fr inception.42.fr
  ```

### Configuration

All credentials and settings are read from `srcs/.env`, which is **not** tracked by git.
Create it from the template and fill in every empty value:

```sh
cp srcs/.env.example srcs/.env
$EDITOR srcs/.env
```

Strong values can be generated with `openssl rand -base64 24`. The WordPress administrator
username must not contain `admin` / `administrator`.

### Build and run

| Command         | Effect                                                                |
|-----------------|-----------------------------------------------------------------------|
| `make`/`make up`| Create the data folders and (re)build the images and start the stack in the background |
| `make build`    | Rebuild every image without cache                                     |
| `make start`    | Start already-created containers                                      |
| `make down`     | Stop and remove containers and networks                               |
| `make re`       | `down` + `build` + `up`                                               |
| `make boom`     | `down` and remove the built images                                    |
| `make nuke`     | `boom` + `docker system prune -af`                                    |
| `make erase`    | `nuke` + delete the persistent data in `/home/rpetit/data`            |

Extra arguments can be forwarded to Docker Compose with `ARGS`, for example
`make up ARGS=--force-recreate` to recreate every container.

### Access

| What                 | URL / command                                   |
|----------------------|-------------------------------------------------|
| WordPress            | https://rpetit.42.fr                            |
| WordPress admin      | https://rpetit.42.fr/wp-admin                   |
| Static website       | https://inception.42.fr                         |
| Adminer              | http://localhost:8000 (server: `database`)      |
| Netdata              | http://localhost:19999                          |
| FTP                  | `lftp -u <FTP_USER>,<FTP_PASSWORD> localhost`   |

The TLS certificate is self-signed, so the browser will show a warning on first visit.

## Project description

### Use of Docker and sources

Each directory in `srcs/requirements/` contains the Dockerfile of one service, plus its
configuration files (`conf/`) and its startup script (`tools/`). The Makefile calls
`docker compose -f srcs/compose.yaml`, which builds every image from those Dockerfiles and
wires them together with networks and volumes.

```
.
├── Makefile
└── srcs
    ├── compose.yaml
    ├── .env.example
    └── requirements
        ├── mariadb/    Dockerfile, tools/entrypoint.sh
        ├── nginx/      Dockerfile, conf/{nginx,mandatory,static}.conf
        ├── wordpress/  Dockerfile, tools/entrypoint.sh
        └── bonus/
            ├── adminer/   Dockerfile
            ├── ftp/       Dockerfile, conf/proftpd.conf, tools/entrypoint.sh
            ├── netdata/   Dockerfile
            ├── redis/     Dockerfile, conf/redis.conf
            └── site/      Dockerfile, src/ (React + Vite app)
```

### Main design choices

- **Base image**: `alpine:3.23` for every service — small images and fast builds.
- **Foreground processes as PID 1**: every container ends with `exec` on its daemon in
  foreground mode (`nginx -g 'daemon off;'`, `php-fpm85 -F`, `mariadbd`, `proftpd -n`,
  `redis-server` with `daemonize no`). No `tail -f`, `sleep infinity` or `while true`.
  This way Docker signals (`SIGTERM` on `docker stop`) reach the real process.
- **Idempotent entrypoints**: the MariaDB and WordPress scripts only initialise on the
  first start (marker files `.initialized` / `.downloaded`, `wp core is-installed`), so
  restarting a container never overwrites existing data.
- **Healthchecks and `depends_on: condition: service_healthy`**: nginx waits for
  WordPress, which waits for MariaDB and Redis, so services start in the right order.
- **Two networks**: `inception_frontend` (nginx, wordpress, static site) and
  `inception_backend` (wordpress, mariadb, redis, proftpd, adminer). nginx cannot reach the
  database directly. Netdata is alone in `inception_monitoring`: it reads its metrics
  from the host (`/proc`, `/sys`, Docker socket) and does not need to reach the other
  containers.
- **Restart policy**: `restart: unless-stopped` so containers come back after a crash.
- **HTTP → HTTPS redirect (bonus)**: nginx also listens on port `80`, but only to answer
  `301` to `https://`. No content is ever served over plain HTTP: `443` remains the only
  real entrypoint, and the bonus part allows opening extra ports.
- **TLS**: a self-signed certificate is generated at build time with `openssl`; nginx only
  accepts `TLSv1.2` and `TLSv1.3`.
- **WP-CLI** is used to download, configure and install WordPress, create the two users,
  a default post, and enable the Redis object cache.

### Virtual Machines vs Docker

A **virtual machine** emulates a full computer: it runs its own kernel on top of a
hypervisor, which gives strong isolation but costs gigabytes of disk, a full boot and
dedicated RAM. A **Docker container** is just an isolated process on the host kernel
(namespaces + cgroups): it starts in milliseconds, weighs a few megabytes and shares the
kernel with the host. In this project both are used: the VM provides a clean, reproducible
host system, and Docker isolates each service inside it.

### Secrets vs Environment Variables

**Environment variables** are simple to use and are passed to the container at startup,
but they are visible through `docker inspect`, in `/proc/<pid>/environ`, and can leak in
logs or child processes. **Docker secrets** are mounted as files in `/run/secrets/`
(in-memory tmpfs), readable only from inside the container that requests them, and they
never appear in the image or in `docker inspect`. Secrets are the better choice for
passwords; environment variables suit non-sensitive configuration (domain name, database
name, ports). In this project, configuration and credentials are stored in `srcs/.env`,
which is ignored by git.

### Docker Network vs Host Network

With `network: host`, a container shares the host's network stack: no isolation, every
port it opens is opened on the host, and port conflicts are possible. A **user-defined
bridge network** gives containers a private network with built-in DNS (containers reach
each other by service name, e.g. `wordpress:9000`, `database:3306`) while only ports
explicitly published with `ports:` are reachable from outside. This project uses two
bridge networks so that only nginx (and the bonus tools) are exposed.

### Docker Volumes vs Bind Mounts

A **bind mount** maps an arbitrary host path into a container; it depends on the host's
directory layout and is not managed by Docker. A **named volume** is created and managed by
Docker (`docker volume ls/inspect/rm`), declared in `compose.yaml`, and can be shared
between services by name. Here `db_volume` and `web_volume` are named volumes using the
`local` driver with `driver_opts` so that their data is stored in
`/home/rpetit/data/{db_volume,web_volume}` on the host, as required by the subject.

## Resources

### Documentation and articles

- Docker — [Dockerfile reference](https://docs.docker.com/reference/dockerfile/),
  [Volumes](https://docs.docker.com/engine/storage/volumes/),
  [Compose volumes `driver_opts`](https://docs.docker.com/reference/compose-file/volumes/#driver_opts),
  [Environment variables in Compose](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/)
- [Docker Compose best practices](https://blog.devgenius.io/docker-compose-best-practices-552b4d3cc927)
- [Docker health checks](https://dev.to/idsulik/a-beginners-guide-to-docker-health-checks-and-container-monitoring-3kh6)
- NGINX — [Reverse proxy](https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/),
  [Grafikart: NGINX](https://grafikart.fr/tutoriels/nginx-692),
  [Grafikart: PHP-FPM + NGINX](https://grafikart.fr/tutoriels/php-fpm-nginx-693),
  [`include` directive](https://www.baeldung.com/linux/nginx-configuration-include-directive)
- MariaDB — [Alpine wiki](https://wiki.alpinelinux.org/wiki/MariaDB),
  [Linuxtricks: MariaDB on Alpine](https://linuxtricks.fr/wiki/alpine-linux-installer-et-configurer-un-serveur-de-base-de-donnees-mariadb)
- WordPress — [WP-CLI commands](https://developer.wordpress.org/cli/commands/),
  [Installing WordPress on NGINX](https://www.ionos.fr/digitalguide/hebergement/blogs/installer-wordpress-sur-nginx/)
- Bonus — [ProFTPD (Alpine)](https://pkgs.alpinelinux.org/package/edge/community/x86/proftpd),
  [Adminer](https://www.adminer.org/),
  [PHP built-in web server](https://www.php.net/manual/en/features.commandline.webserver.php),
  [Dockerizing a Vite React app](https://medium.com/@pvasu3658/guide-to-dockerizing-and-deploying-your-vite-react-app-8ed6eaca002e),
  [`serve`](https://www.npmjs.com/package/serve),
  [Netdata (Alpine)](https://pkgs.alpinelinux.org/package/v3.18/community/x86/netdata)

More links are listed in [LINKS.md](LINKS.md).

### Use of AI

Claude (Anthropic) was used as an assistant during this project:

- **Docker / Compose**: explaining concepts (PID 1, healthchecks, named volumes with
  `driver_opts`) and reviewing the Dockerfiles and `compose.yaml`.
- **MariaDB**: help writing and debugging the first-run initialisation in
  `mariadb/tools/entrypoint.sh`.
- **Static website (bonus)**: generating the React/Vite showcase site in
  `bonus/site/src`.
- **Netdata (bonus)**: understanding how to run Netdata in a container and which host
  paths it needs.
- **Documentation**: drafting this README.

All generated content was read, tested and adapted before being kept in the project.
