import type { DerivFeature, DerivScope } from '@reef-sites/shared-types';

export interface TemplateDefinition {
    id: string;
    version: string;
    name: string;
    description: string;
    runtimePackage: string;
    supportedTradeTypes: string[];
    supportedPages: string[];
    requiredScopes: DerivScope[];
    optionalFeatures: DerivFeature[];
    releaseStatus: 'draft' | 'approved' | 'deprecated' | 'disabled';
}

export const TEMPLATE_REGISTRY: readonly TemplateDefinition[] = Object.freeze([
    {
        id: 'deriv-bot',
        version: '1.0.0',
        name: 'Deriv Bot',
        description: 'Production Blockly bot and Options trading runtime.',
        runtimePackage: 'trading-bot-template',
        supportedTradeTypes: ['options', 'bots'],
        supportedPages: ['home', 'bot', 'charts', 'portfolio', 'profit_table', 'statement', 'support', 'legal'],
        requiredScopes: ['trade'],
        optionalFeatures: ['public_market_data', 'account_list', 'options_trading', 'markup_statistics'],
        releaseStatus: 'approved',
    },
    {
        // The TradersPulse tab set, expressed as a preset over our own runtime.
        //
        // Same runtime binary as deriv-bot: these tabs are panes appended to the
        // existing TAB_IDS registry and gated per site by a feature flag, so there
        // is no separate build to keep in sync. Pages are listed in TAB_IDS order;
        // the index is what the URL hash stores, so this order is part of the
        // contract and must only grow at the end.
        //
        // Deliberately absent: TradersPulse's makoti-widget (high/low, over/under,
        // differs engines). Their Auto Trades was only a shell around those
        // panels; ours is a standalone implementation and is what ships here.
        id: 'traderspulse',
        version: '1.0.0',
        name: 'TradersPulse',
        description:
            'Bot builder plus AI bots, dtrader, tick pulse, copy trading, calculator, digits analysis and the trade pulse planner.',
        runtimePackage: 'trading-bot-template',
        supportedTradeTypes: ['options', 'bots'],
        supportedPages: [
            'bot_ideas',
            'best_bots',
            'dashboard',
            'bot_builder',
            'auto_trades',
            'combo',
            'scanner',
            'chart',
            'analysistool',
            'tradingview',
            'tutorials',
            'ai_bots',
            'ai_developer',
            'dtrader',
            'tick_pulse',
            'copy_trading',
            'calculator',
            'digits_analysis',
            'hybrid_bots',
            'trade_pulse',
        ],
        requiredScopes: ['trade'],
        optionalFeatures: [
            'public_market_data',
            'account_list',
            'options_trading',
            'markup_statistics',
        ],
        releaseStatus: 'approved',
    },
]);

/**
 * Feature keys a site must set in its runtime config to switch on each
 * TradersPulse pane. Kept next to the preset so the registry and the runtime's
 * `getDomainConfig()` cannot drift: every key here is read there, and every tab
 * after index 10 is gated on one of them.
 *
 * All default to false. A site created before this preset existed has no opinion
 * about these tabs and must not silently gain them.
 */
export const TRADERSPULSE_FEATURE_KEYS = Object.freeze([
    'ai_bots',
    'ai_developer',
    'dtrader',
    'tick_pulse',
    'copy_trading',
    'calculator',
    'digits_analysis',
    'hybrid_bots',
    'trade_pulse',
] as const);

export type TradersPulseFeatureKey = (typeof TRADERSPULSE_FEATURE_KEYS)[number];

/** Every TradersPulse tab key, mapped to the flag that enables it. */
export const TRADERSPULSE_TAB_FLAGS: Readonly<Record<string, TradersPulseFeatureKey>> = Object.freeze({
    ai_bots: 'ai_bots',
    ai_developer: 'ai_developer',
    dtrader: 'dtrader',
    tick_pulse: 'tick_pulse',
    copy_trading: 'copy_trading',
    calculator: 'calculator',
    digits_analysis: 'digits_analysis',
    hybrid_bots: 'hybrid_bots',
    trade_pulse: 'trade_pulse',
});

export function findTemplate(id: string, version?: string): TemplateDefinition | undefined {
    return TEMPLATE_REGISTRY.find(template => template.id === id && (!version || template.version === version));
}

