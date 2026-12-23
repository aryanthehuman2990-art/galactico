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

// the rest of the five leagues you can play Round 1 in
const LG: [string, string, C[]][] = [['pl', 'Premier League', K(`Chelsea|Chelsea|CHE|England|#1446a0|#ffffff|plain
Everton|Everton|EVE|England|#1a4fb8|#ffffff|plain
Tottenham|Tottenham|TOT|England|#ffffff|#132257|plain
Brighton|Brighton|BHA|England|#0f5bbf|#ffffff|stripes
Sunderland|Sunderland|SUN|England|#e0162b|#ffffff|stripes
Nottingham Forest|Nottm Forest|NFO|England|#d9111f|#ffffff|plain
Crystal Palace|Crystal Palace|CRY|England|#1b458f|#c4122e|stripes
Newcastle United|Newcastle|NEW|England|#1a1a1a|#ffffff|stripes
Brentford|Brentford|BRE|England|#e30613|#ffffff|stripes
Leeds United|Leeds|LEE|England|#ffffff|#1d428a|plain
Fulham|Fulham|FUL|England|#ffffff|#111111|band
Hull City|Hull City|HUL|England|#f5a12d|#111111|stripes
Bournemouth|Bournemouth|BOU|England|#d3131f|#111111|stripes
Ipswich Town|Ipswich|IPS|England|#2a5cc4|#ffffff|plain
Coventry City|Coventry|COV|England|#6cc5ef|#ffffff|stripes`)], ['ll', 'La Liga', K(`Athletic Club|Athletic Club|ATH|Spain|#e3192e|#ffffff|stripes
Real Sociedad|Real Sociedad|RSO|Spain|#1560bd|#ffffff|stripes
Rayo Vallecano|Rayo|RAY|Spain|#ffffff|#e2231a|sash
Deportivo La Coruña|Deportivo|DEP|Spain|#2370c8|#ffffff|stripes
Osasuna|Osasuna|OSA|Spain|#c8102e|#14245c|plain
Getafe|Getafe|GET|Spain|#1450a8|#ffffff|plain
Celta Vigo|Celta|CEL|Spain|#8ec6ec|#ffffff|plain
Alavés|Alavés|ALA|Spain|#1553b0|#ffffff|stripes
Valencia|Valencia|VAL|Spain|#ffffff|#111111|plain
Levante|Levante|LEV|Spain|#164a9c|#a81e3c|stripes
Sevilla|Sevilla|SEV|Spain|#ffffff|#d5142a|plain
Elche|Elche|ELC|Spain|#ffffff|#138a4a|band
Racing Santander|Racing|RAC|Spain|#ffffff|#12833f|plain
Espanyol|Espanyol|ESP|Spain|#1d74c9|#ffffff|stripes
Málaga|Málaga|MLG|Spain|#4aa3dd|#ffffff|stripes`)], ['sa', 'Serie A', K(`AC Milan|Milan|MIL|Italy|#c8102e|#111111|stripes
Juventus|Juventus|JUV|Italy|#ffffff|#111111|stripes
Atalanta|Atalanta|ATA|Italy|#1b5faa|#111111|stripes
Fiorentina|Fiorentina|FIO|Italy|#5f2d91|#ffffff|plain
Lazio|Lazio|LAZ|Italy|#87cdee|#ffffff|plain
Bologna|Bologna|BOL|Italy|#a51c30|#1a2f5a|stripes
Sassuolo|Sassuolo|SAS|Italy|#0fa14b|#111111|stripes
Udinese|Udinese|UDI|Italy|#ffffff|#1a1a1a|halves
Genoa|Genoa|GEN|Italy|#b3152d|#14284f|halves
Torino|Torino|TOR|Italy|#84202f|#ffffff|plain
Cagliari|Cagliari|CAG|Italy|#a8122c|#14285a|halves
Frosinone|Frosinone|FRO|Italy|#ffd91a|#1450a8|plain
Lecce|Lecce|LEC|Italy|#ffdc1a|#d5142a|stripes
Parma|Parma|PAR|Italy|#ffffff|#111111|sash
Venezia|Venezia|VEN|Italy|#1a1a1a|#f07c1c|band
Monza|Monza|MON|Italy|#dc1730|#ffffff|band`)], ['bl', 'Bundesliga', K(`Bayer Leverkusen|Leverkusen|B04|Germany|#e32221|#111111|halves
1. FSV Mainz 05|Mainz|M05|Germany|#d0142c|#ffffff|plain
SC Freiburg|Freiburg|SCF|Germany|#c8102e|#111111|hoops
Eintracht Frankfurt|Frankfurt|SGE|Germany|#111111|#e1000f|stripes
Hoffenheim|Hoffenheim|TSG|Germany|#1961b5|#ffffff|plain
SV Werder Bremen|Bremen|SVW|Germany|#1d9053|#ffffff|plain
1. FC Köln|Köln|KOE|Germany|#ffffff|#ed1c24|hoops
FC Schalke 04|Schalke|S04|Germany|#0a4d9e|#ffffff|plain
M'gladbach|Gladbach|BMG|Germany|#ffffff|#119b4f|pin
Union Berlin|Union Berlin|FCU|Germany|#d4141c|#ffd800|band
FC Augsburg|Augsburg|FCA|Germany|#ffffff|#ba3733|sash
Hamburger SV|Hamburg|HSV|Germany|#ffffff|#0a3f86|band
SV Elversberg|Elversberg|ELV|Germany|#111111|#ffffff|halves
SC Paderborn 07|Paderborn|SCP|Germany|#0f52a0|#111111|stripes`)], ['l1', 'Ligue 1', K(`Marseille|Marseille|OM|France|#ffffff|#2faee0|band
Lyon|Lyon|OL|France|#ffffff|#1c3f94|sash
Monaco|Monaco|ASM|France|#e5202c|#ffffff|sash
Rennes|Rennes|REN|France|#e13327|#111111|plain
Strasbourg|Strasbourg|RCS|France|#1495d8|#ffffff|plain
Paris FC|Paris FC|PFC|France|#14284f|#4cb0e6|sash
Toulouse FC|Toulouse|TFC|France|#5b2d86|#ffffff|plain
OGC Nice|Nice|NIC|France|#c8102e|#111111|stripes
FC Lorient|Lorient|FCL|France|#f58113|#111111|plain
Stade Brestois 29|Brest|SB|France|#e30a17|#ffffff|plain
Le Mans FC|Le Mans|LEM|France|#c8102e|#ffdc1a|sash
AJ Auxerre|Auxerre|AJA|France|#ffffff|#1450a8|sash
Angers SCO|Angers|SCO|France|#111111|#ffffff|stripes
Havre AC|Le Havre|HAC|France|#7cc4ea|#14284f|halves
ESTAC Troyes|Troyes|TRO|France|#1d5fc0|#ffffff|band`)]];
const LGN: Record<string, string> = { pl: 'Premier League', ll: 'LALIGA EA SPORTS', sa: 'Serie A Enilive', bl: 'Bundesliga', l1: "Ligue 1 McDonald's" };
const kits: any[] = []; const kit = (c: C) => { const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }; kits.push({ a: c[4], b: c[5], p: c[6], n: lum(c[4]) > 0.55 ? '#14142b' : '#ffffff' }); return 99 + kits.length; };
const pooled = new Set(players.map((p) => p.id)); const men = new Map<number, any>();
const keep = (p: any) => { if (!pooled.has(p.id)) men.set(p.id, { id: p.id, n: p.n, o: p.o, p: p.p, a: p.a, s: p.s, h: p.h, fk: p.fk }); return p.id; };
/** A squad is an eleven plus a bench, so that whoever gets bought at the auction can be replaced. */
const squad = (sq: Player[], c: C, o: any = {}) => {
  sq = [...sq].sort((x, y) => y.o - x.o); const b = best(sq); const rest = sq.filter((p) => !b.xi.includes(p)); const gk = rest.filter((p) => p.p === 'GK').slice(0, 2), out = rest.filter((p) => p.p !== 'GK').slice(0, o.icon ? 99 : 11);
  return { name: c[1], short: c[2], nat: c[3], kit: kit(c), f: b.f, ovr: b.t / 11, xi: b.xi.map(keep), b: [...gk, ...out].map(keep), ...o };
};
const build = (list: C[], key: 'c' | 'nat', o: (c: C) => any = () => ({})) => list.map((c) => { const sq = all.filter((p) => p[key] === c[0]).map((p) => slim({ ...p, k: [] })); if (sq.length < 16) { console.log('thin squad', c[0], sq.length); if (sq.length < 11 || !sq.some((p) => p.p === 'GK')) return null; } return squad(sq, c, o(c)); }).filter(Boolean) as any[];
const lgOf = (c: string) => Object.entries(LGN).find(([, n]) => all.some((p) => p.c === c && p.lg === n))?.[0];
const clubs = [...build(CL, 'c', (c) => ({ ucl: 1, lg: lgOf(c[0]) })), ...LG.flatMap(([id, , l]) => build(l, 'c', () => ({ lg: id })))], nations = build(NA, 'nat').sort((a, b) => b.ovr - a.ovr).slice(0, 32);
for (const [id] of LG) console.log(id, clubs.filter((c) => c.lg === id).length, clubs.filter((c) => c.lg === id).sort((a, b) => b.ovr - a.ovr).map((c) => `${c.name} ${c.ovr.toFixed(1)}`).join(', '));
// the two smallest qualifiers have no published squads, so a stand-in eleven is scaled from the weakest club; they are always the first to be replaced
const man = (id: number) => men.get(id) ?? players.find((p) => p.id === id); let sid = 0;
for (const [n, s, nat, a, b, p] of [['Slovan Bratislava', 'SLO', 'Slovakia', '#6db6e8', '#1a4fa0', 'plain'], ['Sabah', 'SAB', 'Azerbaijan', '#ffffff', '#1f9d62', 'band']] as const) {
  const w = clubs.filter((c) => c.ucl).sort((x, y) => x.ovr - y.ovr)[0]; clubs.push({ name: n, short: s, nat, kit: kit(['', '', '', '', a, b, p]), f: w.f, ovr: w.ovr - 3, ucl: 1, b: [], xi: w.xi.map((q: number, i: number) => { const m = man(q)!; return keep({ ...m, id: --sid, n: `${s} ${i + 1}`, o: m.o - 3, s: m.s.map((v: number) => v - 3) }); }) });
}
// ---- two made-up leagues of ten fixed sides
const grp = (p: Player) => (p.p === 'GK' ? 0 : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.p) ? 1 : ['ST', 'CF', 'LW', 'RW'].includes(p.p) ? 3 : 2);
const IC = K(`Brazil|Brazil Legends|BRA|Brazil|#ffdc02|#0b8f45|plain
Italy|Italy Legends|ITA|Italy|#1763c6|#ffffff|plain
Germany|Germany Legends|GER|Germany|#ffffff|#111111|band
Argentina,Uruguay,Paraguay,Mexico|Río de la Plata|RIO|Argentina|#7ec3ee|#ffffff|stripes
Netherlands,Belgium|Low Countries|LOW|Netherlands|#ff6a13|#ffffff|plain
France,Ivory Coast,Cameroon,Liberia|France & Africa|FRA|France|#1f3f94|#e8283f|plain
Spain|Spain Legends|SPA|Spain|#c60b1e|#ffc400|plain
Russia,Czechia,Ukraine,Serbia,Croatia,Romania,Bulgaria,Hungary,Poland|Eastern Stars|EST|Czechia|#5b2d86|#ffd800|sash
England|England Legends|ENG|England|#ffffff|#cf081f|plain
Portugal,Denmark,Sweden,Ireland,Wales,Scotland,Northern Ireland|Atlantic Coast|ATL|Portugal|#b3122c|#0b7a3b|halves`);
const ics = players.filter((p) => p.icon).sort((a, b) => b.o - a.o); const NEED = [1, 4, 3, 3];
const sides = IC.map((c) => { const from = c[0].split(','); const have = ics.filter((p) => from.includes(p.nat)); const sq: Player[] = []; NEED.forEach((n, g) => sq.push(...have.filter((p) => grp(p) === g).slice(0, n))); return { c, sq, have }; });
const taken = new Set(sides.flatMap((x) => x.sq)); const free = () => ics.filter((p) => !taken.has(p));
// gaps are filled from legends no side has claimed, weakest side in the list last
for (const x of sides) NEED.forEach((n, g) => { while (x.sq.filter((p) => grp(p) === g).length < n) { const p = free().filter((q) => grp(q) === g || (g === 1 && q.p === 'CDM')).sort((a, b) => Number(grp(b) === g) - Number(grp(a) === g) || a.o - b.o)[0]; if (!p) { console.log('icons short', x.c[1], g); break; } taken.add(p); x.sq.push(p); } });
for (const p of free()) { const x = sides.find((q) => q.have.includes(p)); if (x) x.sq.push(p); }
const icons10 = sides.map((x) => { return squad(x.sq, x.c, { icon: 1 }); }).sort((a, b) => b.ovr - a.ovr);
// legends are all brilliant, so the lower half turns up a little past its best: a league needs good and bad teams
icons10.forEach((c, i) => { c.d = -[0, 0, 0, 1, 1, 2, 3, 4, 5, 6][i]; });
const FN = K(`|Purple Patch FC|PUR|England|#7a2be0|#ffcf1f|plain
|Red Hot Rovers|RHR|Spain|#ff3b1f|#ffcf1f|sash
|Hat-trick Heroes|HAT|France|#111111|#1fd18a|hoops
|Top Bins Town|TOP|Italy|#00b3ff|#ffffff|halves
|Clean Sheet City|CSC|Germany|#ffffff|#00a86b|plain
|Nutmeg United|NUT|Brazil|#0b8f45|#ffdc02|stripes
|Injury Time FC|INJ|Portugal|#d9111f|#ffffff|checks
|Route One Athletic|R1A|Scotland|#14294f|#ff7a1a|band
|Near Post Wanderers|NPW|Netherlands|#ff7a1a|#ffffff|stripes
|Sunday Morning Stars|SUN|Wales|#6db6e8|#7a1137|halves`);
const up = (f = 0) => (f >= 9.5 ? 4 : f >= 9 ? 3 : f >= 8.2 ? 2 : f >= 7.4 ? 1 : 0); const fm = players.filter((p) => p.k.includes('form')).map((p) => ({ ...p, o: Math.min(97, p.o + up(p.f)) })).sort((a, b) => b.o - a.o || a.id - b.id);
const form10 = FN.map((c, i) => { const sq: Player[] = []; for (const [pos, n] of [[['GK'], 1], [['LB', 'LWB'], 1], [['RB', 'RWB'], 1], [['CB'], 2], [['CDM', 'CM', 'CAM', 'LM', 'RM'], 3], [['LW', 'RW', 'CF'], 2], [['ST'], 1]] as [string[], number][]) { const l = fm.filter((p) => pos.includes(p.p)); const at = Math.floor(l.length / 10) * i; const t = l.slice(at, at + Math.max(n + 1, Math.floor(l.length / 10))); sq.push(...t.slice(0, n + 2)); if (t.length < n) console.log('form short', c[1], pos, t.length); } return squad(sq, c, {}); });
console.log('icons10', icons10.map((c) => `${c.name} ${c.ovr.toFixed(1)}/${c.xi.length + c.b.length}`).join(', ')); console.log('form10', form10.map((c) => `${c.name} ${c.ovr.toFixed(1)}/${c.xi.length + c.b.length}`).join(', '));
console.log('clubs', clubs.map((c) => `${c.name} ${c.ovr.toFixed(1)} ${c.f}`).join(', ')); console.log('nations', nations.map((c) => `${c.name} ${c.ovr.toFixed(1)}`).join(', '));
const FL: Record<string, string> = J('flagcodes.json'); const used = new Set([...players.map((p) => p.nat), ...clubs.map((c) => c.nat), ...icons10.map((c) => c.nat), ...form10.map((c) => c.nat), ...nations.map((n) => n.name === 'USA' ? 'United States' : n.name === 'Türkiye' ? 'Turkey' : n.name)]);
const flags: Record<string, string> = {}; for (const n of used) { if (FL[n]) flags[n] = FL[n]; else console.log('no flag', n); } flags['USA'] = 'us'; flags['Türkiye'] = 'tr';
fs.mkdirSync('public/data', { recursive: true }); fs.writeFileSync('public/data/game.json', JSON.stringify({ players, world: { clubs, nations, icons: icons10, form: form10, men: [...men.values()], kits }, flags }));
const cr = players.filter((p) => p.img).map((p) => { const q = photos[p.id]; return [p.n, q.file, q.by, q.lic, q.url]; }); fs.writeFileSync('public/data/credits.json', JSON.stringify(cr));
console.log('players', players.length, 'photos', cr.length, 'json', fs.statSync('public/data/game.json').size);
