import { writeFile } from 'node:fs/promises';

const SRC = 'https://davidmegginson.github.io/ourairports-data/airports.csv';

const FIX_CITY: Record<string, string> = Object.fromEntries(Object.entries({'Bucharest': 'OTP', 'Islamabad': 'ISB', 'Kraków': 'KRK', 'Honolulu': 'HNL', 'Stornoway': 'SYY', 'Kirkwall': 'KOI', 'Barra': 'BRR', 'Panama City': 'PTY', 'Muscat': 'MCT', 'Florence': 'FLR', 'Lanzarote': 'ACE', 'Santorini': 'JTR', 'Corfu': 'CFU', 'Cincinnati': 'CVG', 'Providence': 'PVD', 'Orlando Sanford': 'SFB', 'Maui': 'OGG', 'Tenerife': 'TFN', 'Malta': 'MLA', 'Rhodes': 'RHO', 'Madeira': 'FNC', 'Ponta Delgada': 'PDL', 'Bastia': 'BIA', 'Ajaccio': 'AJA', 'Quebec City': 'YQB', 'Churchill': 'YYQ', 'Thompson': 'YTH', 'Whitehorse': 'YXY', 'Bodø': 'BOO', 'Tromsø': 'TOS', 'Stavanger': 'SVG', 'Bergen': 'BGO', 'Vigo': 'VGO', 'Pamplona': 'PNA', 'Curaçao': 'CUR', 'Hurghada': 'HRG', 'Antalya': 'AYT', 'Marrakesh': 'RAK', 'Larnaca': 'LCA', 'Varna': 'VAR', 'Windhoek': 'WDH', 'Guadeloupe': 'PTP', 'Martinique': 'FDF', 'Réunion': 'RUN', 'Almaty': 'ALA', 'Colombo': 'CMB', 'Rio de Janeiro': 'SDU', 'Brasília': 'BSB', 'Campinas': 'VCP', 'Monterrey': 'MTY', 'Guadalajara': 'GDL', 'Kota Kinabalu': 'BKI', 'Cebu': 'CEB', 'Bali': 'DPS', 'Jakarta': 'CGK', 'Sharjah': 'SHJ', 'Perth': 'PER', 'Auckland': 'AKL', 'Wellington': 'WLG'}).map(([c, code]) => [code, c]));
const METRO: Record<string, string> = {
  Tokyo: 'NRT HND', 'New York': 'JFK EWR LGA', Paris: 'CDG ORY BVA', Milan: 'LIN MXP BGY', London: 'LHR LGW STN LTN LCY SEN',
  Rome: 'FCO CIA', Washington: 'IAD DCA BWI', Osaka: 'KIX ITM', Seoul: 'ICN GMP', Chicago: 'ORD MDW', Stockholm: 'ARN BMA NYO',
  Oslo: 'OSL TRF', Venice: 'VCE TSF', Brussels: 'BRU CRL', Frankfurt: 'FRA HHN', Shanghai: 'PVG SHA', Beijing: 'PEK PKX',
  Istanbul: 'IST SAW', 'São Paulo': 'GRU CGH VCP', 'Buenos Aires': 'EZE AEP', Toronto: 'YYZ YTZ', Montreal: 'YUL', Dubai: 'DXB DWC',
  Bangkok: 'BKK DMK', Jakarta: 'CGK', Sydney: 'SYD', Melbourne: 'MEL', Edinburgh: 'EDI', Manchester: 'MAN', Dublin: 'DUB',
  Amsterdam: 'AMS', Munich: 'MUC', Zurich: 'ZRH', Geneva: 'GVA', Vienna: 'VIE', Lisbon: 'LIS', Madrid: 'MAD', Athens: 'ATH',
  Copenhagen: 'CPH', Helsinki: 'HEL', Warsaw: 'WAW WMI', Prague: 'PRG', Budapest: 'BUD', Berlin: 'BER', Hamburg: 'HAM',
  Düsseldorf: 'DUS', Cologne: 'CGN', Nice: 'NCE', Lyon: 'LYS', Marseille: 'MRS', Naples: 'NAP', Málaga: 'AGP', Palma: 'PMI',
  'Los Angeles': 'LAX', 'San Francisco': 'SFO', Miami: 'MIA', 'Fort Lauderdale': 'FLL', Boston: 'BOS', Dallas: 'DFW DAL',
  Houston: 'IAH HOU', Atlanta: 'ATL', Denver: 'DEN', Seattle: 'SEA', 'Las Vegas': 'LAS', Orlando: 'MCO', Vancouver: 'YVR',
  Calgary: 'YYC', 'Mexico City': 'MEX NLU', Cancún: 'CUN', Doha: 'DOH', Singapore: 'SIN', 'Hong Kong': 'HKG', Delhi: 'DEL',
  Mumbai: 'BOM', Taipei: 'TPE TSA', 'Kuala Lumpur': 'KUL', 'Saint-Denis, Réunion': 'RUN', Tenerife: 'TFS TFN', 'Gran Canaria': 'LPA'
};
const TOP = new Set(
  ('LHR CDG AMS FRA MAD BCN FCO MUC IST DXB JFK LAX ORD ATL DFW DEN SFO SEA MIA BOS EWR YYZ YVR YUL HND NRT ICN SIN HKG BKK SYD ' +
    'DOH DUB LGW ZRH VIE CPH OSL ARN HEL LIS ATH MXP BER PEK PVG DEL BOM MEX GRU LAS MCO IAD MAN EDI BRU GVA PMI AGP NCE ORY VCE ' +
    'LGA KIX GMP STN').split(' ')
);

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const metro = new Map<string, string>();
for (const [city, codes] of Object.entries(METRO)) for (const c of codes.split(' ')) metro.set(c, city);
for (const [code, city] of Object.entries(FIX_CITY)) metro.set(code, city);

const text = await (await fetch(SRC)).text();
const [head, ...rows] = parseCsv(text);
if (!head) throw new Error('empty csv');
const col = (n: string): number => head.indexOf(n);
const I = { type: col('type'), name: col('name'), lat: col('latitude_deg'), lon: col('longitude_deg'), country: col('iso_country'),
  muni: col('municipality'), sched: col('scheduled_service'), iata: col('iata_code'), kw: col('keywords') };

type Row = [string, string, string, string, number, number, number, string];
const out: Row[] = [];
for (const r of rows) {
  const g = (i: number): string => r[i] ?? '';
  const type = g(I.type);
  const code = g(I.iata);
  if ((type !== 'large_airport' && type !== 'medium_airport') || g(I.sched) !== 'yes' || code.length !== 3) continue;
  const muni = g(I.muni);
  const city = metro.get(code) ?? (muni.replace(/\s*\(.*?\)\s*/g, ' ').trim().split(',').pop()?.trim() || g(I.name));
  let kw = g(I.kw).split(',').map(k => k.trim()).filter(k => /^[A-Za-zÀ-ÿ .'-]{3,30}$/.test(k)).join(' ');
  if (muni && muni !== city) kw = `${muni} ${kw}`;
  const rank = TOP.has(code) ? 2 : type === 'large_airport' ? 1 : 0;
  const name = g(I.name).replace(' International Airport', '').replace(' Airport', '');
  out.push([code, name, city, g(I.country), Math.round(+g(I.lat) * 1000) / 1000, Math.round(+g(I.lon) * 1000) / 1000, rank, kw.slice(0, 100).toLowerCase()]);
}
out.sort((a, b) => b[6] - a[6] || a[0].localeCompare(b[0]));
await writeFile('src/data/airports.json', JSON.stringify(out));
console.log(`${out.length} airports`);
