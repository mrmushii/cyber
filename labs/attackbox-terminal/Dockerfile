FROM kalilinux/kali-rolling:latest

RUN apt-get update && apt-get install -y --no-install-recommends \
    ttyd \
    curl \
    python3 \
    nmap \
    sqlmap \
    netcat-traditional \
    iputils-ping \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash student
USER student
WORKDIR /home/student

EXPOSE 7681
CMD ["ttyd", "-W", "-p", "7681", "bash"]

