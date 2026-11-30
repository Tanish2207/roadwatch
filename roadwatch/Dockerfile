FROM node:24-bookworm-slim AS frontend

WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html frontend/tsconfig.json frontend/vite.config.ts ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.12-slim-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    ROADWATCH_ENVIRONMENT=hosted \
    ROADWATCH_FRONTEND_DIR=/app/frontend/dist \
    ROADWATCH_DATA_DIR=/var/lib/roadwatch \
    ROADWATCH_DATABASE_DIR=/var/lib/roadwatch/database \
    ROADWATCH_UPLOADS_DIR=/var/lib/roadwatch/uploads \
    ROADWATCH_PROCESSED_DIR=/var/lib/roadwatch/processed \
    ROADWATCH_MODELS_DIR=/var/lib/roadwatch/models \
    ROADWATCH_MAX_UPLOAD_MB=100 \
    ROADWATCH_CORS_ORIGINS="" \
    YOLO_CONFIG_DIR=/var/lib/roadwatch/ultralytics

WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu \
        'torch>=2.8,<3' 'torchvision>=0.23,<1' \
    && pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY data/demo/routes /app/data/demo/routes
COPY --from=frontend /build/dist /app/frontend/dist

EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
