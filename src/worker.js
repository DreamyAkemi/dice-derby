// Dice Rally relay: serves the game page and runs one Durable Object per room code.
// Each room relays every player's "presence" (their small shared state) to everyone else in it.
const MAX_PEERS = 24, MAX_PRESENCE = 4096, MAX_MSG = 4600;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/room\/([a-z0-9][a-z0-9_.-]{0,47})$/);
    if (m) {
      const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
      const origin = request.headers.get('Origin') || '';
      if (allowed.length && !allowed.includes(origin)) return new Response('origin not allowed', { status: 403 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(m[1]));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

export class Room {
  constructor(state) { this.state = state; this.peers = new Map(); }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    const url = new URL(request.url);
    const id = (url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24) || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    for (const [ws, p] of this.peers) if (p.id === id) { p.replaced = true; try { ws.close(4000, 'replaced'); } catch (e) {} this.peers.delete(ws); }
    if (this.peers.size >= MAX_PEERS) return new Response('room full', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const me = { id, presence: {} };
    this.peers.set(server, me);
    server.send(JSON.stringify({ t: 'hello', id, peers: [...this.peers.values()].filter(p => p !== me).map(p => ({ peer: p.id, presence: p.presence })) }));
    server.addEventListener('message', ev => this.onMessage(server, ev.data));
    const gone = () => {
      const p = this.peers.get(server);
      if (!p) return;
      this.peers.delete(server);
      if (!p.replaced) this.broadcast(server, JSON.stringify({ t: 'bye', peer: p.id }));
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  onMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    const p = this.peers.get(ws); if (!p || !m) return;
    if (m.t === 'p' && m.presence && typeof m.presence === 'object' && !Array.isArray(m.presence)) {
      if (JSON.stringify(m.presence).length > MAX_PRESENCE) return;
      p.presence = m.presence;
      this.broadcast(ws, JSON.stringify({ t: 'p', peer: p.id, presence: p.presence }));
    } else if (m.t === 'ping') {
      try { ws.send('{"t":"pong"}'); } catch (e) {}
    }
  }
  broadcast(from, text) {
    for (const ws of this.peers.keys()) if (ws !== from) { try { ws.send(text); } catch (e) {} }
  }
}
