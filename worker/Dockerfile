FROM python:3.12-slim AS builder
WORKDIR /app
RUN pip install --upgrade pip
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

FROM python:3.12-slim AS runner
WORKDIR /app
COPY --from=builder /usr/local /usr/local
COPY . .
RUN addgroup --system app && adduser --system --ingroup app app && chown -R app:app /app
USER app
CMD ["python", "worker.py"]
