FROM alpine:3.23

RUN	apk update && apk upgrade && apk add --no-cache	\
    openssl \
    netdata

ENTRYPOINT [ "exec", "netdata", "-D", "-u", "netdata" ]
