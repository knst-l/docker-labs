import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createClient } from 'redis';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const redis = createClient({ url: 'redis://redis:6379' });
redis.on('error', (error) => console.error('Redis:', error.message));
await redis.connect();

function collatz(n) {
  const numbers = [n.toString()];
  do {
    if (numbers.length > 10000) {
      throw new Error('Вычисление остановлено после 10000 шагов');
    }
    n = n % 2n === 0n ? n / 2n : 3n * n + 1n;
    numbers.push(n.toString());
  } while (n !== 1n);
  return numbers.join(' → ');
}

http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/') {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  const input = url.searchParams.get('n');
  let number = '';
  let result = '';
  let status = 200;

  if (input !== null) {
    if (!/^\d+$/.test(input) || BigInt(input) === 0n) {
      status = 400;
      result = '<p>Введите положительное целое число.</p>';
    } else {
      number = BigInt(input).toString();
      try {
        const key = `collatz:${number}`;
        let sequence = await redis.get(key);
        const fromCache = sequence !== null;
        if (!fromCache) {
          sequence = collatz(BigInt(number));
          await redis.set(key, sequence);
        }
        const source = fromCache ? 'Получено из Redis' : 'Вычислено и сохранено в Redis';
        const steps = sequence.split(' → ').length - 1;
        result = `<h2>Результат</h2><p>${source}. Шагов: ${steps}.</p><p class="sequence">${sequence}</p>`;
      } catch (error) {
        console.error(error);
        status = 500;
        result = '<p>Не удалось получить результат.</p>';
      }
    }
  }

  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(page.replace('{{number}}', number).replace('{{result}}', result));
}).listen(3000, '0.0.0.0', () => console.log('Сервер запущен на порту 3000'));
