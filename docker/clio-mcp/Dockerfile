FROM node:22-trixie-slim
ENV NODE_ENV=production
WORKDIR /app
COPY docker/clio-mcp/package.json docker/clio-mcp/package-lock.json docker/clio-mcp/.npmrc ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY docker/clio-mcp/server.mjs docker/clio-mcp/main.mjs ./
USER node
EXPOSE 3020
HEALTHCHECK --interval=10s --timeout=3s --retries=6 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3020/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "main.mjs"]
