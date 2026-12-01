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
    // The runtime config from public-site-config is camelCase, but getDomainConfig
    // looks flags up by snake_case key with an alias table. Without an alias for
    // these keys every new tab silently resolved to its fallback: the database
    // said on, the edge function emitted on, and the pane was still hidden. This
    // pins the camelCase path so the alias table cannot drift again.
    it('resolves the camelCase keys the edge function actually emits', async () => {
        const features = await loadSite({
            aiBots: true,
            dtrader: true,
            tickPulse: true,
            calculator: true,
            digitsAnalysis: true,
            hybridBots: true,
            aiDeveloper: false,
            copyTrading: false,
            tradePulse: false,
        });

        expect(features.aiBots).toBe(true);
        expect(features.dtrader).toBe(true);
        expect(features.tickPulse).toBe(true);
        expect(features.calculator).toBe(true);
        expect(features.digitsAnalysis).toBe(true);
        expect(features.hybridBots).toBe(true);
        expect(features.aiDeveloper).toBe(false);
        expect(features.copyTrading).toBe(false);
        expect(features.tradePulse).toBe(false);
    });

    // A site whose config omits the features block entirely must not gain a tab.
    // The loader is asserted to have actually loaded, so this cannot pass by the
    // config failing to load and everything falling back to defaults.
    it('keeps every tab off for a site configured before the preset existed', async () => {
        (global.fetch as jest.Mock) = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => baseConfig(),
        });
        const loaded = await initializeRuntimeSiteConfig();
        expect(loaded?.template.id).toBe('traderspulse');

        const features = getDomainFeatures();
        for (const flag of TRADERSPULSE_FLAGS) {
            expect({ flag, enabled: features[flag] }).toEqual({ flag, enabled: false });
        }
    });
});
