FROM alpine:3.23

# Install curl & bash for nvm install
RUN apk update && apk upgrade && apk --no-cache add curl bash

# Install nvm to install node & npm
SHELL [ "/bin/bash", "-c" ]
ENV NVM_DIR=/root/.nvm
RUN curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.6/install.sh | bash
RUN . "$NVM_DIR/nvm.sh" && nvm install 26 && nvm alias default 26
RUN node -v
RUN npm -v
ENV PATH="$NVM_DIR/versions/node/v26.0.0/bin:$PATH"

# Make working dir
RUN mkdir -p /app
WORKDIR /app

# Install node modules
COPY src/package*.json ./
RUN npm install

# Copy the app
COPY src .
RUN npm run build

# Run it
EXPOSE 8000
ENTRYPOINT [ "npx", "serve" ]

