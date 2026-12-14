import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../store';

// Glad To Build admins only (rj_admins). Invites a client business by email.
const InviteManager = () => {
    const invites = useStore((s) => s.invites);
    const inviteClient = useStore((s) => s.inviteClient);
    const removeInvite = useStore((s) => s.removeInvite);
    const [email, setEmail] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [plan, setPlan] = useState<'standard' | 'pro'>('standard');
    const [busy, setBusy] = useState(false);
    const field = 'w-full border-slate-300 rounded-xl py-2.5 px-3 border outline-none focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm';

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await inviteClient(email, businessName, plan);
            setEmail(''); setBusinessName('');
            toast.success('Invite saved. They can now create an account with that email.');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Could not save invite');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
                <UserPlus size={20} className="text-indigo-600" />
                <h2 className="text-lg font-medium text-slate-900">Invite a client (Glad To Build admin)</h2>
            </div>
            <div className="p-6 space-y-6">
                <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="md:col-span-2">
                        <label htmlFor="inv-email" className="block text-sm font-medium text-slate-700 mb-1">Owner's email</label>
                        <input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                    </div>
                    <div>
                        <label htmlFor="inv-biz" className="block text-sm font-medium text-slate-700 mb-1">Business name</label>
                        <input id="inv-biz" required maxLength={120} value={businessName} onChange={(e) => setBusinessName(e.target.value)} className={field} />
                    </div>
                    <div>
                        <label htmlFor="inv-plan" className="block text-sm font-medium text-slate-700 mb-1">Plan</label>
                        <select id="inv-plan" value={plan} onChange={(e) => setPlan(e.target.value as 'standard' | 'pro')} className={field}>
                            <option value="standard">Standard</option>
                            <option value="pro">Pro</option>
                        </select>
                    </div>
                    <div className="md:col-span-4 flex justify-end">
                        <button type="submit" disabled={busy} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-medium disabled:opacity-60">Save invite</button>
                    </div>
                </form>
                {invites.length > 0 && (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                        {invites.map((i) => (
                            <li key={i.email} className="flex items-center justify-between gap-3 p-3 text-sm">
                                <span className="min-w-0 truncate"><span className="font-medium">{i.business_name}</span> · {i.email} · {i.plan}</span>
                                <button onClick={() => removeInvite(i.email)} aria-label={`Remove invite for ${i.email}`} className="p-1 text-slate-400 hover:text-red-600"><X size={16} /></button>
                            </li>
                        ))}
                    </ul>
                )}
                <p className="text-xs text-slate-500">Send them this site's link and tell them to choose "Create your account" with the same email. Pending invites wait here until they sign up.</p>
            </div>
        </div>
    );
};

export default InviteManager;
