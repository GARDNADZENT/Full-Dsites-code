import { initializeRuntimeSiteConfig } from '@/config/runtime-site-config';
import { getDomainFeatures } from '../config';

/**
 * The TradersPulse tabs are opt-in per site, and the whole safety argument for
 * appending them rests on that default. These tests drive the real runtime
 * config loader -- the same code path production uses -- rather than reading a
 * constant, because the constant and the resolver could disagree.
 */

const baseConfig = (features?: Record<string, boolean>) => ({
    schemaVersion: 1,
    tenantId: '00000000-0000-4000-8000-000000000001',
    template: { id: 'traderspulse', version: '1.0.0' },
    site: { id: '00000000-0000-4000-8000-000000000002', name: 'Test site', hostname: 'localhost' },
    branding: { brandName: 'Test' },
    deriv: { gatewayUrl: '/api/deriv', appId: '1089' },
    ...(features ? { features } : {}),
});

const TRADERSPULSE_FLAGS = [
    'aiBots',
    'aiDeveloper',
    'dtrader',
    'tickPulse',
    'copyTrading',
    'calculator',
    'digitsAnalysis',
    'hybridBots',
    'tradePulse',
] as const;

const loadSite = async (features?: Record<string, boolean>) => {
    (global.fetch as jest.Mock) = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => baseConfig(features),
    });
    await initializeRuntimeSiteConfig();
    return getDomainFeatures();
};

describe('TradersPulse tab flags', () => {
    // The single most important case: a site whose config predates these tabs.
    // If this ever passes as enabled, every existing site silently gains panes.
    it('disables every TradersPulse tab when the site config says nothing about them', async () => {
        const features = await loadSite();

        for (const flag of TRADERSPULSE_FLAGS) {
            expect({ flag, enabled: features[flag] }).toEqual({ flag, enabled: false });
        }
    });

    it('enables only the tabs a site opts into, leaving the rest off', async () => {
        const features = await loadSite({ calculator: true });

        expect(features.calculator).toBe(true);
        expect(features.aiBots).toBe(false);
        expect(features.dtrader).toBe(false);
        expect(features.tradePulse).toBe(false);
    });

    it('honours an explicit false without falling back to enabled', async () => {
        const features = await loadSite({ calculator: false });

        expect(features.calculator).toBe(false);
    });

    // copy_trading was already a site_features column before this preset, so an
    // existing site may genuinely have it on. Reading it must not have changed.
    it('reads the pre-existing copy trading flag through the same key', async () => {
        const features = await loadSite({ copy_trading: true });

        expect(features.copyTrading).toBe(true);
    });

    it('leaves the original four tabs at their established defaults', async () => {
        const features = await loadSite();

        expect(features.botIdeas).toBe(true);
        expect(features.scanner).toBe(true);
        expect(features.autoTrades).toBe(true);
        // comboTrades is the one original flag that ships off.
        expect(features.comboTrades).toBe(false);
    });
});
