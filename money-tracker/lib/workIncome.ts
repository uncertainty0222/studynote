export interface WorkTour {
  name: string;
  title: string;
  people: string;
  settle: number | null;
  payout: number | null;
  tip: number | null;
  extraPlus: number | null;
  extraMinus: number | null;
  note: string;
}
export interface WorkMonth { month: number; total: number; tours: WorkTour[]; }
export interface WorkYear { year: number; total: number; months: WorkMonth[]; }

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else inQuotes = false;
      } else cur += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur !== '' || row.length > 0) { row.push(cur); rows.push(row); }
  return rows;
}

function money(s: string | undefined): number | null {
  if (!s) return null;
  const neg = s.includes('-');
  const n = parseFloat(s.replace(/[^0-9.]/g, ''));
  if (isNaN(n)) return null;
  return neg ? -n : n;
}

type Col = 'label' | 'people' | 'settle' | 'payout' | 'tip' | 'extraPlus' | 'extraMinus' | 'note' | 'title';

// Default layout of the "workandlife" tab: A label, B 인원, E 결산, F 정산, G 팁, H 그외(+), I 그외(-), J 비고, K 공개제목.
const DEFAULT_COLS: Record<Col, number> = { label: 0, people: 1, settle: 4, payout: 5, tip: 6, extraPlus: 7, extraMinus: 8, note: 9, title: 10 };
const TITLE_HEADERS = ['공개제목', '제목', '표시명', '투어명', '행사명', 'title', 'tên'];

// Columns are located by their header text, so inserting a column anywhere doesn't shift the numbers.
function findColumns(header: string[]): Record<Col, number> {
  const norm = header.map(h => h.replace(/\s/g, '').toLowerCase());
  const first = (pred: (h: string) => boolean) => norm.findIndex(pred);
  const cols = { ...DEFAULT_COLS };
  const set = (k: Col, i: number) => { if (i >= 0) cols[k] = i; };
  set('label', first(h => h.startsWith('workandlife')));
  set('people', first(h => h === '인원'));
  set('settle', first(h => h === '결산'));
  set('payout', first(h => h === '정산'));
  set('tip', first(h => h === '팁'));
  set('extraPlus', first(h => h.startsWith('그외(+)') || h === '그외+'));
  set('extraMinus', first(h => h.startsWith('그외(-)') || h === '그외-'));
  set('note', first(h => h.startsWith('비고')));
  set('title', first(h => TITLE_HEADERS.includes(h)));
  return cols;
}

// Rows go: year ("2025") → month ("3월"/"03월") → one row per tour, until "총결산".
export function parseWorkSheet(text: string): WorkYear[] {
  const years: WorkYear[] = [];
  let year: WorkYear | null = null;
  let month: WorkMonth | null = null;
  let c = DEFAULT_COLS;
  let headerSeen = false;
  const cell = (r: string[], k: Col) => (c[k] >= 0 ? (r[c[k]] ?? '').trim() : '');

  for (const r of parseCsv(text)) {
    if (!headerSeen) {
      const norm = r.map(h => h.replace(/\s/g, ''));
      if (norm.includes('결산') && norm.includes('정산')) { c = findColumns(r); headerSeen = true; continue; }
    }
    const label = cell(r, 'label');
    if (!label) continue;
    if (label.startsWith('총결산')) break;

    const ym = label.match(/^(\d{4})(년)?$/);
    if (ym) {
      year = { year: Number(ym[1]), total: money(cell(r, 'settle')) ?? 0, months: [] };
      years.push(year);
      month = null;
      continue;
    }
    const mm = label.match(/^0?(\d{1,2})\s*월$/);
    if (mm && year) {
      month = { month: Number(mm[1]), total: money(cell(r, 'settle')) ?? 0, tours: [] };
      year.months.push(month);
      continue;
    }
    if (month) {
      month.tours.push({
        name: label,
        title: cell(r, 'title'),
        people: cell(r, 'people'),
        settle: money(cell(r, 'settle')),
        payout: money(cell(r, 'payout')),
        tip: money(cell(r, 'tip')),
        extraPlus: money(cell(r, 'extraPlus')),
        extraMinus: money(cell(r, 'extraMinus')),
        note: cell(r, 'note'),
      });
    }
  }

  for (const y of years) {
    for (const m of y.months) {
      if (!m.total && m.tours.length) m.total = m.tours.reduce((s, t) => s + (t.settle ?? 0), 0);
    }
    if (!y.total) y.total = y.months.reduce((s, m) => s + m.total, 0);
  }
  return years;
}

export function isPublishedSheetCsvUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.hostname === 'docs.google.com'
      && u.pathname.startsWith('/spreadsheets/') && u.searchParams.get('output') === 'csv';
  } catch {
    return false;
  }
}
