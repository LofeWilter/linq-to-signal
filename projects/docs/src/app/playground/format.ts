import type { Plain } from './engine';

type Special = Extract<Plain, { readonly $: string }>;
const isSpecial = (v: Plain): v is Special => typeof v === 'object' && v !== null && '$' in v;

/** A value on one line, the way a console prints it. */
export function inline(v: Plain): string {
  if (v === null) return 'null';
  if (typeof v === 'string') return `'${v.replace(/'/g, "\\'")}'`;
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
  if (isSpecial(v)) {
    switch (v.$) {
      case 'undefined':
        return 'undefined';
      case 'function':
        return `ƒ ${v.name}`;
      case 'map':
        return `Map { ${v.entries.map(([k, x]) => `${inline(k)} => ${inline(x)}`).join(', ')} }`;
      case 'set':
        return `Set { ${v.values.map(inline).join(', ')} }`;
      case 'group':
        return `{ key: ${inline(v.key)}, items: ${inline(v.items)} }`;
    }
  }
  const entries = Object.entries(v as Record<string, Plain>);
  return entries.length ? `{ ${entries.map(([k, x]) => `${k}: ${inline(x)}`).join(', ')} }` : '{}';
}

/** Formats a result the way a console would, one element per line for longer lists. */
export function format(v: Plain): string {
  const one = inline(v);
  if (one.length <= 72) return one;
  if (Array.isArray(v)) return `[\n${v.map((x) => `  ${inline(x)},`).join('\n')}\n]`;
  if (isSpecial(v) && v.$ === 'map') {
    return `Map {\n${v.entries.map(([k, x]) => `  ${inline(k)} => ${inline(x)},`).join('\n')}\n}`;
  }
  if (isSpecial(v) && v.$ === 'set')
    return `Set {\n${v.values.map((x) => `  ${inline(x)},`).join('\n')}\n}`;
  return one;
}

/** A short description of a result: "Array · 2", "Map · 3", "number". */
export function describe(v: Plain): string {
  if (Array.isArray(v)) return `Array · ${v.length}`;
  if (isSpecial(v)) {
    if (v.$ === 'map') return `Map · ${v.entries.length}`;
    if (v.$ === 'set') return `Set · ${v.values.length}`;
    if (v.$ === 'undefined') return 'undefined';
    return v.$;
  }
  return v === null ? 'null' : typeof v === 'object' ? 'object' : typeof v;
}
