/** Touchstone 1.x S-parameter subset. Pure parsing; no filesystem or Electron. */
export function parseTouchstone(text: string, filename: string) {
  const match = /\.s(1|2|4)p$/i.exec(filename);
  if (!match) throw Error('対応形式は .s1p / .s2p / .s4p です。TXTの列は推測しません。');
  if (text.length > 8 * 1024 * 1024) throw Error('ファイルは8 MiB以内にしてください。');
  const ports = Number(match[1]);
  const factors: Record<string, number> = { HZ: 1, KHZ: 1e3, MHZ: 1e6, GHZ: 1e9 };
  let unit = 'GHZ', format = 'MA', reference = 50, option = false;
  const tokens: number[] = [];
  const numeric = (value: string) => {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))
      throw Error('数値の形式が不正です: ' + value.slice(0, 30));
    const n = Number(value);
    if (!Number.isFinite(n)) throw Error('有限の数値を指定してください。');
    return n;
  };
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.split('!')[0].trim();
    if (!line) continue;
    if (line.startsWith('[')) throw Error('Touchstone 2.xのキーワードには未対応です。');
    if (line.startsWith('#')) {
      if (option || tokens.length) throw Error('オプション行はデータの前に1行だけ指定してください。');
      option = true;
      const fields = line.slice(1).trim().toUpperCase().split(/\s+/).filter(Boolean);
      // Omitted trailing fields use the standard GHz / S / MA / R 50 defaults.
      if (fields.length > 5 || (fields[0] && !Object.hasOwn(factors, fields[0])) ||
          (fields[1] && fields[1] !== 'S') || (fields[2] && !['RI','MA','DB'].includes(fields[2])) ||
          (fields[3] && fields[3] !== 'R')) throw Error('オプションは # Hz|kHz|MHz|GHz S RI|MA|DB R 抵抗値 です。');
      unit = fields[0] || unit; format = fields[2] || format;
      if (fields[3] && !fields[4]) throw Error('Rの後に基準インピーダンスを指定してください。');
      reference = fields[4] ? numeric(fields[4]) : reference;
      if (reference <= 0) throw Error('基準インピーダンスは正の実数が必要です。');
      continue;
    }
    if (!option) throw Error('データの前に # オプション行が必要です。');
    for (const token of line.split(/\s+/)) tokens.push(numeric(token));
  }
  const width = 1 + 2 * ports * ports;
  if (!tokens.length || tokens.length % width) throw Error('データの列数が一致しません。欠損・ノイズデータは未対応です。');
  if (tokens.length / width > 20000) throw Error('この段階では20,000点まで対応しています。');
  const traces: Record<string, { frequencyHz: number; re: number; im: number }[]> = {};
  for (let row = 1; row <= ports; row++) for (let col = 1; col <= ports; col++) traces[`S${row}${col}`] = [];
  let previous = -1;
  for (let offset = 0; offset < tokens.length; offset += width) {
    const frequencyHz = tokens[offset] * factors[unit];
    if (!Number.isFinite(frequencyHz) || frequencyHz < 0 || frequencyHz <= previous)
      throw Error('周波数は0以上の有限値で、重複なく昇順にしてください。ノイズデータは未対応です。');
    previous = frequencyHz;
    for (let pair = 0; pair < ports * ports; pair++) {
      const row = ports === 2 ? pair % 2 : Math.floor(pair / ports);
      const col = ports === 2 ? Math.floor(pair / 2) : pair % ports;
      const a = tokens[offset + 1 + 2 * pair], b = tokens[offset + 2 + 2 * pair];
      if (format === 'MA' && a < 0) throw Error('MAの振幅は0以上にしてください。');
      const magnitude = format === 'DB' ? 10 ** (a / 20) : a;
      const angle = (b % 360) * Math.PI / 180;
      const re = format === 'RI' ? a : magnitude * Math.cos(angle);
      const im = format === 'RI' ? b : magnitude * Math.sin(angle);
      if (!Number.isFinite(re) || !Number.isFinite(im) || !Number.isFinite(220 + 150 * re) || !Number.isFinite(175 - 150 * im))
        throw Error('変換後の値が描画可能な数値範囲を超えています。');
      if (format === 'DB' && magnitude === 0) throw Error('DB振幅が数値範囲を下回っています。');
      traces[`S${row + 1}${col + 1}`].push({ frequencyHz, re, im });
    }
  }
  return { sourceName: filename, ports, format, reference, unit, traces, count: tokens.length / width };
}
