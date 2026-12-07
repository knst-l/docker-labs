local fiber = require('fiber')
local client = require('http.client')
local http = require('http.server')
local log = require('log')

box.cfg {}

local cache = box.schema.space.create('cache', {if_not_exists = true})
cache:create_index('primary', {parts = {1, 'string'}, if_not_exists = true})

local function update_cache()
    local response = client.get('http://nginx/', {timeout = 5})
    if response.status == 200 and response.body then
        cache:replace{'/', response.body, response.headers['content-type'], os.time()}
        log.info('Кеш обновлён')
    else
        log.warn('Не удалось обновить кеш: %s', response.status)
    end
end

fiber.create(function()
    while true do
        local ok, err = pcall(update_cache)
        if not ok then
            log.error('%s', err)
        end
        fiber.sleep(300)
    end
end)

local server = http.new('0.0.0.0', 8080)
server:route({path = '/', method = 'GET'}, function()
    local page = cache:get('/')
    if not page then
        return {status = 503, body = 'Кеш ещё не загружен'}
    end
    return {
        status = 200,
        headers = {
            ['content-type'] = page[3],
            ['cache-control'] = 'no-store',
            ['x-cache-updated'] = tostring(page[4])
        },
        body = page[2]
    }
end)
server:start()
