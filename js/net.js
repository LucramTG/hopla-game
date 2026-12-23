// Direkte forbindelser mellem browserne. Den første i banen er vært og sender alt videre.
// Går værten, prøver de andre at overtage det samme bane-id, så banen lever videre.
import { N } from './body.js';
const PREFIX = 'hopla-loeb-', MAX = 12, SCALE = 180, LEN = 1 + N * 3;

export class Net {
  // cb: status(tekst, tilstand), ready(), hello()→{name,look,score}, joined(pid,info), left(pid), state(pid,led), msg(pid,besked), snapshot()
  constructor(cb) {
    this.cb = cb; this.conns = new Map(); this.info = new Map(); this.pid = 0; this.isHost = true; this.online = false; this.gen = 0; this.out = new Int16Array(LEN);
    setInterval(() => this.beat(), 3000);
    addEventListener('pagehide', () => this.peer?.destroy());
  }
  join(code) { this.code = code; this.tries = 0; this.attempt(); }
  leave() { this.reset(); }
  reset() {
    this.gen++; clearTimeout(this.timer); clearTimeout(this.again);
    for (const p of this.info.keys()) this.cb.left(p);
    this.info.clear(); this.conns.clear(); this.up = null; this.online = false; this.pid = 0; this.isHost = true; this.next = 1;
    try { this.peer?.destroy(); } catch { /* allerede lukket */ }
  }
  attempt() {
    this.reset(); const gen = this.gen, live = (f) => (...a) => { if (gen === this.gen) f(...a); };
    this.cb.status('Forbinder…', 'wait');
    if (!window.Peer) return this.retry();
    const peer = this.peer = new window.Peer(PREFIX + this.code);
    this.timer = setTimeout(live(() => this.retry()), 12000);
    peer.on('open', live(() => { clearTimeout(this.timer); this.tries = 0; this.online = true; this.cb.ready(); }));
    peer.on('connection', live((c) => this.accept(c, live)));
    peer.on('disconnected', live(() => setTimeout(live(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }), 1500)));
    peer.on('error', live((e) => {
      if (e.type === 'unavailable-id' && !this.online) this.asGuest();
      else if (!this.online) this.retry();
    }));
  }
  retry() {
    this.tries++; this.reset();
    this.cb.status(this.tries > 2 ? 'Ingen forbindelse, prøver igen' : 'Forbinder igen…', 'off');
    const gen = this.gen; this.again = setTimeout(() => gen === this.gen && this.attempt(), 400 + Math.random() * 1400 + Math.min(this.tries, 5) * 700);
  }
  asGuest() {
    const tries = this.tries; this.reset(); this.tries = tries; this.isHost = false;
    const gen = this.gen, live = (f) => (...a) => { if (gen === this.gen) f(...a); };
    const peer = this.peer = new window.Peer();
    this.timer = setTimeout(live(() => this.retry()), 14000);
    peer.on('error', live(() => { if (!this.online) this.retry(); }));
    peer.on('open', live(() => {
      if (this.up) return;
      const c = this.up = peer.connect(PREFIX + this.code, { serialization: 'raw', reliable: true });
      c.on('open', live(() => c.send(JSON.stringify({ t: 'hi', ...this.cb.hello() }))));
      c.on('close', live(() => this.retry())); c.on('error', live(() => this.retry()));
      c.on('data', live((d) => {
        this.seen = Date.now();
        if (d instanceof ArrayBuffer) return this.readState(d);
        const m = parse(d); if (!m) return;
        if (m.t === 'full') { this.reset(); return this.cb.status('Banen er fuld (12 spillere)', 'off'); }
        if (m.t === 'welcome') {
          clearTimeout(this.timer); this.tries = 0; this.pid = m.pid; this.online = true;
          for (const p of m.players) this.add(p.pid, p);
          this.cb.ready(m.snap);
        } else if (m.t === 'join') this.add(m.pid, m);
        else if (m.t === 'left') this.drop(m.pid);
        else if (m.t !== 'p') this.cb.msg(m.from ?? 0, m);
      }));
    }));
  }
  accept(c, live) {
    let pid = 0;
    const bye = live(() => { if (pid && this.conns.delete(pid)) { this.drop(pid); this.relay({ t: 'left', pid }); } });
    c.on('close', bye); c.on('error', bye);
    c.on('data', live((d) => {
      c.seen = Date.now();
      if (d instanceof ArrayBuffer) {
        if (!pid || d.byteLength !== LEN * 2) return;
        new Int16Array(d)[0] = pid; this.readState(d);
        for (const [k, o] of this.conns) if (k !== pid && o.open) o.send(d);
        return;
      }
      const m = parse(d); if (!m) return;
      if (m.t === 'hi' && !pid) {
        if (this.conns.size >= MAX - 1) { c.send('{"t":"full"}'); setTimeout(() => c.close(), 500); return; }
        pid = this.next++;
        const players = [{ pid: 0, ...this.cb.hello() }, ...[...this.info].map(([k, v]) => ({ pid: k, ...v }))];
        this.relay({ t: 'join', pid, name: m.name, look: m.look, score: m.score });
        c.send(JSON.stringify({ t: 'welcome', pid, players, snap: this.cb.snapshot() }));
        this.conns.set(pid, c); this.add(pid, m);
      } else if (pid && m.t !== 'p') this.cb.msg(pid, m);       // spillet afgør, hvad der sendes videre
    }));
  }
  add(pid, m) {
    const info = { name: String(m.name ?? '').slice(0, 14) || 'Hopper', look: m.look, score: Number(m.score) || 0 };
    this.info.set(pid, info); this.cb.joined(pid, info);
  }
  drop(pid) { if (this.info.delete(pid)) this.cb.left(pid); }
  relay(m, except) { const s = JSON.stringify(m); for (const [k, c] of this.conns) if (k !== except && c.open) c.send(s); }
  // Fra gæst: til værten. Fra vært: til alle.
  send(m) { if (this.isHost) this.relay({ ...m, from: 0 }); else if (this.online && this.up?.open) this.up.send(JSON.stringify(m)); }
  sendState(j) {
    if (!this.online || (this.isHost && !this.conns.size)) return;
    this.out[0] = this.pid; for (let i = 0; i < N * 3; i++) this.out[i + 1] = Math.round(j[i] * SCALE);
    const b = this.out.buffer.slice(0);
    if (this.isHost) { for (const c of this.conns.values()) if (c.open) c.send(b); } else if (this.up?.open) this.up.send(b);
  }
  readState(d) {
    if (d.byteLength !== LEN * 2) return;
    const a = new Int16Array(d), j = new Float32Array(N * 3); for (let i = 0; i < j.length; i++) j[i] = a[i + 1] / SCALE;
    this.cb.state(a[0], j);
  }
  beat() {
    const now = Date.now();
    if (this.isHost) { this.relay({ t: 'p' }); for (const c of this.conns.values()) if (now - (c.seen ?? now) > 75000) c.close(); }
    else if (this.online) { if (this.up?.open) this.up.send('{"t":"p"}'); if (now - this.seen > 75000) this.retry(); }
  }
}
function parse(d) { try { const m = JSON.parse(d); return m && typeof m === 'object' ? m : null; } catch { return null; } }
