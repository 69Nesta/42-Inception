FROM alpine:3.23

RUN apk update && apk upgrade && apk add --no-cache redis

RUN mkdir -p /etc
COPY ./conf/redis.conf /etc

EXPOSE 6379
ENTRYPOINT [ "redis-server", "/etc/redis.conf" ]
