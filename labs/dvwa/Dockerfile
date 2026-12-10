# DVWA (Apache + PHP + MariaDB in one container) for the SQL injection room.
# Base image is the community all-in-one build of github.com/digininja/DVWA.
FROM vulnerables/web-dvwa:latest

# DVWA Security defaults to Low so the lab matches the course material.
RUN sed -i "s/\(default_security_level'\] *= *'\)[a-z]*/\1low/" /var/www/html/config/config.inc.php

COPY entrypoint.sh /cv-entrypoint.sh
RUN chmod +x /cv-entrypoint.sh

EXPOSE 80
ENTRYPOINT ["/cv-entrypoint.sh"]
