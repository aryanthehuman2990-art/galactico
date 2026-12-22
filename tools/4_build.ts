// Turns the raw selections into public/data/game.json: auction players, real clubs, real nations, kits, flags
import fs from 'node:fs';
import { FORMATIONS, effective } from '../src/core/formations';
import type { Player } from '../src/core/types';
const D = 'data-raw/'; const J = (f: string) => JSON.parse(fs.readFileSync(D + f, 'utf8'));
const sel = J('selected.json'), all = J('allmen.json') as any[], photos = fs.existsSync(D + 'photos.json') ? J('photos.json') : {};
const slim = (p: any): Player => ({ id: p.id, n: p.n, full: p.full, o: p.o, p: p.p, a: p.a, c: p.c, nat: p.nat, s: p.s, h: p.h, fk: p.fk, f: p.f, fs: p.fs, k: p.k ?? [], img: photos[p.id] && !(photos[p.id].skip) && fs.existsSync(`public/photos/${p.id}.webp`) ? 1 : undefined, icon: p.lg === 'Icon' || undefined });
const est = (p: any) => ({ ...p, h: p.h ?? (p.p === 'GK' ? 15 : Math.round(p.s[5] * 0.62 + (['ST', 'CB'].includes(p.p) ? 30 : 16))), fk: p.fk ?? (p.p === 'GK' ? 25 : Math.round(p.s[1] * 0.7 + p.s[2] * 0.25 + 4)) });
const seen = new Set<string>(); const players = [...sel.players, ...sel.icons.map(est)].map(slim);
for (const p of players) { if (seen.has(p.n + p.k)) console.log('same display name', p.n, p.c); seen.add(p.n + p.k); }
function best(sq: Player[]) {
  let b = { t: -1, f: '4-3-3', xi: [] as Player[] };
  for (const f of FORMATIONS) {
    const left = [...sq], xi: Player[] = Array(11); let t = 0;
    const order = f.slots.map((_, i) => i).sort((x, y) => rare(sq, f.slots[x].pos) - rare(sq, f.slots[y].pos));
    for (const i of order) { left.sort((x, y) => effective(y, f.slots[i].pos) - effective(x, f.slots[i].pos)); const p = left.shift()!; xi[i] = p; t += effective(p, f.slots[i].pos); }
    if (t > b.t) b = { t, f: f.id, xi };
  }
  return b;
}
const rare = (sq: Player[], pos: any) => sq.filter((p) => effective(p, pos) >= p.o - 1).length;
type C = [string, string, string, string, string, string, string]; // data name, shown, short, nation, colour a, colour b, pattern
const K = (s: string): C[] => s.trim().split('\n').map((l) => l.split('|') as C);
const CL = K(`Paris Saint-Germain|Paris SG|PSG|France|#12285f|#e5243b|band
Bayern Munich|Bayern Munich|BAY|Germany|#dc052d|#ffffff|plain
Real Madrid|Real Madrid|RMA|Spain|#ffffff|#c9a227|plain
Liverpool|Liverpool|LIV|England|#c8102e|#ffffff|plain
Inter Milan|Inter|INT|Italy|#0a5ec2|#0b0b14|stripes
Manchester City|Man City|MCI|England|#7ac4f0|#ffffff|plain
Arsenal|Arsenal|ARS|England|#ef0107|#ffffff|halves
Barcelona|Barcelona|BAR|Spain|#0b4a9e|#a50044|stripes
Atlético Madrid|Atlético|ATM|Spain|#d1202f|#ffffff|stripes
Borussia Dortmund|Dortmund|BVB|Germany|#fde100|#111111|plain
Roma|Roma|ROM|Italy|#8e1f2f|#f0bc42|plain
Sporting CP|Sporting CP|SCP|Portugal|#0a8a4b|#ffffff|hoops
Aston Villa|Aston Villa|AVL|England|#7a1137|#95bfe5|plain
Porto|Porto|POR|Portugal|#1a4fb0|#ffffff|stripes
Manchester United|Man United|MUN|England|#da291c|#111111|plain
Club Brugge|Club Brugge|BRU|Belgium|#0c6fc4|#101010|stripes
Real Betis|Real Betis|BET|Spain|#0bb363|#ffffff|stripes
PSV Eindhoven|PSV|PSV|Netherlands|#ed1c24|#ffffff|stripes
Feyenoord|Feyenoord|FEY|Netherlands|#e2001a|#ffffff|halves
Lille|Lille|LIL|France|#d5152c|#1b2a57|plain
FK Bodø/Glimt|Bodø/Glimt|BOD|Norway|#ffdd00|#111111|plain
Napoli|Napoli|NAP|Italy|#12a0d7|#ffffff|plain
RB Leipzig|RB Leipzig|RBL|Germany|#ffffff|#dd0741|band
Villarreal|Villarreal|VIL|Spain|#ffe667|#005187|plain
Fenerbahçe|Fenerbahçe|FEN|Turkey|#ffed00|#0f2a5f|stripes
Shakhtar Donetsk|Shakhtar|SHK|Ukraine|#f58113|#111111|stripes
Galatasaray|Galatasaray|GAL|Turkey|#fdb912|#a90432|halves
Slavia Praha|Slavia Prague|SLA|Czechia|#d7141a|#ffffff|halves
VfB Stuttgart|Stuttgart|STU|Germany|#ffffff|#e32219|band
AEK Athens|AEK Athens|AEK|Greece|#ffd800|#111111|plain
LASK|LASK|LSK|Austria|#111111|#ffffff|stripes
Como|Como|COM|Italy|#1c56b8|#ffffff|plain
Lens|Lens|LEN|France|#ffd500|#e30613|stripes
Viking FK|Viking|VIK|Norway|#14387f|#ffffff|plain`);
const NA = K(`Argentina|Argentina|ARG||#7ec3ee|#ffffff|stripes
France|France|FRA||#1f3f94|#e8283f|plain
Spain|Spain|ESP||#c60b1e|#ffc400|plain
England|England|ENG||#ffffff|#cf081f|plain
Brazil|Brazil|BRA||#ffdc02|#0b8f45|plain
Portugal|Portugal|POR||#b3122c|#0b7a3b|plain
Netherlands|Netherlands|NED||#ff6a13|#ffffff|plain
Germany|Germany|GER||#ffffff|#111111|band
Italy|Italy|ITA||#1763c6|#ffffff|plain
Belgium|Belgium|BEL||#d6202c|#111111|plain
Croatia|Croatia|CRO||#ffffff|#e2142d|checks
Uruguay|Uruguay|URU||#63b5e5|#111111|plain
Colombia|Colombia|COL||#fcd116|#14347d|plain
Morocco|Morocco|MAR||#c1272d|#0b6b3a|plain
Senegal|Senegal|SEN||#ffffff|#0f8a47|sash
Norway|Norway|NOR||#c8102e|#1a2a5e|plain
Denmark|Denmark|DEN||#d0142c|#ffffff|plain
Switzerland|Switzerland|SUI||#d8232a|#ffffff|plain
Austria|Austria|AUT||#e1192f|#ffffff|plain
Turkey|Türkiye|TUR||#ffffff|#e30a17|band
Sweden|Sweden|SWE||#fecb00|#1261a8|plain
Poland|Poland|POL||#ffffff|#dc143c|plain
Serbia|Serbia|SRB||#b8242f|#ffffff|plain
Ukraine|Ukraine|UKR||#ffd800|#1565c0|plain
Ivory Coast|Ivory Coast|CIV||#ff8a1c|#ffffff|plain
Nigeria|Nigeria|NGA||#0a9a50|#ffffff|stripes
Ghana|Ghana|GHA||#ffffff|#111111|plain
Cameroon|Cameroon|CMR||#0d7f49|#ce1126|plain
Algeria|Algeria|ALG||#ffffff|#0a7d43|halves
Japan|Japan|JPN||#1a2f7a|#ffffff|plain
South Korea|South Korea|KOR||#e4243d|#111111|plain
United States|USA|USA||#ffffff|#1f3568|hoops
Mexico|Mexico|MEX||#0c7a4d|#ffffff|plain
Ecuador|Ecuador|ECU||#ffdd00|#123d8f|plain
Scotland|Scotland|SCO||#14294f|#ffffff|plain
Wales|Wales|WAL||#d21034|#0a8a4b|plain
Greece|Greece|GRE||#ffffff|#1762b5|plain
Czechia|Czechia|CZE||#d7141a|#12417f|plain
Hungary|Hungary|HUN||#c8283f|#0d7a4a|plain
Mali|Mali|MLI||#ffffff|#14b53a|plain
Canada|Canada|CAN||#d80621|#ffffff|plain
Paraguay|Paraguay|PAR||#d52b1e|#ffffff|stripes`);
const kits: any[] = []; const kit = (c: C) => { const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }; kits.push({ a: c[4], b: c[5], p: c[6], n: lum(c[4]) > 0.55 ? '#14142b' : '#ffffff' }); return 99 + kits.length; };
const build = (list: C[], key: 'c' | 'nat') => list.map((c) => { const sq = all.filter((p) => p[key] === c[0]).slice(0, 60).map((p) => slim({ ...p, k: [] })); if (sq.length < 14) { console.log('thin squad', c[0], sq.length); if (sq.length < 11) return null; } const b = best(sq); return { name: c[1], short: c[2], nat: c[3], kit: kit(c), f: b.f, ovr: b.t / 11, xi: b.xi.map((p) => ({ id: p.id, n: p.n, o: p.o, p: p.p, a: p.a, s: p.s, h: p.h, fk: p.fk })) }; }).filter(Boolean) as any[];
const clubs = build(CL, 'c'), nations = build(NA, 'nat').sort((a, b) => b.ovr - a.ovr).slice(0, 32);
// the two smallest qualifiers have no published squads, so a stand-in XI is scaled from the weakest club; they are always the first to be replaced
for (const [n, s, nat, a, b, p] of [['Slovan Bratislava', 'SLO', 'Slovakia', '#6db6e8', '#1a4fa0', 'plain'], ['Sabah', 'SAB', 'Azerbaijan', '#ffffff', '#1f9d62', 'band']] as const) {
  const w = [...clubs].sort((x, y) => x.ovr - y.ovr)[0]; clubs.push({ name: n, short: s, nat, kit: kit(['', '', '', '', a, b, p]), f: w.f, ovr: w.ovr - 3, xi: w.xi.map((q: any, i: number) => ({ ...q, id: -i - 1, n: `${s} ${i + 1}`, o: q.o - 3, s: q.s.map((v: number) => v - 3) })) });
}
console.log('clubs', clubs.map((c) => `${c.name} ${c.ovr.toFixed(1)} ${c.f}`).join(', ')); console.log('nations', nations.map((c) => `${c.name} ${c.ovr.toFixed(1)}`).join(', '));
const FL: Record<string, string> = J('flagcodes.json'); const used = new Set([...players.map((p) => p.nat), ...clubs.map((c) => c.nat), ...nations.map((n) => n.name === 'USA' ? 'United States' : n.name === 'Türkiye' ? 'Turkey' : n.name)]);
const flags: Record<string, string> = {}; for (const n of used) { if (FL[n]) flags[n] = FL[n]; else console.log('no flag', n); } flags['USA'] = 'us'; flags['Türkiye'] = 'tr';
fs.mkdirSync('public/data', { recursive: true }); fs.writeFileSync('public/data/game.json', JSON.stringify({ players, world: { clubs, nations, kits }, flags }));
const cr = players.filter((p) => p.img).map((p) => { const q = photos[p.id]; return [p.n, q.file, q.by, q.lic, q.url]; }); fs.writeFileSync('public/data/credits.json', JSON.stringify(cr));
console.log('players', players.length, 'photos', cr.length, 'json', fs.statSync('public/data/game.json').size);
