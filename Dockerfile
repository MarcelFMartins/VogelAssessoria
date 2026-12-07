# Vogel Assessoria — site institucional + Trabalhe Conosco + Painel RH
# Um único container Node serve o site estático e a API.
FROM node:22-slim

ENV NODE_ENV=production \
    PORT=3000 \
    PUBLIC_DIR=/app

WORKDIR /app

# Dependências do servidor (camada cacheável)
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force

# Código do servidor e arquivos públicos
COPY server/src ./server/src
COPY index.html trabalhe-conosco.html ./
COPY css ./css
COPY js ./js
COPY assets ./assets
COPY admin ./admin

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/src/index.js"]
