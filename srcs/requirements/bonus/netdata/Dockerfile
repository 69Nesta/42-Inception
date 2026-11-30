FROM alpine:3.23

RUN	apk update && apk upgrade && apk add --no-cache	\
    openssl \
    netdata	\
    curl \
    vim

RUN mkdir -p /opt/tools/
COPY ./tools/entrypoint.sh /opt/tools/
RUN chmod +x /opt/tools/entrypoint.sh

ENTRYPOINT ["sh", "/opt/tools/entrypoint.sh"]
