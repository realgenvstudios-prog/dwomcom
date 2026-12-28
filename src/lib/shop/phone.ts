// Ghana numbers, typed any common way: "024 412 3456", "0244123456",
// "+233 24 412 3456", "233244123456". Returns +233XXXXXXXXX or null.
export function ghanaPhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, '');
  if (d.startsWith('+233')) d = d.slice(4);
  else if (d.startsWith('00233')) d = d.slice(5);
  else if (d.startsWith('233') && d.length === 12) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[2-5]\d{8}$/.test(d) ? `+233${d}` : null;
}

/** +233244123456 -> 024 412 3456 */
export function prettyPhone(e164: string): string {
  const d = e164.replace(/^\+233/, '0');
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : e164;
}
