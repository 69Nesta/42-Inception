# User documentation

This document explains how to use the Inception stack as an end user or administrator.
For setup from scratch and internals, see [DEV_DOC.md](DEV_DOC.md).

## Services provided

| Service          | What it does                                                   | Where                          |
|------------------|----------------------------------------------------------------|--------------------------------|
| `nginx`          | HTTPS web server, the entrypoint of the stack                  | https://rpetit.42.fr           |
| `wordpress`      | The WordPress website (PHP-FPM)                                | through nginx                  |
| `mariadb`        | Database storing the WordPress content                         | internal only                  |
| `redis`          | Cache that speeds up WordPress                                 | internal only                  |
| `proftpd`        | FTP access to the WordPress files                              | `ftp://localhost:21`           |
| `static-website` | Static showcase website                                        | https://inception.42.fr        |
| `adminer`        | Web interface to browse and manage the database                | http://localhost:8000          |
| `netdata`        | Live monitoring of the machine and containers                  | http://localhost:19999         |

Plain HTTP requests on port `80` are automatically redirected to HTTPS.

## Start and stop the project

All commands are run from the root of the repository.

| Action                                     | Command      |
|--------------------------------------------|--------------|
| Start the whole stack (in the background)  | `make`       |
| Stop the stack (data is kept)              | `make down`  |
| Restart from a clean build (data is kept)  | `make re`    |
| Start containers that were already created | `make start` |

> ⚠️ `make erase` deletes the website and database data for good. Do not use it
> unless you want to start over.

## Access the website and the administration panel

1. Make sure the domain names point to your machine. `/etc/hosts` must contain:

   ```
   127.0.0.1   rpetit.42.fr inception.42.fr
   ```

2. Open **https://rpetit.42.fr** in a browser. The certificate is self-signed, so the
   browser shows a security warning the first time: accept it to continue.

3. The WordPress administration panel is at **https://rpetit.42.fr/wp-admin**.
   Log in with the administrator account (`WORDPRESS_ADMIN_USER` /
   `WORDPRESS_ADMIN_PASSWORD`).

Other interfaces:

- **Adminer** (database): http://localhost:8000 — system `MySQL`, server `database`,
  user `DB_USER` (or `root`), password `DB_PASSWORD` (or `DB_ROOT_PASSWORD`),
  database `DB_NAME`.
- **Netdata** (monitoring): http://localhost:19999
- **FTP** (website files): `lftp -u <FTP_USER>,<FTP_PASSWORD> localhost`, or any FTP
  client on port `21` in passive mode.

## Locate and manage credentials

All credentials are stored in a single file: **`srcs/.env`**. It is never committed to git
(it is listed in `.gitignore`). A template with every expected variable is available in
`srcs/.env.example`.

| Credential                     | Variables                                               |
|--------------------------------|---------------------------------------------------------|
| WordPress administrator        | `WORDPRESS_ADMIN_USER`, `WORDPRESS_ADMIN_PASSWORD`      |
| WordPress second user          | `WORDPRESS_USER`, `WORDPRESS_PASSWORD`                  |
| Database user                  | `DB_USER`, `DB_PASSWORD`                                |
| Database root                  | `DB_ROOT_PASSWORD`                                      |
| FTP account                    | `FTP_USER`, `FTP_PASSWORD`                              |

To change a credential:

- **FTP password**: edit `srcs/.env`, then `make re`. It is applied at every start.
- **WordPress and database accounts**: they are only created on the very first start.
  Changing `srcs/.env` afterwards has no effect on existing data. Change the password from
  the WordPress admin panel (*Users → Profile*) or from Adminer, then update `srcs/.env`
  so it stays in sync.

## Check that the services are running correctly

1. List the containers and their health status:

   ```sh
   docker ps
   ```

   Every container should be `Up`, and the ones with a healthcheck should show
   `(healthy)`: `nginx`, `mariadb`, `wordpress`, `redis`, `static-website`, `adminer`.

2. Read the logs of a service if something looks wrong:

   ```sh
   docker logs wordpress
   docker logs -f mariadb      # follow live
   ```

3. Quick functional checks:

   ```sh
   curl -kI https://rpetit.42.fr        # expect HTTP/1.1 200 (or 30x)
   curl -I  http://rpetit.42.fr         # expect 301 to https://
   docker exec redis redis-cli ping     # expect PONG
   ```

4. Open http://localhost:19999 (Netdata) to watch CPU, memory and network usage of
   each container in real time.
