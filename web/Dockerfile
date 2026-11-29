# syntax=docker/dockerfile:1.7
#
# VaaniGuard: production image in three stages.
#   deps     installs packages from the lockfile only
#   build    compiles the app into a self-contained server
#   runtime  distroless Node: no shell, no package manager, runs as a non-root user
#
# Base images are pinned by digest so every build uses exactly the same bytes.
# Secrets are never passed in here: SARVAM_API_KEY is given to the running container only.

ARG NODE_BUILD_IMAGE=node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
ARG NODE_RUNTIME_IMAGE=gcr.io/distroless/nodejs24-debian12:nonroot@sha256:14d42e2511532589a7c7e01a753667a74fcc96266e137e8125006b87b0c32d0a

# ---------- 1 · deps ----------
FROM ${NODE_BUILD_IMAGE} AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY scripts ./scripts
# Exact lockfile versions. Third-party install scripts are skipped (a common supply-chain attack path);
# the app's own postinstall step, which copies the map worker, is run on its own.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts --no-audit --no-fund \
 && node scripts/copy-map-worker.mjs

# ---------- 2 · build ----------
FROM ${NODE_BUILD_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
# Browser-side settings are compiled into the pages, so they are build arguments. These two are the
# Supabase project URL and its publishable key, which are public by design. Never put a secret here.
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=""
# Public address of the site, for link previews, the sitemap and canonical links.
ARG NEXT_PUBLIC_SITE_URL=""
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/public ./public
COPY . .
RUN npm run build \
 # The server writes its page cache here at runtime; it is the only folder the app user may write to.
 && mkdir -p .next/standalone/.next/cache

# ---------- 3 · runtime ----------
FROM ${NODE_RUNTIME_IMAGE} AS runtime
LABEL org.opencontainers.image.title="VaaniGuard" \
      org.opencontainers.image.description="Voice-first safety helmet simulator and Site Control console" \
      org.opencontainers.image.source="https://github.com/maaswin03/VaaniGuard"
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=4480 \
    HOSTNAME=0.0.0.0

# App files belong to root and are read-only for the app user (uid 65532, "nonroot").
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build --chown=65532:65532 /app/.next/standalone/.next/cache ./.next/cache

USER 65532:65532
EXPOSE 4480

# No shell in this image, so the check runs in Node itself.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:4480/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# The image's entrypoint is Node, so this runs `node server.js`.
CMD ["server.js"]
