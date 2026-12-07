FROM tarantool/tarantool:3.8.2

RUN apt-get update \
    && apt-get install -y --no-install-recommends tarantool-http \
    && rm -rf /var/lib/apt/lists/*

COPY app.lua /opt/tarantool/app.lua

CMD ["tarantool", "/opt/tarantool/app.lua"]
