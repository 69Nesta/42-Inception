FROM alpine:3.23

# Install curl & bash for nvm install
RUN apk update && apk upgrade && apk add --no-cache nodejs npm wget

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
EXPOSE 8080
ENTRYPOINT [ "npx", "serve", "-s", "dist", "-p", "8080" ]
