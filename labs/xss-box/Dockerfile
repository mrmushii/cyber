FROM python:3.12-slim-bookworm

WORKDIR /app
RUN pip install --no-cache-dir flask==3.1.0 playwright==1.49.1 && playwright install --with-deps chromium
COPY app.py .

EXPOSE 5001
CMD ["python", "app.py"]
