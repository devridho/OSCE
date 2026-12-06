export type AngleMode = 'DEG' | 'RAD';
export type DisplayMode = 'NORM' | 'FIX2' | 'FIX4' | 'SCI';

export interface CalcHistoryItem {
  id: string;
  expression: string;
  result: string;
  rawValue: number;
  angleMode: AngleMode;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' | '!' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'exp',
  'pow10',
  'inv',
  'nthroot',
]);

function normalizeExpression(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√/g, 'sqrt')
    .replace(/∛\(/g, 'cbrt(')
    .replace(/∛/g, 'cbrt')
    .replace(/sin⁻¹/g, 'asin')
    .replace(/cos⁻¹/g, 'acos')
    .replace(/tan⁻¹/g, 'atan')
    .replace(/10\^\(/g, 'pow10(')
    .replace(/e\^\(/g, 'exp(')
    .replace(/,/g, '.');
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number (including decimals and scientific notation like 1.5E-3 or 2e4)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < len && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          if (hasDot) break;
          hasDot = true;
        }
        numStr += input[i];
        i++;
      }
      // Scientific notation exponent with capital E (or lowercase e followed by +/- and digit)
      if (i < len && (input[i] === 'E' || (input[i] === 'e' && /[+-0-9]/.test(input[i + 1] || '')))) {
        const expMarker = input[i];
        let lookahead = i + 1;
        let expStr = expMarker;
        if (lookahead < len && (input[lookahead] === '+' || input[lookahead] === '-')) {
          expStr += input[lookahead];
          lookahead++;
        }
        let expDigits = '';
        while (lookahead < len && /[0-9]/.test(input[lookahead])) {
          expDigits += input[lookahead];
          lookahead++;
        }
        if (expDigits.length > 0) {
          numStr += expStr + expDigits;
          i = lookahead;
        }
      }

      const parsed = Number(numStr);
      if (Number.isNaN(parsed)) {
        throw new Error('Angka tidak valid');
      }
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    // Identifiers (functions, constants, Ans)
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < len && /[a-zA-Z0-9_]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      // Special handling when someone types 'E' as standalone scientific multiplier
      if (ident === 'E') {
        tokens.push({ type: 'op', value: '*' });
        tokens.push({ type: 'number', value: 10 });
        tokens.push({ type: 'op', value: '^' });
      } else {
        tokens.push({ type: 'ident', value: ident.toLowerCase() });
      }
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '!' || ch === '%') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if (ch === ';') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    throw new Error(`Karakter tidak dikenali: ${ch}`);
  }

  return insertImplicitMultiplication(tokens);
}

function isValueEnding(tok: Token): boolean {
  if (tok.type === 'number' || tok.type === 'rparen') return true;
  if (tok.type === 'op' && (tok.value === '!' || tok.value === '%')) return true;
  if (tok.type === 'ident' && !FUNCTIONS.has(tok.value)) return true;
  return false;
}

function isValueStarting(tok: Token): boolean {
  return tok.type === 'number' || tok.type === 'lparen' || tok.type === 'ident';
}

function insertImplicitMultiplication(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const curr = tokens[i];
    if (out.length > 0) {
      const prev = out[out.length - 1];
      if (isValueEnding(prev) && isValueStarting(curr)) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(curr);
  }
  return out;
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('Faktorial hanya untuk bilangan bulat ≥ 0');
  }
  if (n > 170) return Infinity;
  let acc = 1;
  for (let k = 2; k <= n; k++) acc *= k;
  return acc;
}

export function evaluateScientificExpression(
  rawExpression: string,
  angleMode: AngleMode = 'DEG',
  lastAnswer = 0,
): number {
  const trimmed = rawExpression.trim();
  if (!trimmed) return 0;

  let normalized = normalizeExpression(trimmed);

  // Auto-close missing right parentheses (Casio-style ergonomics)
  let openCount = 0;
  for (const ch of normalized) {
    if (ch === '(') openCount++;
    else if (ch === ')') openCount--;
  }
  if (openCount > 0) {
    normalized += ')'.repeat(openCount);
  }

  const tokens = tokenize(normalized);
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const toRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parseUnary();
        if (tok.value === '/') {
          if (right === 0) throw new Error('Pembagian dengan nol');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower(): number {
    let base = parsePostfix();
    const tok = peek();
    if (tok && tok.type === 'op' && tok.value === '^') {
      consume();
      // Right-associative exponentiation, allowing unary sign on exponent (e.g. 10^-3)
      const exp = parseUnary();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && tok.value === '!') {
        consume();
        val = factorial(val);
      } else if (tok && tok.type === 'op' && tok.value === '%') {
        consume();
        val = val / 100;
      } else {
        break;
      }
    }
    return val;
  }

  function applyFunction(name: string, args: number[]): number {
    const x = args[0];
    switch (name) {
      case 'sin': {
        const res = Math.sin(toRad(x));
        return Math.abs(res) < 1e-15 ? 0 : res;
      }
      case 'cos': {
        const res = Math.cos(toRad(x));
        return Math.abs(res) < 1e-15 ? 0 : res;
      }
      case 'tan': {
        if (angleMode === 'DEG' && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) {
          throw new Error('Tidak terdefinisi');
        }
        const res = Math.tan(toRad(x));
        return Math.abs(res) < 1e-15 ? 0 : res;
      }
      case 'asin':
        if (x < -1 || x > 1) throw new Error('Domain asin [-1, 1]');
        return fromRad(Math.asin(x));
      case 'acos':
        if (x < -1 || x > 1) throw new Error('Domain acos [-1, 1]');
        return fromRad(Math.acos(x));
      case 'atan':
        return fromRad(Math.atan(x));
      case 'sinh':
        return Math.sinh(x);
      case 'cosh':
        return Math.cosh(x);
      case 'tanh':
        return Math.tanh(x);
      case 'log':
        if (x <= 0) throw new Error('Domain log > 0');
        return Math.log10(x);
      case 'ln':
        if (x <= 0) throw new Error('Domain ln > 0');
        return Math.log(x);
      case 'sqrt':
        if (x < 0) throw new Error('Akar bilangan negatif');
        return Math.sqrt(x);
      case 'cbrt':
        return Math.cbrt(x);
      case 'abs':
        return Math.abs(x);
      case 'exp':
        return Math.exp(x);
      case 'pow10':
        return Math.pow(10, x);
      case 'inv':
        if (x === 0) throw new Error('Pembagian dengan nol');
        return 1 / x;
      case 'nthroot': {
        if (args.length < 2) throw new Error('Butuh 2 argumen');
        const [n, val] = args;
        if (n === 0) throw new Error('Orde akar tidak boleh 0');
        if (val < 0 && n % 2 !== 0) return -Math.pow(-val, 1 / n);
        if (val < 0) throw new Error('Akar genap bilangan negatif');
        return Math.pow(val, 1 / n);
      }
      default:
        throw new Error(`Fungsi tidak dikenal: ${name}`);
    }
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) {
      throw new Error('Ekspresi belum lengkap');
    }

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseExpression();
      const next = peek();
      if (!next || next.type !== 'rparen') {
        throw new Error('Tanda kurung tidak seimbang');
      }
      consume();
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      const name = tok.value;

      if (name === 'ans') {
        return lastAnswer;
      }

      if (name in CONSTANTS) {
        return CONSTANTS[name];
      }

      if (FUNCTIONS.has(name)) {
        const next = peek();
        if (next && next.type === 'lparen') {
          consume();
          const args: number[] = [];
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
          if (peek()?.type !== 'rparen') {
            throw new Error('Kurung fungsi tidak ditutup');
          }
          consume();
          return applyFunction(name, args);
        }
        // Allow shorthand like sqrt9 or sin30
        const arg = parseUnary();
        return applyFunction(name, [arg]);
      }

      throw new Error(`Simbol tidak dikenal: ${name}`);
    }

    throw new Error('Sintaks tidak valid');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Sintaks tidak valid');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Hasil tak terhingga / tidak terdefinisi');
  }
  return result;
}

export function formatScientificResult(value: number, mode: DisplayMode = 'NORM'): string {
  if (!Number.isFinite(value)) return 'Error';
  // Clean tiny floating-point zero drift
  const cleaned = Math.abs(value) < 1e-14 ? 0 : value;

  if (mode === 'FIX2') {
    return cleaned.toFixed(2);
  }
  if (mode === 'FIX4') {
    return cleaned.toFixed(4);
  }
  if (mode === 'SCI') {
    if (cleaned === 0) return '0.0000e+0';
    return cleaned.toExponential(4);
  }

  // NORM mode: smart scientific threshold + clean precision
  const absVal = Math.abs(cleaned);
  if (cleaned === 0) return '0';
  if (absVal >= 1e10 || absVal < 1e-6) {
    return cleaned.toExponential(5).replace(/\.?0+e/, 'e');
  }
  // Round to 10 significant digits to eliminate IEEE-754 noise (e.g., 0.1 + 0.2 = 0.3)
  const rounded = Number(cleaned.toPrecision(10));
  return String(rounded);
}
