
import { Send, MousePointerClick, Clock, CheckCircle2 } from 'lucide-react';
import { useStore } from '../store';

const Dashboard = () => {
    const metrics = useStore((state) => state.metrics);
    const customers = useStore((state) => state.customers);
    const business = useStore((state) => state.business);
    const twilio = useStore((state) => state.twilio);
    const setupDone = Boolean(business?.place_id && business?.contact_line && twilio);

    const reviewCtr = metrics.reviewsSent > 0
        ? Math.round((metrics.reviewClicks / metrics.reviewsSent) * 100)
        : 0;

    const offerCtr = metrics.offersSent > 0
        ? Math.round((metrics.offerClicks / metrics.offersSent) * 100)
        : 0;

    const recentActivity = [...customers]
        .sort((a, b) => new Date(b.last_sent_at ?? b.last_visit_at).getTime() - new Date(a.last_sent_at ?? a.last_visit_at).getTime())
        .slice(0, 5);

    return (
        <div className="space-y-6 pb-24 md:pb-0">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
                {!setupDone && (
                    <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-0.5 rounded">
                        Finish setup in Settings
                    </span>
                )}
            </div>

            {/* Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
                    <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-indigo-50 p-2 rounded-lg text-indigo-600">
                            <Send size={18} />
                        </div>
                        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Reviews Sent</p>
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 px-1">{metrics.reviewsSent}</h3>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
                    <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-emerald-50 p-2 rounded-lg text-emerald-600">
                            <MousePointerClick size={18} />
                        </div>
                        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Review CTR</p>
                    </div>
                    <div className="flex items-baseline space-x-2 px-1">
                        <h3 className="text-2xl font-bold text-slate-900">{reviewCtr}%</h3>
                        <span className="text-xs text-slate-400 font-medium">({metrics.reviewClicks} clicks)</span>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
                    <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-amber-50 p-2 rounded-lg text-amber-600">
                            <Send size={18} />
                        </div>
                        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Offers Sent</p>
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 px-1">{metrics.offersSent}</h3>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
                    <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-blue-50 p-2 rounded-lg text-blue-600">
                            <MousePointerClick size={18} />
                        </div>
                        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Offer CTR</p>
                    </div>
                    <div className="flex items-baseline space-x-2 px-1">
                        <h3 className="text-2xl font-bold text-slate-900">{offerCtr}%</h3>
                        <span className="text-xs text-slate-400 font-medium">({metrics.offerClicks} clicks)</span>
                    </div>
                </div>
            </div>

            {/* Recent Activity Log */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">Recent Activity</h2>
                    <Clock size={18} className="text-slate-400" />
                </div>
                <div className="p-0">
                    {recentActivity.length === 0 ? (
                        <div className="p-8 text-center text-slate-500">
                            <p>No activity yet. Send some review requests!</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {recentActivity.map((customer) => (
                                <li key={customer.id} className="p-4 md:p-6 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                                    <div className="flex items-center space-x-4">
                                        <div className="bg-slate-100 p-2 rounded-full">
                                            <CheckCircle2 size={20} className={customer.status === 'opted_out' || customer.status === 'failed' ? 'text-red-500' : customer.status === 'pending' ? 'text-amber-500' : 'text-emerald-500'} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-slate-900 flex items-center gap-2">
                                                {customer.status === 'sent' ? 'Request sent to' :
                                                    customer.status === 'follow_up_sent' ? 'Followed up with' :
                                                        customer.status === 'offer_sent' ? 'Offer sent to' :
                                                            customer.status === 'replied' ? 'Reply from' :
                                                                customer.status === 'opted_out' ? 'Opted out:' :
                                                                    'Visit from'}
                                                <span className="font-bold">{customer.name}</span>
                                                {customer.visit_count > 1 && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 uppercase tracking-widest hidden sm:inline-block">
                                                        Return Client
                                                    </span>
                                                )}
                                            </p>
                                            {customer.service && (
                                                <p className="text-xs text-slate-500 font-medium">
                                                    {customer.service} (Visits: {customer.visit_count})
                                                </p>
                                            )}
                                            <p className="text-xs text-slate-400 mt-0.5">
                                                {new Date(customer.last_sent_at ?? customer.last_visit_at).toLocaleDateString()} at {new Date(customer.last_sent_at ?? customer.last_visit_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${customer.status === 'sent' ? 'bg-emerald-100 text-emerald-800' :
                                            customer.status === 'offer_sent' ? 'bg-indigo-100 text-indigo-800' :
                                                customer.status === 'replied' ? 'bg-blue-100 text-blue-800' :
                                                    'bg-slate-100 text-slate-800'
                                            }`}>
                                            {customer.status === 'offer_sent' ? 'Offer Sent' :
                                                customer.status === 'sent' ? 'Review Sent' :
                                                    customer.status === 'follow_up_sent' ? 'Followed Up' :
                                                        customer.status === 'opted_out' ? 'Opted Out' :
                                                            customer.status === 'failed' ? 'Not Delivered' :
                                                                customer.status.charAt(0).toUpperCase() + customer.status.slice(1)}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
