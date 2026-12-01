FROM alpine:3.23

RUN apk update && apk upgrade && apk --no-cache add mariadb mariadb-client

RUN mkdir -p /opt/tools
COPY tools/entrypoint.sh /opt/tools/
RUN chmod +x /opt/tools/entrypoint.sh

EXPOSE 3306
ENTRYPOINT [ "sh", "/opt/tools/entrypoint.sh" ]
