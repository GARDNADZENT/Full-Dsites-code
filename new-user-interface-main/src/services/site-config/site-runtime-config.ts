import { getDomainConfig, getDomainUIConfig } from '@/components/shared/utils/config/config';

/**
 * Tenant branding lookups for the ported TradersPulse panes.
 *
 * TradersPulse read this from Supabase in the browser, which our runtime does
 * not do: the tenant bundle has no Supabase client at all, and site config
 * arrives once at boot from /site.config.json. So this is an adapter, not a
 * port. It answers from the config the app already loaded.
 *
 * The subscribe API is kept because callers expect a live-updating brand name
 * and it must be possible to introduce one later without touching every pane.
 * Today the config does not change after boot, so nothing ever fires and the
 * returned unsubscribe is honest about being a no-op.
 */

type Listener = () => void;

/** Brand name for the current site. */
export const getTenantBrandName = (): string => {
    const ui = getDomainUIConfig();
    return ui.brandName?.trim() || 'TradersPulse';
};

/** Short tagline shown under the brand name. */
export const getTenantTagline = (): string => 'SMART DERIV TOOLS';

/** Logo for the current site, if one is configured. */
export const getTenantLogoSrc = (): string => getDomainUIConfig().logoUrl || '';

/**
 * Subscribes to tenant config changes.
 *
 * Returns an unsubscribe function so `useEffect` cleanup keeps working. No
 * listener can currently fire, because the runtime config is fetched once
 * before first render and never replaced.
 */
export const subscribeActiveTenantConfig = (listener: Listener): (() => void) => {
    void listener;
    return () => {
        /* nothing to detach */
    };
};

/** Whether the current host is a tenant site rather than the master host. */
export const isTenantHost = (): boolean => Boolean(getDomainConfig().botsFolder);
