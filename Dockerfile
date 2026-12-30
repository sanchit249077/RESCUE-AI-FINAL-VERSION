FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY public ./public
COPY *.jsx *.js *.css index.html ./
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production DATA_FILE=/storage/data/rescueai.json UPLOAD_DIR=/storage/uploads
RUN mkdir /storage && chown node:node /storage
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY index.js backup.js delivery.js departments.js models.js hazardFeeds.js validation.js package.json ./
USER node
VOLUME /storage
EXPOSE 4000
CMD ["node","index.js"]
