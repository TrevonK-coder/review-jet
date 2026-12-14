import React, { useState } from 'react';
import { useStore, type Customer, type MessageKind, type Consent } from '../store';
import { Send, UserPlus, Search, Phone, History, Ban, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { toE164, formatPhone } from '../lib/phone';

const DAY = 86400000;

const statusStyle: Record<Customer['status'], [string, string]> = {
    pending: ['Pending', 'bg-slate-100 text-slate-800'],
    sent: ['Review Sent', 'bg-emerald-100 text-emerald-800'],
    follow_up_sent: ['Followed Up', 'bg-orange-100 text-orange-800'],
    offer_sent: ['Offer Sent', 'bg-indigo-100 text-indigo-800'],
    replied: ['Replied', 'bg-blue-100 text-blue-800'],
    opted_out: ['Opted Out', 'bg-red-100 text-red-800'],
    failed: ['Not Delivered', 'bg-red-100 text-red-800'],
};

const StatusBadge = ({ status }: { status: Customer['status'] }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle[status][1]}`}>
        {statusStyle[status][0]}
    </span>
);

// Which send button to show. The server enforces the same rules.
function nextAction(c: Customer): { kind: MessageKind; label: string } | null {
    if (c.opted_out_at) return null;
    if (c.status === 'pending' || c.status === 'failed') return { kind: 'review', label: 'Send Review' };
    if (c.status === 'sent' && c.last_sent_at && Date.now() - new Date(c.last_sent_at).getTime() >= 3 * DAY) {
        return { kind: 'followup', label: 'Follow Up' };
    }
    return null;
}

const Customers = () => {
    const customers = useStore((s) => s.customers);
    const business = useStore((s) => s.business);
    const twilio = useStore((s) => s.twilio);
    const recordVisit = useStore((s) => s.recordVisit);
    const send = useStore((s) => s.send);
    const markOptedOut = useStore((s) => s.markOptedOut);
    const deleteCustomer = useStore((s) => s.deleteCustomer);

    const [isAdding, setIsAdding] = useState(false);
    const [newName, setNewName] = useState('');
    const [newPhone, setNewPhone] = useState('');
    const [newService, setNewService] = useState('');
    const [consent, setConsent] = useState<Consent | ''>('');
    const [consentNote, setConsentNote] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);

    const isPro = business?.plan === 'pro';

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const phone = toE164(newPhone);
        if (!phone) return toast.error('Enter a Canadian or US mobile number, like (416) 555-0123.');
        if (!consent) return toast.error('Choose how this customer agreed to texts.');
        try {
            const c = await recordVisit({ name: newName.trim(), phone, service: newService, consent, consentNote });
            setNewName(''); setNewPhone(''); setNewService(''); setConsent(''); setConsentNote('');
            setIsAdding(false);
            toast.success(c.visit_count > 1 ? `Visit #${c.visit_count} logged for ${c.name}` : 'Customer added');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Could not save customer');
        }
    };

    const handleSend = async (c: Customer, kind: MessageKind) => {
        if (!twilio) return toast.error('Connect your Twilio account in Settings first.');
        setBusyId(c.id);
        const label = kind === 'offer' ? 'offer' : kind === 'followup' ? 'follow-up' : 'review request';
        try {
            await send(c.id, kind);
            toast.success(`${label[0].toUpperCase()}${label.slice(1)} sent to ${c.name}`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to send');
        } finally {
            setBusyId(null);
        }
    };

    const handleOptOut = async (c: Customer) => {
        if (!window.confirm(`Mark ${c.name} as opted out? ReviewJet will never text this number again for your business.`)) return;
        try { await markOptedOut(c); toast.success(`${c.name} opted out`); } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed'); }
    };

    const handleDelete = async (c: Customer) => {
        if (!window.confirm(`Delete ${c.name}? Their message history stays for your records.`)) return;
        try { await deleteCustomer(c.id); toast.success('Customer deleted'); } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed'); }
    };

    const q = searchTerm.toLowerCase();
    const filtered = customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(searchTerm.replace(/\D/g, '') || '§'));
    const list = searchTerm ? filtered : customers;

    const Actions = ({ c, inTable = false }: { c: Customer; inTable?: boolean }) => {
        const action = nextAction(c);
        const busy = busyId === c.id;
        return (
            <div className="flex items-center justify-end gap-2 flex-wrap md:flex-nowrap">
                {isPro && c.visit_count > 1 && c.consent === 'express' && !c.opted_out_at && c.status !== 'offer_sent' && (
                    <button onClick={() => handleSend(c, 'offer')} disabled={busy}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50">
                        Send Offer
                    </button>
                )}
                {action ? (
                    <button onClick={() => handleSend(c, action.kind)} disabled={busy}
                        className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50 ${action.kind === 'followup'
                            ? 'text-white bg-orange-500 hover:bg-orange-600'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'}`}>
                        <Send size={14} className="mr-1.5" />
                        {busy ? 'Sending…' : action.label}
                    </button>
                ) : inTable ? null : (
                    <StatusBadge status={c.status} />
                )}
                {!c.opted_out_at && (
                    <button onClick={() => handleOptOut(c)} title="Mark opted out" aria-label={`Mark ${c.name} opted out`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"><Ban size={16} /></button>
                )}
                <button onClick={() => handleDelete(c)} title="Delete customer" aria-label={`Delete ${c.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
            </div>
        );
    };

    const field = 'w-full border-slate-300 rounded-xl py-2 px-3 border outline-none focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm';

    return (
        <div className="space-y-6 pb-24 md:pb-0">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
                <button onClick={() => setIsAdding(!isAdding)}
                    className="inline-flex items-center justify-center px-4 py-2 rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700">
                    <UserPlus size={18} className="mr-2" /> Log a visit
                </button>
            </div>

            {!twilio && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-xl p-4">
                    Texts are off until you connect your Twilio account in Settings.
                </div>
            )}

            {isAdding && (
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                    <h3 className="text-lg font-medium text-slate-900 mb-1">Log a visit</h3>
                    <p className="text-sm text-slate-500 mb-4">A number already on file counts as a return visit.</p>
                    <form onSubmit={handleAdd} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label htmlFor="c-name" className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                                <input id="c-name" type="text" required maxLength={120} value={newName} onChange={(e) => setNewName(e.target.value)} className={field} placeholder="John Doe" />
                            </div>
                            <div>
                                <label htmlFor="c-phone" className="block text-sm font-medium text-slate-700 mb-1">Mobile number</label>
                                <input id="c-phone" type="tel" required value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className={field} placeholder="(416) 555-0123" />
                            </div>
                            <div>
                                <label htmlFor="c-service" className="block text-sm font-medium text-slate-700 mb-1">Service (optional)</label>
                                <input id="c-service" type="text" maxLength={160} value={newService} onChange={(e) => setNewService(e.target.value)} className={field} placeholder="Haircut / Dinner" />
                            </div>
                        </div>
                        <fieldset>
                            <legend className="block text-sm font-medium text-slate-700 mb-2">How did they agree to texts?</legend>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <label className={`flex gap-3 p-3 rounded-xl border cursor-pointer ${consent === 'express' ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200'}`}>
                                    <input type="radio" name="consent" value="express" checked={consent === 'express'} onChange={() => setConsent('express')} className="mt-1" />
                                    <span className="text-sm"><span className="font-medium text-slate-900">They said yes to texts</span><br />
                                        <span className="text-slate-500">Asked at the counter, signed a form or ticked a box. Needed for offers.</span></span>
                                </label>
                                <label className={`flex gap-3 p-3 rounded-xl border cursor-pointer ${consent === 'implied' ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200'}`}>
                                    <input type="radio" name="consent" value="implied" checked={consent === 'implied'} onChange={() => setConsent('implied')} className="mt-1" />
                                    <span className="text-sm"><span className="font-medium text-slate-900">They just bought from us</span><br />
                                        <span className="text-slate-500">Paying customer who gave their number. Review requests only, for 2 years.</span></span>
                                </label>
                            </div>
                            <input type="text" maxLength={300} value={consentNote} onChange={(e) => setConsentNote(e.target.value)}
                                className={`${field} mt-3`} placeholder="Consent note (optional), e.g. 'Signed sign-up sheet 14 Dec'" aria-label="Consent note" />
                        </fieldset>
                        <div className="flex justify-end">
                            <button type="submit" className="w-full sm:w-auto px-6 py-2 bg-slate-900 text-white rounded-xl hover:bg-slate-800">Save</button>
                        </div>
                    </form>
                </div>
            )}

            {customers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 border-dashed p-12 text-center">
                    <div className="mx-auto h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <History className="h-8 w-8 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-900">No customers yet</h3>
                    <p className="mt-1 text-sm text-slate-500 mb-6">Log a visit to start sending review requests.</p>
                    <button onClick={() => setIsAdding(true)}
                        className="inline-flex items-center px-4 py-2 border border-slate-300 rounded-xl text-sm font-medium text-slate-700 bg-white hover:bg-slate-50">
                        <UserPlus size={18} className="mr-2" /> Log the first visit
                    </button>
                </div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-200">
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search className="h-5 w-5 text-slate-400" />
                            </div>
                            <input type="search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} aria-label="Search customers"
                                className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm"
                                placeholder="Search by name or number" />
                        </div>
                    </div>

                    {/* Phone: cards */}
                    <ul className="md:hidden divide-y divide-slate-100">
                        {list.map((c) => (
                            <li key={c.id} className="p-4 space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium text-slate-900 truncate">{c.name}</p>
                                        <p className="text-sm text-slate-500">{formatPhone(c.phone)}</p>
                                        <p className="text-xs text-slate-400 mt-0.5">
                                            Visits: {c.visit_count}{c.service ? ` • ${c.service}` : ''} • {c.consent === 'express' ? 'Said yes' : 'Customer'}
                                        </p>
                                    </div>
                                    {nextAction(c) && <StatusBadge status={c.status} />}
                                </div>
                                <Actions c={c} />
                            </li>
                        ))}
                    </ul>

                    {/* Desktop: table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Customer</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Context</th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Action</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-200">
                                {list.map((c) => (
                                    <tr key={c.id} className="hover:bg-slate-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="h-10 w-10 flex-shrink-0 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold">
                                                    {c.name.charAt(0)}
                                                </div>
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-slate-900 flex items-center gap-2">
                                                        {c.name}
                                                        {c.visit_count > 1 && (
                                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 uppercase tracking-widest">Return Client</span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-slate-500">Last visit {new Date(c.last_visit_at).toLocaleDateString()}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center text-sm text-slate-500"><Phone size={14} className="mr-2" />{formatPhone(c.phone)}</div>
                                            <div className="text-xs text-slate-400 mt-1">
                                                Visits: {c.visit_count}{c.service ? ` • ${c.service}` : ''} • {c.consent === 'express' ? 'Said yes to texts' : 'Paying customer'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap"><StatusBadge status={c.status} /></td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm"><Actions c={c} inTable /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Customers;
