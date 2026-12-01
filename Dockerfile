# cartoon-render-worker
# Remotion (three.js / WebGL) render worker for the cartoon-shorts app.
# Chrome Headless Shell and the Remotion compositor are baked in at build time:
# the container needs no network at runtime.
FROM node:22-bookworm

ENV DEBIAN_FRONTEND=noninteractive

# ffmpeg + the shared libraries Chromium (headless shell) and SwiftShader need.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg ca-certificates fonts-liberation \
      libnss3 libnspr4 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 \
      libcups2 libdrm2 libgbm1 libasound2 libx11-6 libxcb1 libxcomposite1 \
      libxdamage1 libxext6 libxfixes3 libxrandr2 libxkbcommon0 libxshmfence1 \
      libglib2.0-0 libexpat1 libpango-1.0-0 libcairo2 libxss1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/projects/fabula

# deps first: layer cache survives src edits
COPY app/package.json app/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY app/tsconfig.json ./
COPY app/src ./src
COPY app/public ./public
COPY app/scripts ./scripts
COPY app/README.md ./README.md
COPY app/audio ./audio

# the worker addresses this app by project name 'fabula'; keep 'bridge' working for old jobs,
# and 'emojihearts' / 'emojimal' / 'emojidic' / 'emojinegro' / 'emojirona' / 'emojiarm'
# (same app, different compositions) as aliases
RUN ln -s /opt/projects/fabula /opt/projects/bridge \
 && ln -s /opt/projects/fabula /opt/projects/emojihearts \
 && ln -s /opt/projects/fabula /opt/projects/emojimal \
 && ln -s /opt/projects/fabula /opt/projects/emojidic \
 && ln -s /opt/projects/fabula /opt/projects/emojinegro \
 && ln -s /opt/projects/fabula /opt/projects/emojirona \
 && ln -s /opt/projects/fabula /opt/projects/emojiarm \
 && ln -s /opt/projects/fabula /opt/projects/emojidaily

# Bake the matching Chrome Headless Shell into the image (runtime has no network).
# Remotion picks its download dir from the *cwd*: run the ensure step from /opt/worker,
# which is also the runtime cwd, so the browser is found locally with zero network.
RUN mkdir -p /opt/worker
WORKDIR /opt/worker
RUN node -e "const { ensureBrowser } = require('/opt/projects/fabula/node_modules/@remotion/renderer'); ensureBrowser({ logLevel: 'info' }).then((b) => { require('fs').writeFileSync('/opt/worker/chrome-path.txt', b.path); console.log('browser ready:', b.path); })"

COPY server.mjs /opt/worker/server.mjs

ENV NODE_ENV=production \
    PORT=8788 \
    HOST=0.0.0.0 \
    DATA_DIR=/data/tmp \
    TEMP=/data/tmp/tmp \
    TMP=/data/tmp/tmp \
    TMPDIR=/data/tmp/tmp \
    PROJECTS_ROOT=/opt/projects \
    APP_DIR=/opt/projects/fabula \
    REMOTION_GL=swangle \
    RENDER_CONCURRENCY=1 \
    RENDER_QUEUE_CONCURRENCY=1

RUN mkdir -p /data/tmp/tmp /data/tmp/out /data/tmp/bundles /data/tmp/work

WORKDIR /opt/worker
EXPOSE 8788
CMD ["node", "/opt/worker/server.mjs"]
