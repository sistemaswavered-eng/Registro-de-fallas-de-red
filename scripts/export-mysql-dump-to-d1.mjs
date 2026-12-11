import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SUPPORTED_TABLES = new Set([
  'analistas',
  'tipos_de_fallas',
  'equipo_hub_olt',
  'registros',
  'cierres_jornada',
]);

const TABLE_ORDER = [
  'analistas',
  'tipos_de_fallas',
  'equipo_hub_olt',
  'registros',
  'cierres_jornada',
];

function extractCorrFromIdEvento(idEvento) {
  const m = String(idEvento ?? '').trim().match(/^(?:[A-Za-z]+-[A-Za-z]+-)?(\d+)$/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

function unescapeMysqlString(sqlText, startQuoteIndex) {
  let i = startQuoteIndex + 1;
  let decoded = '';
  const len = sqlText.length;

  while (i < len) {
    const ch = sqlText[i];
    if (ch === '\\') {
      const next = sqlText[i + 1];
      if (next === undefined) break;
      if (next === 'n') decoded += '\n';
      else if (next === 'r') decoded += '\r';
      else if (next === 't') decoded += '\t';
      else if (next === 'b') decoded += '\b';
      else if (next === 'Z') decoded += '\x1a';
      else if (next === '0') decoded += '';
      else decoded += next;
      i += 2;
      continue;
    }
    if (ch === "'") {
      if (sqlText[i + 1] === "'") {
        decoded += "'";
        i += 2;
        continue;
      }
      return { value: decoded, nextIndex: i + 1 };
    }
    decoded += ch;
    i += 1;
  }

  throw new Error(`Unterminated MySQL string literal at offset ${startQuoteIndex}`);
}

function encodeSqliteLiteral(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

function skipWsAndComments(sqlText, start) {
  let i = start;
  const len = sqlText.length;
  while (i < len) {
    const ch = sqlText[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '-' && sqlText[i + 1] === '-') {
      const nl = sqlText.indexOf('\n', i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === '#') {
      const nl = sqlText.indexOf('\n', i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === '/' && sqlText[i + 1] === '*') {
      const end = sqlText.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    break;
  }
  return i;
}

function parseValueTuple(sqlText, startParenIndex) {
  let i = startParenIndex + 1;
  const values = [];
  const len = sqlText.length;

  while (i < len) {
    i = skipWsAndComments(sqlText, i);
    const ch = sqlText[i];
    if (ch === ')') {
      return { values, nextIndex: i + 1 };
    }
    if (ch === "'") {
      const str = unescapeMysqlString(sqlText, i);
      values.push({ type: 'string', value: str.value });
      i = str.nextIndex;
    } else {
      let tokenEnd = i;
      while (tokenEnd < len && sqlText[tokenEnd] !== ',' && sqlText[tokenEnd] !== ')') {
        tokenEnd++;
      }
      const rawToken = sqlText.slice(i, tokenEnd).trim();
      if (/^NULL$/i.test(rawToken)) {
        values.push({ type: 'null', value: null });
      } else if (/^-?\d+(?:\.\d+)?$/.test(rawToken)) {
        values.push({ type: 'raw', value: rawToken });
      } else {
        values.push({ type: 'raw', value: rawToken });
      }
      i = tokenEnd;
    }

    i = skipWsAndComments(sqlText, i);
    if (sqlText[i] === ',') {
      i++;
    } else if (sqlText[i] === ')') {
      return { values, nextIndex: i + 1 };
    }
  }

  throw new Error(`Unterminated VALUES tuple at offset ${startParenIndex}`);
}

export function convertMysqlDumpToD1Sql(sqlText) {
  const buckets = {
    analistas: [],
    tipos_de_fallas: [],
    equipo_hub_olt: [],
    registros: [],
    cierres_jornada: [],
  };

  const counts = {
    analistas: 0,
    equipos: 0,
    tiposFalla: 0,
    registros: 0,
    cierres: 0,
    maxCorr: 0,
  };

  let i = 0;
  const len = sqlText.length;

  while (i < len) {
    i = skipWsAndComments(sqlText, i);
    if (i >= len) break;

    const rest = sqlText.slice(i);
    const insertHeader = rest.match(
      /^INSERT\s+(?:IGNORE\s+)?INTO\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)\s*VALUES\b/i
    );

    if (!insertHeader) {
      // Advance past one token / string literal safely
      if (sqlText[i] === "'") {
        i = unescapeMysqlString(sqlText, i).nextIndex;
      } else {
        const semi = sqlText.indexOf(';', i);
        const quote = sqlText.indexOf("'", i);
        if (semi === -1 && quote === -1) break;
        if (quote !== -1 && (semi === -1 || quote < semi)) {
          i = quote;
        } else {
          i = semi + 1;
        }
      }
      continue;
    }

    const table = insertHeader[1];
    const columns = insertHeader[2]
      .split(',')
      .map((col) => col.trim().replace(/^`|`$/g, ''))
      .filter(Boolean);

    let cursor = i + insertHeader[0].length;
    const rows = [];

    while (cursor < len) {
      cursor = skipWsAndComments(sqlText, cursor);
      if (sqlText[cursor] === '(') {
        const tuple = parseValueTuple(sqlText, cursor);
        rows.push(tuple.values);
        cursor = skipWsAndComments(sqlText, tuple.nextIndex);
        if (sqlText[cursor] === ',') {
          cursor++;
          continue;
        }
      }
      if (sqlText[cursor] === ';') {
        cursor++;
        break;
      }
      break;
    }

    if (SUPPORTED_TABLES.has(table) && rows.length > 0) {
      const idEventoColIdx = columns.indexOf('id_evento');
      buckets[table].push({ columns, rows });

      if (table === 'analistas') counts.analistas += rows.length;
      else if (table === 'equipo_hub_olt') counts.equipos += rows.length;
      else if (table === 'tipos_de_fallas') counts.tiposFalla += rows.length;
      else if (table === 'cierres_jornada') counts.cierres += rows.length;
      else if (table === 'registros') {
        counts.registros += rows.length;
        if (idEventoColIdx >= 0) {
          for (const row of rows) {
            const cell = row[idEventoColIdx];
            if (cell && cell.type === 'string') {
              const corr = extractCorrFromIdEvento(cell.value);
              if (corr > counts.maxCorr) counts.maxCorr = corr;
            }
          }
        }
      }
    }

    i = cursor;
  }

  const outLines = ['-- Datos históricos exportados desde MySQL para Cloudflare D1 (SQLite)', ''];
  const CHUNK_SIZE = 50;

  for (const table of TABLE_ORDER) {
    for (const batch of buckets[table]) {
      const colList = batch.columns.join(', ');
      for (let start = 0; start < batch.rows.length; start += CHUNK_SIZE) {
        const slice = batch.rows.slice(start, start + CHUNK_SIZE);
        const tuplesSql = slice
          .map(
            (row) =>
              `(${row
                .map((cell) => (cell.type === 'raw' ? cell.value : encodeSqliteLiteral(cell.value)))
                .join(', ')})`
          )
          .join(',\n  ');
        outLines.push(`INSERT OR IGNORE INTO ${table} (${colList}) VALUES\n  ${tuplesSql};`);
      }
      outLines.push('');
    }
  }

  outLines.push(
    `INSERT INTO correlativo_secuencia (id, last_corr) VALUES (1, ${counts.maxCorr}) ` +
      'ON CONFLICT(id) DO UPDATE SET last_corr = MAX(last_corr, excluded.last_corr);'
  );

  return {
    sql: `${outLines.join('\n')}\n`,
    counts,
  };
}

function main() {
  const inputPath = path.resolve(process.cwd(), process.argv[2] || 'database/registros_noc.sql');
  const outputPath = path.resolve(process.cwd(), process.argv[3] || '.cloudflare/import-history.sql');

  const mysqlText = fs.readFileSync(inputPath, 'utf8');
  const { sql, counts } = convertMysqlDumpToD1Sql(mysqlText);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, sql, 'utf8');

  console.log(
    JSON.stringify({
      ok: true,
      inputPath,
      outputPath,
      counts,
    })
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
