import type { ReactNode } from 'react';
import { Send } from 'lucide-react';

const Splash = ({ title, children }: { title: string; children?: ReactNode }) => (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-emerald-500 p-3 rounded-2xl shadow-lg mb-6">
            <Send size={32} className="text-white" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        {children && <p className="mt-3 text-sm text-slate-600 max-w-md">{children}</p>}
    </div>
);

export default Splash;
