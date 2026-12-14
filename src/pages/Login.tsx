import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Send, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../store';
import { supabase, arrivedFromRecovery } from '../lib/supabase';

type Mode = 'signin' | 'signup' | 'forgot' | 'newpassword';

const inputClass =
    'focus:ring-2 focus:ring-indigo-500 block w-full pl-10 text-base sm:text-sm border-slate-300 rounded-xl py-3 border outline-none px-3';

const Login = () => {
    const [mode, setMode] = useState<Mode>(arrivedFromRecovery ? 'newpassword' : 'signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const session = useStore((s) => s.session);
    const navigate = useNavigate();

    if (session && mode !== 'newpassword') return <Navigate to="/" replace />;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!supabase) return;
        setBusy(true);
        setNotice('');
        try {
            if (mode === 'signin') {
                const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
                if (error) throw error;
                navigate('/');
            } else if (mode === 'signup') {
                if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
                const { data, error } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                    options: { emailRedirectTo: `${window.location.origin}/` },
                });
                if (error) {
                    if (/invited|database error/i.test(error.message)) {
                        throw new Error('This email has not been invited yet. Ask Glad To Build for an invite.');
                    }
                    throw error;
                }
                if (!data.session) setNotice('Check your email and tap the link to confirm your account, then sign in here.');
            } else if (mode === 'forgot') {
                const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                    redirectTo: `${window.location.origin}/login`,
                });
                if (error) throw error;
                setNotice('If that email has an account, a reset link is on its way.');
            } else {
                if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
                const { error } = await supabase.auth.updateUser({ password });
                if (error) throw error;
                toast.success('Password updated');
                setMode('signin');
                navigate('/');
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Something went wrong');
        } finally {
            setBusy(false);
        }
    };

    const titles: Record<Mode, string> = {
        signin: 'Sign in to ReviewJet',
        signup: 'Create your ReviewJet account',
        forgot: 'Reset your password',
        newpassword: 'Choose a new password',
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="flex justify-center">
                    <div className="bg-emerald-500 p-3 rounded-2xl shadow-lg">
                        <Send size={40} className="text-white" />
                    </div>
                </div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">{titles[mode]}</h2>
                <p className="mt-2 text-center text-sm text-slate-600">More Google reviews, sent from your own Twilio number</p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow-xl rounded-2xl sm:px-10 border border-slate-100">
                    <form className="space-y-6" onSubmit={submit}>
                        {mode !== 'newpassword' && (
                            <div>
                                <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email address</label>
                                <div className="mt-1 relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Mail className="h-5 w-5 text-slate-400" />
                                    </div>
                                    <input id="email" type="email" required autoComplete="email" value={email}
                                        onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@business.com" />
                                </div>
                            </div>
                        )}

                        {mode !== 'forgot' && (
                            <div>
                                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                                    {mode === 'signin' ? 'Password' : 'New password'}
                                </label>
                                <div className="mt-1 relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Lock className="h-5 w-5 text-slate-400" />
                                    </div>
                                    <input id="password" type="password" required minLength={mode === 'signin' ? 1 : 8}
                                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                                        value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="••••••••" />
                                </div>
                            </div>
                        )}

                        {notice && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-3">{notice}</p>}

                        <button type="submit" disabled={busy}
                            className="w-full flex justify-center py-3 px-4 rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Save new password'}
                        </button>
                    </form>

                    <div className="mt-6 flex flex-col items-center gap-2 text-sm">
                        {mode === 'signin' && (
                            <>
                                <button className="font-medium text-indigo-600 hover:text-indigo-500" onClick={() => setMode('forgot')}>Forgot your password?</button>
                                <p className="text-slate-500">Invited by Glad To Build?{' '}
                                    <button className="font-medium text-indigo-600 hover:text-indigo-500" onClick={() => setMode('signup')}>Create your account</button>
                                </p>
                            </>
                        )}
                        {(mode === 'signup' || mode === 'forgot') && (
                            <button className="font-medium text-indigo-600 hover:text-indigo-500" onClick={() => setMode('signin')}>Back to sign in</button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
