import { useStore } from '../store';
import Splash from '../components/Splash';
import InviteManager from '../components/InviteManager';

const NoBusiness = () => {
    const signOut = useStore((s) => s.signOut);
    const email = useStore((s) => s.session?.user.email);
    const isAdmin = useStore((s) => s.isAdmin);

    if (isAdmin) {
        return (
            <div className="min-h-screen bg-slate-50 p-4 md:p-8">
                <div className="max-w-4xl mx-auto space-y-6">
                    <div className="flex items-center justify-between gap-4">
                        <h1 className="text-2xl font-bold text-slate-900">ReviewJet admin</h1>
                        <button onClick={signOut} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium">Sign out</button>
                    </div>
                    <p className="text-sm text-slate-600">You're signed in as a Glad To Build admin with no business of your own. Invite client businesses below.</p>
                    <InviteManager />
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
