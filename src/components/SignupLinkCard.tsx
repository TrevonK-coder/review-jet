import { useEffect, useState } from 'react';
import { QrCode, Copy, Download } from 'lucide-react';
import { toast } from 'sonner';

// Shows the business's public opt-in page as a link and a printable QR code for the counter.
const SignupLinkCard = ({ businessId, businessName }: { businessId: string; businessName: string }) => {
    const link = `${window.location.origin}/join/${businessId}`;
    const [qr, setQr] = useState('');

    useEffect(() => {
        let alive = true;
        import('qrcode')
            .then((QR) => QR.toDataURL(link, { width: 512, margin: 2, errorCorrectionLevel: 'M' }))
            .then((url) => { if (alive) setQr(url); })
            .catch(() => undefined);
        return () => { alive = false; };
    }, [link]);

    const copy = async () => {
        try { await navigator.clipboard.writeText(link); toast.success('Link copied'); } catch { toast.error('Copy failed, select the link instead'); }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
                <QrCode size={20} className="text-indigo-600" />
                <h2 className="text-lg font-medium text-slate-900">Customer sign-up link</h2>
            </div>
            <div className="p-6 flex flex-col md:flex-row gap-6">
                {qr && <img src={qr} alt={`QR code for ${businessName}'s text sign-up page`} className="w-40 h-40 self-center md:self-start border border-slate-200 rounded-xl" />}
                <div className="space-y-3 min-w-0 flex-1">
                    <p className="text-sm text-slate-600">
                        Put this QR code at the counter or share the link. Customers add their own number and tick a box to agree to texts,
                        which records express consent (needed for offers). Twilio also asks for this link as proof of opt-in when you register your number.
                    </p>
                    <code className="block font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 break-all">{link}</code>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={copy} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50">
                            <Copy size={16} /> Copy link
                        </button>
                        {qr && (
                            <a href={qr} download="reviewjet-signup-qr.png" className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50">
                                <Download size={16} /> Download QR
                            </a>
                        )}
                        <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center px-3 py-2 rounded-xl text-sm font-medium text-indigo-600 hover:underline">Open page</a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SignupLinkCard;
