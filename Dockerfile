# ── Stage 1: Build React frontend ─────────────────────────────────────────────
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

# ── Stage 2: Production image ─────────────────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

# Lambda Web Adapter binary — this is what makes a normal Express app work on
# Lambda. It intercepts the Lambda event, converts it to an HTTP request, sends
# it to your app on port 8080, and converts the response back to Lambda format.
# Your Express code never changes — it just listens on port 8080 as normal.
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.8.4 \
     /lambda-adapter /opt/extensions/lambda-adapter

ENV PORT=8080
ENV AWS_LAMBDA_EXEC_WRAPPER=/opt/extensions/lambda-adapter
ENV NODE_ENV=production

# Install backend dependencies
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Copy backend source
COPY backend/src ./src

# Copy React build output into Express static folder
COPY --from=frontend-build /app/frontend/dist ./public

EXPOSE 8080
CMD ["node", "src/index.js"]
