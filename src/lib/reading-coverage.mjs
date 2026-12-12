import ledger from '../../docs/source-verification/reading-ledger.md?raw';

// 只取「顺序覆盖」表的实读说明。底本说明、下一页和单条出处都可能提到更晚的话数。
const section = ledger.split(/^##\s+顺序覆盖\s*$/m)[1]?.split(/^##\s/m)[0] ?? '';
const rows = section.split(/\r?\n/).filter(line => line.startsWith('|'))
  .map(line => line.slice(1, line.lastIndexOf('|')).split('|').map(cell => cell.trim()));
const volumeColumn = rows[0]?.indexOf('卷') ?? -1;
const coverageColumn = rows[0]?.findIndex(cell => cell.includes('话') && cell.includes('非正篇')) ?? -1;
export const readings = rows.slice(2)
  .filter(row => row[volumeColumn] && row[coverageColumn])
  .map(row => ({ volume: row[volumeColumn], coverage: row[coverageColumn] }));

const latest = readings.at(-1);
// 仅在台账明确标记读完或读至某话时给出话数，其余措辞保留在分卷记录中。
const completed = [...(latest?.coverage.matchAll(/第\s*([\d.]+(?:\s*[–—~～至到-]\s*[\d.]+)?)\s*话(?:已)?(?:读完|读毕)/g) ?? [])].at(-1);
const partial = latest?.coverage.match(/第\s*([\d.]+)\s*话(?:已)?(?:读至|读到|未完|开篇|开场)/);
export const readingProgress = [
  completed && `逐页校勘已读至第 ${completed[1].split(/\s*[–—~～至到-]\s*/).at(-1)} 话`,
  partial && `第 ${partial[1]} 话已部分收录`,
  completed && latest.coverage.includes('待复核') && '部分分篇待复核',
].filter(Boolean).join('，') || (latest ? `逐页校勘已记录至第 ${latest.volume} 卷` : '逐页校勘进度见编纂台账');
