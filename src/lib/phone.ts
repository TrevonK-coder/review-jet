// Canada and US numbers only for now: returns +1XXXXXXXXXX or null.
export function toE164(raw: string): string | null {
    const digits = raw.replace(/\D/g, '');
    const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(ten)) return null;
    return '+1' + ten;
}

export function formatPhone(e164: string): string {
    const m = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
    return m ? `+1 (${m[1]}) ${m[2]}-${m[3]}` : e164;
}
