import http from 'http';
import app from './app.js';
import db from './db.js';
import { setBroadcast } from './routes.js';
import { attachRealtime } from './realtime.js';

const PORT = process.env.PORT || 3000;

// ── HTTP + WebSocket Server ─────────────────────────────────
const server = http.createServer(app);
const { wss, broadcast } = attachRealtime(server);

setBroadcast(broadcast);

server.listen(PORT, () => {
  console.log(`🚀 Retro Runway server running on http://localhost:${PORT}`);
});

// ── Shutdown ────────────────────────────────────────────────
// In a container Node runs as PID 1, where an unhandled SIGTERM is ignored:
// `docker stop` would wait out its grace period and then kill the process.
let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const exit = () => {
    db.close();
    process.exit(0);
  };
  server.close(exit);
  // Open sockets would keep the server up; clients reconnect on their own
  for (const client of wss.clients) client.close(1001, 'server shutting down');
  // Don't wait forever for a slow request or an unresponsive client
  setTimeout(exit, 3000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
