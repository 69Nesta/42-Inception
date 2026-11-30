FROM alpine:3.23

RUN apk update && apk upgrade && apk add --no-cache wget php85 php85-mysqli php85-session

RUN mkdir -p /adminer
WORKDIR /adminer

RUN wget -O index.php https://github.com/vrana/adminer/releases/download/v6.3.1/adminer-6.3.1-mysql-en.php

ENTRYPOINT [ "php85", "-S", "0.0.0.0:8000", "-t", "/adminer" ]