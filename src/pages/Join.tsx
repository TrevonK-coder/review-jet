import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Send, CheckCircle2 } from 'lucide-react';
import { toE164 } from '../lib/phone';

type Biz = { name: string; contact_line: string | null };

// Public page a business shares (link or QR at the counter) so customers can agree to texts themselves.
const Join = () => {
    const { businessId = '' } = useParams();
    const [biz, setBiz] = useState<Biz | null>(null);
    const [loadError, setLoadError] = useState('');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [agree, setAgree] = useState(false);
    const [website, setWebsite] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);

    useEffect(() => {
        fetch(`/api/join?b=${encodeURIComponent(businessId)}`)
            .then(async (r) => {
                const j = await r.json().catch(() => ({}));
                if (!r.ok) throw new Error(j.error || 'This sign-up link is not valid.');
                setBiz(j as Biz);
            })
            .catch((e) => setLoadError(e instanceof Error ? e.message : 'This sign-up link is not valid.'));
    }, [businessId]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!toE164(phone)) return setError('Please enter a Canadian or US mobile number.');
        if (!agree) return setError('Please tick the box to agree to texts.');
        setBusy(true);
        try {
            const r = await fetch('/api/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ b: businessId, name, phone, agree, website }),
            });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
            setDone(true);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const field = 'w-full border-slate-300 rounded-xl py-3 px-3 border outline-none focus:ring-2 focus:ring-indigo-500 text-base';

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-6 sm:p-8">
                {loadError ? (
                    <p className="text-center text-slate-700">{loadError}</p>
                ) : !biz ? (
                    <p className="text-center text-slate-500">Loading…</p>
                ) : done ? (
                    <div className="text-center space-y-3">
                        <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
                        <h1 className="text-xl font-bold text-slate-900">You're signed up</h1>
                        <p className="text-sm text-slate-600">{biz.name} may now text you. Reply STOP to any message to opt out at any time.</p>
                    </div>
                ) : (
                    <>
                        <div className="flex items-center gap-3 mb-6">
                            <div className="bg-emerald-500 p-2.5 rounded-xl"><Send size={22} className="text-white" /></div>
                            <div>
                                <h1 className="text-xl font-bold text-slate-900 leading-tight">Get texts from {biz.name}</h1>
                                {biz.contact_line && <p className="text-xs text-slate-500 mt-0.5">{biz.contact_line}</p>}
                            </div>
                        </div>
                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label htmlFor="j-name" className="block text-sm font-medium text-slate-700 mb-1">Your name</label>
                                <input id="j-name" required maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
                            </div>
                            <div>
                                <label htmlFor="j-phone" className="block text-sm font-medium text-slate-700 mb-1">Mobile number</label>
                                <input id="j-phone" type="tel" required autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} placeholder="(416) 555-0123" />
                            </div>
                            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)}
                                className="hidden" name="website" />
                            <label className="flex gap-3 items-start text-sm text-slate-700">
                                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
                                <span>
                                    Yes, {biz.name} may text me about my visits, including requests for a review and occasional offers.
                                    Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help.
                                    Agreeing is not a condition of purchase.
                                </span>
                            </label>
                            {error && <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl p-3">{error}</p>}
                            <button type="submit" disabled={busy}
                                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-60">
                                {busy ? 'Signing up…' : 'Sign me up'}
                            </button>
                        </form>
                        <p className="mt-5 text-xs text-slate-500 text-center">
                            <Link className="underline" to="/sms-terms">SMS terms</Link> · <Link className="underline" to="/privacy">Privacy policy</Link>
                        </p>
                    </>
                )}
            </div>
        </div>
    );
};

export default Join;
