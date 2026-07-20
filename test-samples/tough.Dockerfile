FROM node

ARG BUILD_ENV=production
ARG NPM_TOKEN=npm_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8

LABEL maintainer="devops@example.com"

COPY . .

RUN echo "//registry.npmjs.org/:_authToken=${NPM_TOKEN}" > .npmrc
RUN npm install
RUN npm run build
RUN npm prune --production
RUN rm -rf /tmp/*
RUN chmod -R 777 /usr/src/app

COPY node_modules ./node_modules

EXPOSE 3000

USER root

ENTRYPOINT node server.js
