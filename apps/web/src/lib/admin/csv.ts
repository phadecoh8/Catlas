export type ParsedCsvRow = {
  rowNumber: number;
  cells: string[];
};

export type ParsedCsv = {
  headers: string[];
  rows: ParsedCsvRow[];
};

export function neutralizeCsvCell(value: string): string {
  const trimmedStart = value.trimStart();

  if (
    trimmedStart.startsWith('=')
    || trimmedStart.startsWith('+')
    || trimmedStart.startsWith('-')
    || trimmedStart.startsWith('@')
  ) {
    return `'${value}`;
  }

  return value;
}

function splitCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let inQuotes = false;
  let index = 0;

  const input = text.replace(/^\uFEFF/, '');

  while (index < input.length) {
    const character = input[index];

    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }

        inQuotes = false;
        index += 1;
        continue;
      }

      field += character;
      index += 1;
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
      index += 1;
      continue;
    }

    if (character === ',') {
      record.push(field);
      field = '';
      index += 1;
      continue;
    }

    if (character === '\r' || character === '\n') {
      record.push(field);
      records.push(record);
      record = [];
      field = '';
      index += 1;

      if (character === '\r' && input[index] === '\n') {
        index += 1;
      }

      continue;
    }

    field += character;
    index += 1;
  }

  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }

  return records;
}

export function parseCsv(text: string): ParsedCsv {
  const records = splitCsvRecords(text);
  const headerRecord = records[0];

  if (!headerRecord) {
    return {
      headers: [],
      rows: [],
    };
  }

  const headers = headerRecord.map((header) => {
    return header.trim();
  });
  const rows: ParsedCsvRow[] = [];

  for (let index = 1; index < records.length; index += 1) {
    const record = records[index];
    const isEmpty = record.every((cell) => {
      return cell.trim() === '';
    });

    if (isEmpty) {
      continue;
    }

    rows.push({
      rowNumber: index + 1,
      cells: record.map((cell) => {
        return cell.trim();
      }),
    });
  }

  return {
    headers,
    rows,
  };
}
