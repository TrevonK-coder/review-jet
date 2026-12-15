import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { callApi } from './lib/api';

export type CustomerStatus = 'pending' | 'sent' | 'follow_up_sent' | 'offer_sent' | 'replied' | 'opted_out' | 'failed';
export type Consent = 'express' | 'implied';
export type MessageKind = 'review' | 'followup' | 'offer';

export type Customer = {
    id: string;
    business_id: string;
    name: string;
    phone: string;
    service: string | null;
    visit_count: number;
    last_visit_at: string;
    consent: Consent;
    consent_note: string | null;
    consent_at: string;
    opted_out_at: string | null;
    status: CustomerStatus;
    last_sent_at: string | null;
    created_at: string;
};

export type Business = {
    id: string;
    name: string;
    place_id: string | null;
    timezone: string;
    plan: 'standard' | 'pro';
    contact_line: string | null;
    offer_url: string | null;
    review_template: string;
    offer_template: string;
};

export type TwilioStatus = { account_sid_hint: string; messaging_service_sid: string; verified_at: string } | null;

export type Metrics = { reviewsSent: number; reviewClicks: number; offersSent: number; offerClicks: number };

export type BusinessSummary = { id: string; name: string; plan: 'standard' | 'pro'; customers: number; created_at: string };

export type Invite = { email: string; business_name: string; plan: 'standard' | 'pro'; created_at: string };

type BusinessPatch = Partial<Pick<Business, 'name' | 'place_id' | 'timezone' | 'contact_line' | 'offer_url' | 'review_template' | 'offer_template'>>;

export type AppState = {
    ready: boolean;
    session: Session | null;
    business: Business | null;
    role: 'owner' | 'staff' | null;
    isAdmin: boolean;
    // Cross-site admin tier from public.platform_admins: sees every business (viewer_admin is read-only).
    platformLevel: 'super_admin' | 'viewer_admin' | null;
    allBusinesses: BusinessSummary[];
    customers: Customer[];
    metrics: Metrics;
    twilio: TwilioStatus;
    invites: Invite[];
    aiApiKey: string; // the business's own Gemini key, kept on this device only
    init: () => Promise<void>;
    load: () => Promise<void>;
    signOut: () => Promise<void>;
    saveBusiness: (patch: BusinessPatch) => Promise<void>;
    recordVisit: (input: { name: string; phone: string; service: string; consent: Consent; consentNote: string }) => Promise<Customer>;
    send: (customerId: string, kind: MessageKind) => Promise<void>;
    markOptedOut: (customer: Customer) => Promise<void>;
    deleteCustomer: (customerId: string) => Promise<void>;
    connectTwilio: (creds: { accountSid: string; authToken: string; messagingServiceSid: string }) => Promise<void>;
    disconnectTwilio: () => Promise<void>;
    inviteClient: (email: string, businessName: string, plan: 'standard' | 'pro') => Promise<void>;
    removeInvite: (email: string) => Promise<void>;
    setAiApiKey: (key: string) => void;
};

const emptyMetrics: Metrics = { reviewsSent: 0, reviewClicks: 0, offersSent: 0, offerClicks: 0 };

function must<T>(r: { data: T; error: { message: string } | null }): T {
    if (r.error) throw new Error(r.error.message);
    return r.data;
}

function db() {
    if (!supabase) throw new Error('ReviewJet is not connected to Supabase yet.');
    return supabase;
}

export const useStore = create<AppState>()(
    persist(
        (set, get) => ({
            ready: false,
            session: null,
            business: null,
            role: null,
            isAdmin: false,
            platformLevel: null,
            allBusinesses: [],
            customers: [],
            metrics: emptyMetrics,
            twilio: null,
            invites: [],
            aiApiKey: '',

            init: async () => {
                if (!supabase) { set({ ready: true }); return; }
                const { data } = await supabase.auth.getSession();
                set({ session: data.session });
                supabase.auth.onAuthStateChange((_event, session) => {
                    const prev = get().session?.user.id;
                    set({ session });
                    if (session && session.user.id !== prev) get().load();
                    if (!session) set({ business: null, role: null, isAdmin: false, platformLevel: null, allBusinesses: [], customers: [], metrics: emptyMetrics, twilio: null, invites: [] });
                });
                if (data.session) await get().load().catch(() => undefined);
                set({ ready: true });
            },

            load: async () => {
                const sb = db();
                const user = get().session?.user;
                if (!user) return;
                // Turns a pending invite into a business on first sign-in; returns the business id.
                const businessId = must(await sb.rpc('rj_claim_invite')) as string | null;
                const admin = must(await sb.from('rj_admins').select('user_id').eq('user_id', user.id));
                const isAdmin = (admin?.length ?? 0) > 0;
                const lvl = await sb.rpc('platform_level');
                const platformLevel = (lvl.error ? null : lvl.data) as AppState['platformLevel'];
                const invites = isAdmin || platformLevel ? must(await sb.from('rj_invites').select('*').order('created_at', { ascending: false })) as Invite[] : [];
                let allBusinesses: BusinessSummary[] = [];
                if (platformLevel) {
                    const [biz, cust] = await Promise.all([
                        sb.from('rj_businesses').select('id, name, plan, created_at').order('created_at', { ascending: false }),
                        sb.from('rj_customers').select('business_id').limit(10000),
                    ]);
                    const counts = new Map<string, number>();
                    for (const c of (must(cust) ?? []) as { business_id: string }[]) counts.set(c.business_id, (counts.get(c.business_id) ?? 0) + 1);
                    allBusinesses = ((must(biz) ?? []) as Omit<BusinessSummary, 'customers'>[]).map((b) => ({ ...b, customers: counts.get(b.id) ?? 0 }));
                }
                if (!businessId) { set({ business: null, role: null, isAdmin, platformLevel, allBusinesses, invites }); return; }

                const [business, member, customers, twilio, sent, clicked] = await Promise.all([
                    sb.from('rj_businesses').select('*').eq('id', businessId).single(),
                    sb.from('rj_members').select('role').eq('business_id', businessId).eq('user_id', user.id).single(),
                    sb.from('rj_customers').select('*').eq('business_id', businessId).order('last_visit_at', { ascending: false }).limit(1000),
                    sb.rpc('rj_twilio_status', { p_business: businessId }),
                    sb.from('rj_messages').select('kind').eq('business_id', businessId).not('twilio_sid', 'is', null).limit(10000),
                    sb.from('rj_links').select('kind').eq('business_id', businessId).gt('click_count', 0).limit(10000),
                ]);
                const sentRows = (must(sent) ?? []) as { kind: MessageKind }[];
                const clickRows = (must(clicked) ?? []) as { kind: MessageKind }[];
                const twilioRows = (must(twilio) ?? []) as NonNullable<TwilioStatus>[];
                set({
                    business: must(business) as Business,
                    role: (must(member) as { role: 'owner' | 'staff' }).role,
                    isAdmin,
                    platformLevel,
                    allBusinesses,
                    invites,
                    customers: (must(customers) ?? []) as Customer[],
                    twilio: twilioRows[0] ?? null,
                    metrics: {
                        reviewsSent: sentRows.filter((m) => m.kind !== 'offer').length,
                        reviewClicks: clickRows.filter((m) => m.kind !== 'offer').length,
                        offersSent: sentRows.filter((m) => m.kind === 'offer').length,
                        offerClicks: clickRows.filter((m) => m.kind === 'offer').length,
                    },
                });
            },

            signOut: async () => {
                await supabase?.auth.signOut();
            },

            saveBusiness: async (patch) => {
                const b = get().business;
                if (!b) throw new Error('No business loaded.');
                const updated = must(await db().from('rj_businesses').update(patch).eq('id', b.id).select('*').single()) as Business;
                set({ business: updated });
            },

            recordVisit: async ({ name, phone, service, consent, consentNote }) => {
                const b = get().business;
                if (!b) throw new Error('No business loaded.');
                const c = must(await db().rpc('rj_record_visit', {
                    p_business: b.id, p_name: name, p_phone: phone, p_service: service, p_consent: consent, p_consent_note: consentNote,
                })) as Customer;
                set({ customers: [c, ...get().customers.filter((x) => x.id !== c.id)] });
                return c;
            },

            send: async (customerId, kind) => {
                await callApi('send', { customerId, kind });
                await get().load();
            },

            markOptedOut: async (customer) => {
                must(await db().from('rj_opt_outs').insert({ business_id: customer.business_id, phone: customer.phone, source: 'manual' }));
                await get().load();
            },

            deleteCustomer: async (customerId) => {
                must(await db().from('rj_customers').delete().eq('id', customerId));
                set({ customers: get().customers.filter((c) => c.id !== customerId) });
            },

            connectTwilio: async (creds) => {
                const b = get().business;
                if (!b) throw new Error('No business loaded.');
                await callApi('twilio-connect', { businessId: b.id, ...creds });
                await get().load();
            },

            disconnectTwilio: async () => {
                const b = get().business;
                if (!b) return;
                await callApi('twilio-connect', { businessId: b.id, disconnect: true });
                set({ twilio: null });
            },

            inviteClient: async (email, businessName, plan) => {
                const user = get().session?.user;
                must(await db().from('rj_invites').insert({ email: email.trim().toLowerCase(), business_name: businessName.trim(), plan, created_by: user?.id }));
                await get().load();
            },

            removeInvite: async (email) => {
                must(await db().from('rj_invites').delete().eq('email', email));
                set({ invites: get().invites.filter((i) => i.email !== email) });
            },

            setAiApiKey: (key) => set({ aiApiKey: key }),
        }),
        {
            name: 'reviewjet-device',
            version: 2,
            // Only the optional Gemini key stays on the device. Customer data lives in Supabase.
            partialize: (state) => ({ aiApiKey: state.aiApiKey }),
            migrate: (persisted) => ({ aiApiKey: (persisted as { aiApiKey?: string })?.aiApiKey ?? '' }) as AppState,
        }
    )
);
