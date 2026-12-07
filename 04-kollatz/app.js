import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createClient } from 'redis';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const background = readFileSync(new URL('./background.jpg', import.meta.url));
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
  if (url.pathname === '/background.jpg') {
    response.writeHead(200, { 'Content-Type': 'image/jpeg' });
    response.end(background);
    return;
  }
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
      result = '<p class="message">Введите целое число больше нуля.</p>';
    } else {
      number = BigInt(input).toString();
      try {
        const key = `collatz:${number}`;
        let sequence = await redis.get(key);
        if (sequence === null) {
          sequence = collatz(BigInt(number));
          await redis.set(key, sequence);
        }
        const numbers = sequence.split(' → ');
        const chain = numbers.map((n) => `<span>${n}</span>`).join('<i>→</i>');
        result = `<section class="result">
          <h2>Результат</h2>
          <p class="steps">Шагов: ${numbers.length - 1}</p>
          <div class="sequence">${chain}</div>
        </section>`;
      } catch (error) {
        console.error(error);
        status = 500;
        result = '<p class="message">Не удалось получить результат.</p>';
      }
    }
  }

  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(page.replace('{{number}}', number).replace('{{result}}', result));
}).listen(3000, '0.0.0.0', () => console.log('Сервер запущен на порту 3000'));
