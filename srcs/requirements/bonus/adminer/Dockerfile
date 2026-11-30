FROM alpine:3.23

RUN apk update && apk upgrade && apk add --no-cache wget php85 php85-mysqli php85-session

RUN mkdir -p /app
WORKDIR /app

RUN mkdir -p /opt/tools/
COPY ./tools/entrypoint.sh /opt/tools

ENTRYPOINT [ "sh", "/opt/tools/entrypoint.sh" ]