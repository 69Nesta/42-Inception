#!/bin/sh
set -e

MAGENTA='\033[0;35m'
NC='\033[0m'

mkdir -p /run/mysqld
chown mysql:mysql /run/mysqld

rm -f /etc/my.cnf /etc/mysql/my.cnf
mkdir -p /etc/my.cnf.d
cat > /etc/my.cnf.d/docker.cnf << EOF
[mysqld]
bind-address=0.0.0.0
port=3306
datadir=/var/lib/mysql
socket=/run/mysqld/mysqld.sock
EOF

# Initialize mariadb
if [ ! -d /var/lib/mysql/mysql ]; then
    echo -e "${MAGENTA}[INFO]${NC} MariaDB initialization (1/2)..."
    mariadb-install-db --user=mysql --datadir=/var/lib/mysql
fi

# Initialize mysql database
if [ ! -f /var/lib/mysql/.initialized ]; then
    echo -e "${MAGENTA}[INFO]${NC} MariaDB initialization (2/2)..."
    : "${MARIADB_DATABASE:?missing}" "${MARIADB_USER:?missing}" \
      "${MARIADB_PASSWORD:?missing}" "${MARIADB_ROOT_PASSWORD:?missing}"

    mariadbd --user=mysql --datadir=/var/lib/mysql --skip-networking \
             --socket=/run/mysqld/mysqld.sock &
    pid=$!

    until mariadb-admin --socket=/run/mysqld/mysqld.sock ping --silent 2>/dev/null; do
        sleep 1
    done
    echo -e "${MAGENTA}[INFO]${NC} MariaDB database : '$MARIADB_DATABASE'"
    echo -e "${MAGENTA}[INFO]${NC} MariaDB user : '$MARIADB_USER'"

    if mariadb --socket=/run/mysqld/mysqld.sock -u root --skip-password -e "SELECT 1" >/dev/null 2>&1; then
        ROOT_AUTH="--skip-password"
    else
        ROOT_AUTH="-p$MARIADB_ROOT_PASSWORD"
    fi

    mariadb --socket=/run/mysqld/mysqld.sock -u root $ROOT_AUTH <<EOF
CREATE DATABASE IF NOT EXISTS \`$MARIADB_DATABASE\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$MARIADB_USER'@'%' IDENTIFIED BY '$MARIADB_PASSWORD';
CREATE USER IF NOT EXISTS '$MARIADB_USER'@'localhost' IDENTIFIED BY '$MARIADB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$MARIADB_DATABASE\`.* TO '$MARIADB_USER'@'%';
GRANT ALL PRIVILEGES ON \`$MARIADB_DATABASE\`.* TO '$MARIADB_USER'@'localhost';
CREATE USER IF NOT EXISTS 'root'@'%' IDENTIFIED BY '$MARIADB_ROOT_PASSWORD';
GRANT ALL PRIVILEGES ON *.* TO 'root'@'%' WITH GRANT OPTION;
ALTER USER 'root'@'localhost' IDENTIFIED BY '$MARIADB_ROOT_PASSWORD';
FLUSH PRIVILEGES;
EOF

    touch /var/lib/mysql/.initialized
    echo -e "${MAGENTA}[INFO]${NC} MariaDB initialization done."

    mariadb-admin --socket=/run/mysqld/mysqld.sock -u root -p"$MARIADB_ROOT_PASSWORD" shutdown
    wait "$pid" || true
fi

echo -e "${MAGENTA}[INFO]${NC} MariaDB starting..."
exec mariadbd --user=mysql --datadir=/var/lib/mysql --bind-address=0.0.0.0 --port=3306
