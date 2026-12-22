import mqtt, { type MqttClient } from 'mqtt';
import Peer, { type DataConnection } from 'peerjs';
import { hash } from '../core/rng';

/** Room transport with no server of our own. Every message goes out over free public MQTT relays
 *  AND a direct WebRTC channel when one can be opened; duplicates are dropped on arrival. Messages are
 *  encrypted with a key derived from the room code, so relays only ever see noise. */
export interface Envelope { id: string; from: string; body: unknown }
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export type Link = 'connecting' | 'online' | 'offline';

export class Bus {
  private mq: MqttClient[] = []; private peer: Peer | null = null; private conns = new Set<DataConnection>();
  private seen = new Set<string>(); private key!: Promise<CryptoKey>; private topic: string; private dead = false; private hostEpoch = 0; private peerTimer = 0;
  link: Link = 'connecting'; n = 0;
  constructor(private code: string, private me: string, private onMsg: (from: string, body: any) => void, private onLink: (l: Link) => void) {
    this.topic = `galactico/2/${hash('room', code).toString(36)}${hash(code, 'x').toString(36)}`;
    this.key = crypto.subtle.digest('SHA-256', new TextEncoder().encode('galactico:' + code)).then((h) => crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']));
    for (const url of RELAYS) {
      const c = mqtt.connect(url, { clientId: 'kb' + Math.random().toString(36).slice(2, 12), keepalive: 20, reconnectPeriod: 2500, connectTimeout: 9000, clean: true });
      c.on('connect', () => { c.subscribe(this.topic, { qos: 0 }, () => this.update()); }); c.on('close', () => this.update()); c.on('error', () => this.update());
      c.on('message', (_t, p) => { void this.receive(p as Uint8Array); }); this.mq.push(c);
    }
    setTimeout(() => this.update(true), 9500);
  }
  private update(final = false) {
    if (this.dead) return; const up = this.mq.some((c) => c.connected) || [...this.conns].some((c) => c.open);
    const l: Link = up ? 'online' : this.link === 'connecting' && !final ? 'connecting' : 'offline'; if (l !== this.link) { this.link = l; this.onLink(l); }
  }
  private async receive(raw: Uint8Array) {
    try {
      const b = new Uint8Array(raw); const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await this.key, b.slice(12)); const m = JSON.parse(new TextDecoder().decode(buf)) as Envelope;
      if (this.dead || m.from === this.me || this.seen.has(m.id)) return; this.seen.add(m.id); if (this.seen.size > 4000) this.seen = new Set([...this.seen].slice(-1500)); this.onMsg(m.from, m.body);
      // the host's direct channel is a star: pass guests' chatter (emotes) on to the others
      if (this.hostEpoch && (m.body as any)?.k === 'emote') for (const c of this.conns) if (c.open) c.send(b);
    } catch { /* not ours */ }
  }
  async send(body: unknown) {
    const m: Envelope = { id: this.me + this.n++ + Math.random().toString(36).slice(2, 6), from: this.me, body }; const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.key, new TextEncoder().encode(JSON.stringify(m)))); const out = new Uint8Array(12 + enc.length); out.set(iv); out.set(enc, 12);
    for (const c of this.mq) if (c.connected) c.publish(this.topic, out as any, { qos: 0 }); for (const c of this.conns) if (c.open) c.send(out);
  }
  private pid(epoch: number) { return `galactico2-${hash('peer', this.code).toString(36)}-${epoch}`; }
  /** Host: accept direct connections. Guests: dial the host of this epoch. Failure is harmless, relays carry on. */
  direct(role: 'host' | 'guest', epoch: number) {
    clearTimeout(this.peerTimer); this.peer?.destroy(); this.conns.clear(); this.hostEpoch = role === 'host' ? epoch : 0; if (this.dead) return;
    const track = (c: DataConnection) => { c.on('open', () => { this.conns.add(c); this.update(); }); c.on('data', (d) => void this.receive(d as Uint8Array)); const drop = () => { this.conns.delete(c); this.update(); if (role === 'guest' && !this.dead && this.peer === p) this.peerTimer = window.setTimeout(() => this.direct(role, epoch), 9000); }; c.on('close', drop); c.on('error', drop); };
    const p = role === 'host' ? new Peer(this.pid(epoch), { debug: 0 }) : new Peer({ debug: 0 }); this.peer = p;
    p.on('open', () => { if (role === 'guest') track(p.connect(this.pid(epoch), { reliable: true })); }); p.on('connection', track);
    p.on('error', () => { if (this.dead || this.peer !== p) return; this.peerTimer = window.setTimeout(() => { if (this.peer === p) this.direct(role, epoch); }, 15000); });
  }
  paths() { return { relays: this.mq.filter((c) => c.connected).length, direct: [...this.conns].filter((c) => c.open).length }; }
  close() { this.dead = true; clearTimeout(this.peerTimer); this.mq.forEach((c) => c.end(true)); this.peer?.destroy(); }
}
