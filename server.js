import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  res.send = (body) => {
    res.end(body);
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  enhanceRes(res);
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname.startsWith('/api/')) {
    const rel = pathname.slice(1) + '.js';
    const apiPath = path.resolve(__dirname, rel);
    if (!apiPath.startsWith(path.resolve(__dirname, 'api'))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      const mod = await import(`file://${apiPath.replace(/\\/g, '/')}`);
      return await mod.default(req, res);
    } catch (err) {
      if (err.code === 'ERR_MODULE_NOT_FOUND') {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      return res.status(500).json({ error: err.message });
    }
  }

  const target = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.resolve(__dirname, 'public', target.replace(/^\/+/, ''));
  if (!filePath.startsWith(path.resolve(__dirname, 'public'))) {
    return res.status(403).send('Forbidden');
  }

  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.status(200).send(content);
  } catch {
    res.status(404).send('Not Found');
  }
});

server.listen(PORT, () => {
  console.log(`로컬 개발 서버 실행 중: http://localhost:${PORT}`);
});
