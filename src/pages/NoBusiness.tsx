import { useStore } from '../store';
import Splash from '../components/Splash';
import InviteManager from '../components/InviteManager';

const NoBusiness = () => {
    const signOut = useStore((s) => s.signOut);
    const email = useStore((s) => s.session?.user.email);
    const isAdmin = useStore((s) => s.isAdmin);
    const platformLevel = useStore((s) => s.platformLevel);
    const allBusinesses = useStore((s) => s.allBusinesses);
    const viewOnly = platformLevel === 'viewer_admin' && !isAdmin;

    if (isAdmin || platformLevel) {
        return (
            <div className="min-h-screen bg-slate-50 p-4 md:p-8">
                <div className="max-w-4xl mx-auto space-y-6">
                    <div className="flex items-center justify-between gap-4">
                        <h1 className="text-2xl font-bold text-slate-900">ReviewJet admin</h1>
                        <button onClick={signOut} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium">Sign out</button>
                    </div>
                    <p className="text-sm text-slate-600">
                        {viewOnly
                            ? "You're signed in as a view-only Glad To Build admin: you can see every business, but not change anything."
                            : "You're signed in as a Glad To Build admin with no business of your own. Invite client businesses below."}
                    </p>
                    {platformLevel && (
                        <section className="bg-white rounded-2xl border border-slate-200 p-4 md:p-6">
                            <h2 className="text-lg font-semibold text-slate-900 mb-3">All businesses</h2>
                            {allBusinesses.length === 0 ? (
                                <p className="text-sm text-slate-500">No client businesses yet.</p>
                            ) : (
                                <ul className="divide-y divide-slate-100">
                                    {allBusinesses.map((b) => (
                                        <li key={b.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                                            <span className="font-medium text-slate-900 truncate">{b.name}</span>
                                            <span className="text-slate-500 shrink-0">{b.plan} · {b.customers} customer{b.customers === 1 ? '' : 's'}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    )}
                    {isAdmin && <InviteManager />}
                </div>
            </div>
        );
    }

    return (
        <Splash title="No ReviewJet business on this account">
            <span className="block">
                {email} is signed in, but no business has been set up for it yet. ReviewJet is set up for you by Glad To Build:
                ask us for an invite, then sign in again with the same email.
            </span>
            <button onClick={signOut} className="mt-6 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium">
                Sign out
            </button>
        </Splash>
    );
};

export default NoBusiness;
