import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { assistantEnabled } from '../lib/features';

const UPDATED = '14 December 2026';

const Page = ({ title, children }: { title: string; children: ReactNode }) => (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
        <article className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-10 space-y-4 text-slate-700 text-sm leading-relaxed [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1">
            <div className="flex items-center gap-3">
                <div className="bg-emerald-500 p-2 rounded-lg"><Send size={20} className="text-white" /></div>
                <span className="font-bold text-slate-900">ReviewJet</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
            <p className="text-xs text-slate-500">Last updated {UPDATED}</p>
            {children}
            <p className="pt-4 text-xs text-slate-500">
                <Link className="underline" to="/sms-terms">SMS terms</Link> · <Link className="underline" to="/privacy">Privacy policy</Link>
            </p>
        </article>
    </div>
);

export const Privacy = () => (
    <Page title="Privacy policy">
        <p>
            ReviewJet is a text-messaging tool run by Glad To Build. Local businesses use it to ask their customers for Google
            reviews and, with permission, to send occasional offers. Each business decides who it texts; ReviewJet stores and
            sends those messages on the business's behalf.
        </p>
        <h2>What we collect about customers</h2>
        <ul>
            <li>Name and mobile number, given to the business at a visit or on its sign-up form.</li>
            <li>How and when you agreed to texts, and any opt-out (STOP).</li>
            <li>The texts sent to you, their delivery status, and whether a review link was tapped (time only; no IP address or device details are kept).</li>
            <li>Replies you send to the business's number.</li>
        </ul>
        <h2>How it is used</h2>
        <p>Only to send you the texts you agreed to from that business, to honour opt-outs, and to show the business simple counts of what was sent and tapped.</p>
        <h2>Sharing</h2>
        <p>
            <strong>We do not sell, rent or share mobile numbers or SMS opt-in consent with third parties or affiliates for their
            marketing.</strong> Your data is visible only to the business you gave it to and to Glad To Build for support.
            It is processed by the services that run ReviewJet: Supabase (database and sign-in), Vercel (hosting) and Twilio
            (message delivery, using the business's own Twilio account)
            {assistantEnabled ? '. If a business turns on the optional AI assistant, customer first names, visit counts and services are sent to Google (Gemini) to answer the business\'s questions.' : '.'}
        </p>
        <h2>Your choices</h2>
        <ul>
            <li>Reply STOP to any text to stop all texts from that business. Reply START to resume.</li>
            <li>Ask the business, or Glad To Build, to see, correct or delete your details.</li>
        </ul>
        <h2>Retention and security</h2>
        <p>
            Details are kept while the business uses ReviewJet, and opt-outs are kept so you are never texted again by mistake.
            Data is encrypted in transit, access is limited to each business's own staff, and Twilio credentials are stored encrypted.
        </p>
        <h2>Contact</h2>
        <p>Questions: contact the business that texted you, or Glad To Build through <a className="underline" href="https://gladtobuild.tech">gladtobuild.tech</a>.</p>
    </Page>
);

export const SmsTerms = () => (
    <Page title="SMS terms">
        <p>
            By giving your number to a business that uses ReviewJet and agreeing to texts (at the counter, on a form, or on its
            ReviewJet sign-up page), you agree to receive text messages from that business.
        </p>
        <h2>What you'll get</h2>
        <ul>
            <li>A request to review your visit on Google, and at most one reminder.</li>
            <li>If you said yes to offers: an occasional thank-you offer, no more than once a month.</li>
            <li>Message frequency varies. Texts are only sent between 8 AM and 9 PM, the business's local time.</li>
        </ul>
        <h2>Costs</h2>
        <p>Message and data rates may apply. Agreeing to texts is never a condition of purchase.</p>
        <h2>Stop or get help</h2>
        <ul>
            <li>Reply <strong>STOP</strong> (or ARRET, UNSUBSCRIBE, CANCEL, END, QUIT) to opt out. You'll get one confirmation and no more texts.</li>
            <li>Reply <strong>START</strong> to opt back in.</li>
            <li>Reply <strong>HELP</strong> for help, or contact the business directly. Every text includes its name and contact details.</li>
        </ul>
        <p>Carriers are not liable for delayed or undelivered messages.</p>
        <p>See the <Link className="underline" to="/privacy">privacy policy</Link> for how your details are handled.</p>
    </Page>
);
