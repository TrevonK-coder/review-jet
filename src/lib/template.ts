export function previewMessage(template: string, opts: { business: string; contact: string; link?: string }) {
    let body = template.replace(/\[Customer Name\]/g, 'Marcus').replace(/\[Business Name\]/g, opts.business || 'Your Business');
    if (opts.link) body = body.includes('[Link]') ? body.replace(/\[Link\]/g, opts.link) : `${body} ${opts.link}`;
    else body = body.replace(/\s*\[Link\]/g, '');
    return `${body}\n${opts.business || 'Your Business'}, ${opts.contact || '[contact line]'}. Reply STOP to opt out.`;
}
