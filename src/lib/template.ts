// Kept in step with fill() in api/_send.js, which builds the real text.
export function previewMessage(template: string, opts: { business: string; contact: string; link?: string }) {
    const business = opts.business || 'Your Business';
    let body = template.replace(/\[Customer Name\]/g, 'Marcus').replace(/\[Business Name\]/g, business);
    if (opts.link) body = body.includes('[Link]') ? body.replace(/\[Link\]/g, opts.link) : `${body} ${opts.link}`;
    else body = body.replace(/\s*\[Link\]/g, '');
    const contact = opts.contact || '[contact line]';
    const who = body.includes(business) ? contact : `${business}, ${contact}`;
    return `${body}\n${who}. Reply STOP to opt out.`;
}

// SMS billing: a text in the GSM-7 alphabet fits 160 characters in one segment, or 153 per segment when
// split. One character outside it (an emoji, curly quotes, an em dash) switches the whole text to
// UCS-2: 70 characters, or 67 per segment.
const GSM7 = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM7_EXT = '^{}\\[~]|€'; // count as 2

export function segmentInfo(text: string) {
    let units = 0;
    const odd: string[] = [];
    for (const ch of text) {
        if (GSM7.includes(ch)) units += 1;
        else if (GSM7_EXT.includes(ch)) units += 2;
        else if (!odd.includes(ch)) odd.push(ch);
    }
    if (odd.length) {
        const length = text.length; // UTF-16 units: an emoji counts as 2
        return { length, segments: length <= 70 ? 1 : Math.ceil(length / 67), unicode: true, odd };
    }
    return { length: units, segments: units <= 160 ? 1 : Math.ceil(units / 153), unicode: false, odd };
}
