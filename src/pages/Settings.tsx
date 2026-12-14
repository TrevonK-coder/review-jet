import React, { useState } from 'react';
import { useStore } from '../store';
import { Save, Link as LinkIcon, Smartphone, Building, Sparkles, CheckCircle2, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { previewMessage, segmentInfo } from '../lib/template';
import { assistantEnabled } from '../lib/features';
import InviteManager from '../components/InviteManager';
import SignupLinkCard from '../components/SignupLinkCard';

const TIMEZONES = [
    ['America/St_Johns', 'Newfoundland'],
    ['America/Halifax', 'Atlantic (Halifax)'],
    ['America/Toronto', 'Eastern (Toronto, New York)'],
    ['America/Winnipeg', 'Central (Winnipeg, Chicago)'],
    ['America/Regina', 'Saskatchewan'],
    ['America/Edmonton', 'Mountain (Edmonton, Denver)'],
    ['America/Phoenix', 'Arizona'],
    ['America/Vancouver', 'British Columbia'],
    ['America/Los_Angeles', 'Pacific (Los Angeles, Seattle)'],
    ['America/Anchorage', 'Alaska'],
    ['Pacific/Honolulu', 'Hawaii'],
];

const field = 'w-full border-slate-300 rounded-xl py-2.5 px-3 border outline-none focus:ring-2 focus:ring-indigo-500 text-base sm:text-sm';

const Card = ({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
            {icon}
            <h2 className="text-lg font-medium text-slate-900">{title}</h2>
        </div>
        <div className="p-6 space-y-6">{children}</div>
    </div>
);

const TwilioCard = () => {
    const twilio = useStore((s) => s.twilio);
    const role = useStore((s) => s.role);
    const connectTwilio = useStore((s) => s.connectTwilio);
    const disconnectTwilio = useStore((s) => s.disconnectTwilio);
    const [accountSid, setAccountSid] = useState('');
    const [authToken, setAuthToken] = useState('');
    const [messagingServiceSid, setMessagingServiceSid] = useState('');
    const [busy, setBusy] = useState(false);
    const origin = window.location.origin;

    const connect = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await connectTwilio({ accountSid: accountSid.trim(), authToken: authToken.trim(), messagingServiceSid: messagingServiceSid.trim() });
            setAuthToken('');
            toast.success('Twilio connected and verified');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Could not connect Twilio');
        } finally {
            setBusy(false);
        }
    };

    const disconnect = async () => {
        if (!window.confirm('Disconnect Twilio? Texts stop until you connect again.')) return;
        try { await disconnectTwilio(); toast.success('Twilio disconnected'); } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed'); }
    };

    return (
        <Card icon={<Smartphone size={20} className="text-emerald-600" />} title="Your Twilio account">
            <p className="text-sm text-slate-600">
                Texts go out from your own Twilio Messaging Service, so you pay Twilio directly with no markup.
                Your Auth Token is checked with Twilio, then stored encrypted on our server. It never comes back to this page.
            </p>
            {twilio ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="text-emerald-600 mt-0.5 shrink-0" size={20} />
                        <div className="text-sm min-w-0">
                            <p className="font-medium text-emerald-900">Connected</p>
                            <p className="text-emerald-800 font-mono text-xs break-all">{twilio.account_sid_hint} · {twilio.messaging_service_sid}</p>
                            <p className="text-emerald-700 text-xs">Verified {new Date(twilio.verified_at).toLocaleString()}</p>
                        </div>
                    </div>
                    {role === 'owner' && (
                        <button type="button" onClick={disconnect} className="text-sm font-medium text-red-600 hover:text-red-700">Disconnect</button>
                    )}
                </div>
            ) : role === 'owner' ? (
                <form onSubmit={connect} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="tw-sid" className="block text-sm font-medium text-slate-700 mb-1">Account SID</label>
                        <input id="tw-sid" required value={accountSid} onChange={(e) => setAccountSid(e.target.value)} autoComplete="off"
                            className={`${field} font-mono`} placeholder="AC…" />
                    </div>
                    <div>
                        <label htmlFor="tw-token" className="block text-sm font-medium text-slate-700 mb-1">Auth Token</label>
                        <input id="tw-token" type="password" required value={authToken} onChange={(e) => setAuthToken(e.target.value)} autoComplete="off"
                            className={`${field} font-mono`} placeholder="••••••••" />
                    </div>
                    <div className="md:col-span-2">
                        <label htmlFor="tw-mg" className="block text-sm font-medium text-slate-700 mb-1">Messaging Service SID</label>
                        <input id="tw-mg" required value={messagingServiceSid} onChange={(e) => setMessagingServiceSid(e.target.value)} autoComplete="off"
                            className={`${field} font-mono`} placeholder="MG…" />
                    </div>
                    <div className="md:col-span-2 flex justify-end">
                        <button type="submit" disabled={busy} className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
                            {busy ? 'Checking with Twilio…' : 'Connect Twilio'}
                        </button>
                    </div>
                </form>
            ) : (
                <p className="text-sm text-slate-500">Ask the business owner to connect Twilio.</p>
            )}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm space-y-2">
                <p className="font-medium text-slate-800">In Twilio, on your Messaging Service → Integration:</p>
                <p className="text-slate-600">Incoming messages: send a webhook to</p>
                <code className="block font-mono text-xs bg-white border border-slate-200 rounded-lg p-2 break-all">{origin}/api/twilio-inbound</code>
                <p className="text-slate-600">Keep Advanced Opt-Out on (Opt-Out Management) so STOP, START and HELP are answered for you.</p>
            </div>
        </Card>
    );
};

// Texts over 160 characters are billed as 2 or more segments (70 if any character is outside GSM-7).
function SegmentCount({ text }: { text: string }) {
    const { length, segments, unicode, odd } = segmentInfo(text);
    const tone = segments >= 3 ? 'text-amber-300' : 'text-slate-300';
    return (
        <p className={`mt-2 text-xs ${tone}`}>
            {length} characters, billed as {segments} {segments === 1 ? 'text' : 'texts'} by Twilio
            {unicode && <> (because of {odd.slice(0, 3).join(' ')}, which switch it to the 70-character limit)</>}
            {segments >= 3 && <>. Shorten the message to save on every send.</>}
        </p>
    );
}

const Settings = () => {
    const business = useStore((s) => s.business);
    const role = useStore((s) => s.role);
    const isAdmin = useStore((s) => s.isAdmin);
    const saveBusiness = useStore((s) => s.saveBusiness);
    const aiApiKey = useStore((s) => s.aiApiKey);
    const setAiApiKey = useStore((s) => s.setAiApiKey);

    const [name, setName] = useState(business?.name ?? '');
    const [placeId, setPlaceId] = useState(business?.place_id ?? '');
    const [timezone, setTimezone] = useState(business?.timezone ?? 'America/Toronto');
    const [contactLine, setContactLine] = useState(business?.contact_line ?? '');
    const [reviewTemplate, setReviewTemplate] = useState(business?.review_template ?? '');
    const [offerTemplate, setOfferTemplate] = useState(business?.offer_template ?? '');
    const [offerUrl, setOfferUrl] = useState(business?.offer_url ?? '');
    const [apiKey, setApiKey] = useState(aiApiKey);
    const [saving, setSaving] = useState(false);

    if (!business) {
        return (
            <div className="space-y-6 max-w-4xl pb-24 md:pb-0">
                <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
                {isAdmin && <InviteManager />}
            </div>
        );
    }

    const canEdit = role === 'owner';
    const reviewLink = placeId ? `https://search.google.com/local/writereview?placeid=${placeId}` : '';
    const shortLink = `${window.location.origin}/r/Ab3dEf7hJk`; // same length as a real code

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (canEdit) await saveBusiness({
                name: name.trim(),
                place_id: placeId.trim() || null,
                timezone,
                contact_line: contactLine.trim() || null,
                review_template: reviewTemplate,
                offer_template: offerTemplate,
                offer_url: offerUrl.trim() || null,
            });
            if (assistantEnabled) setAiApiKey(apiKey.trim());
            toast.success('Settings saved');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Could not save settings');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl pb-24 md:pb-0">
            <h1 className="text-2xl font-bold text-slate-900">Settings</h1>

            <form id="settings" onSubmit={handleSave} className="space-y-8">
                <fieldset disabled={!canEdit} className="space-y-8">
                    <Card icon={<Building size={20} className="text-indigo-600" />} title="Business">
                        {!canEdit && <p className="text-sm text-slate-500">Only the owner can change these.</p>}
                        <div>
                            <label htmlFor="s-name" className="block text-sm font-medium text-slate-700 mb-1">Business name</label>
                            <input id="s-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={field} />
                            <p className="mt-1 text-xs text-slate-500">Appears in every text.</p>
                        </div>
                        <div>
                            <label htmlFor="s-contact" className="block text-sm font-medium text-slate-700 mb-1">Contact line for texts</label>
                            <input id="s-contact" maxLength={100} value={contactLine} onChange={(e) => setContactLine(e.target.value)} className={field}
                                placeholder="123 Queen St W, Toronto · 416-555-0100" />
                            <p className="mt-1 text-xs text-slate-500">Required before sending. Canada's anti-spam law (CASL) asks every text to say who sent it and how to reach you: a mailing address plus a phone, email or website.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="s-place" className="block text-sm font-medium text-slate-700 mb-1">Google Place ID</label>
                                <input id="s-place" value={placeId} onChange={(e) => setPlaceId(e.target.value)} className={`${field} font-mono`} placeholder="ChIJ…" />
                                <p className="mt-1 text-xs text-slate-500">
                                    Find it with the{' '}
                                    <a className="text-indigo-600 underline" href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noreferrer">Place ID Finder</a>.
                                </p>
                            </div>
                            <div>
                                <label htmlFor="s-tz" className="block text-sm font-medium text-slate-700 mb-1">Time zone</label>
                                <select id="s-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={field}>
                                    {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                </select>
                                <p className="mt-1 text-xs text-slate-500">No texts go out between 9 PM and 8 AM here.</p>
                            </div>
                        </div>
                        {reviewLink && (
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div className="flex items-center gap-2 text-sm text-slate-700 mb-2">
                                    <LinkIcon size={16} className="text-indigo-500" />
                                    <span className="font-semibold">Your Google review page</span>
                                </div>
                                <a href={reviewLink} target="_blank" rel="noreferrer" className="text-indigo-600 break-all text-sm hover:underline">{reviewLink}</a>
                                <p className="mt-2 text-xs text-slate-500">Texts use a short tracked link that opens this page, so you can see who tapped it.</p>
                            </div>
                        )}
                    </Card>

                    <Card icon={<MessageSquare size={20} className="text-indigo-600" />} title="Messages">
                        <p className="text-sm text-slate-600">
                            Use <span className="font-mono bg-slate-100 px-1 rounded text-xs">[Customer Name]</span>,{' '}
                            <span className="font-mono bg-slate-100 px-1 rounded text-xs">[Business Name]</span> and{' '}
                            <span className="font-mono bg-slate-100 px-1 rounded text-xs">[Link]</span>. The contact line and "Reply STOP to opt out" are added to every text.
                        </p>
                        <div>
                            <label htmlFor="s-review" className="block text-sm font-medium text-slate-700 mb-1">Review request</label>
                            <textarea id="s-review" rows={3} maxLength={400} value={reviewTemplate} onChange={(e) => setReviewTemplate(e.target.value)} className={field} />
                        </div>
                        <div>
                            <label htmlFor="s-offer" className="block text-sm font-medium text-slate-700 mb-1">Returning-client offer (Pro)</label>
                            <textarea id="s-offer" rows={3} maxLength={400} value={offerTemplate} onChange={(e) => setOfferTemplate(e.target.value)} className={field} />
                        </div>
                        <div>
                            <label htmlFor="s-offer-url" className="block text-sm font-medium text-slate-700 mb-1">Offer link (optional)</label>
                            <input id="s-offer-url" type="url" pattern="https://.*" value={offerUrl} onChange={(e) => setOfferUrl(e.target.value)} className={field} placeholder="https://yourbusiness.com/offer" />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-slate-900 rounded-2xl p-5">
                                <p className="text-sm font-medium text-white mb-3">Review request preview</p>
                                <p className="bg-white rounded-2xl rounded-bl-none p-4 text-slate-800 text-sm whitespace-pre-wrap">
                                    {previewMessage(reviewTemplate, { business: name, contact: contactLine, link: shortLink })}
                                </p>
                                <SegmentCount text={previewMessage(reviewTemplate, { business: name, contact: contactLine, link: shortLink })} />
                            </div>
                            <div className="bg-indigo-950 rounded-2xl p-5">
                                <p className="text-sm font-medium text-white mb-3">Offer preview</p>
                                <p className="bg-indigo-50 rounded-2xl rounded-bl-none p-4 text-slate-800 text-sm whitespace-pre-wrap">
                                    {previewMessage(offerTemplate, { business: name, contact: contactLine, link: offerUrl ? shortLink : undefined })}
                                </p>
                                <SegmentCount text={previewMessage(offerTemplate, { business: name, contact: contactLine, link: offerUrl ? shortLink : undefined })} />
                            </div>
                        </div>
                    </Card>
                </fieldset>

                {assistantEnabled && (
                <Card icon={<Sparkles size={20} className="text-purple-600" />} title="AI assistant (optional)">
                    <p className="text-sm text-slate-600">
                        Add your own Google Gemini API key to let the assistant answer questions about your numbers. The key stays in this browser only.
                        The assistant sees counts and first names, never phone numbers.
                    </p>
                    <div>
                        <label htmlFor="s-ai" className="block text-sm font-medium text-slate-700 mb-1">Gemini API key</label>
                        <input id="s-ai" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} className={`${field} font-mono`} placeholder="AIza…" />
                    </div>
                </Card>
                )}

                <div className="flex justify-end">
                    <button type="submit" disabled={saving}
                        className="flex items-center px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-medium shadow-sm disabled:opacity-60">
                        <Save size={20} className="mr-2" /> {saving ? 'Saving…' : 'Save changes'}
                    </button>
                </div>
            </form>

            <TwilioCard />
            <SignupLinkCard businessId={business.id} businessName={business.name} />
            {isAdmin && <InviteManager />}
        </div>
    );
};

export default Settings;
