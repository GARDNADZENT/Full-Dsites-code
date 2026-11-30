type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

/**
 * TradersPulse-style tabs, appended after our existing 0-10 block.
 *
 * `DBOT_TABS` is an index map: `TAB_IDS[DBOT_TABS.X]` must address X's pane in
 * `main.tsx`, and the URL hash stores the raw number. Inserting anything in the
 * middle would renumber COMBO, SCANNER, CHART, ANALYSIS_TOOL, TRADINGVIEW and
 * TUTORIAL, silently breaking deep links on sites that are already live. The new
 * tabs are therefore appended, and each one is additionally gated per site by a
 * feature flag so a site only sees the panes its config enables.
 */
export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    BOT_IDEAS: 0,
    BEST_BOTS: 1,
    DASHBOARD: 2,
    BOT_BUILDER: 3,
    AUTO_TRADES: 4,
    COMBO: 5,
    SCANNER: 6,
    CHART: 7,
    ANALYSIS_TOOL: 8,
    TRADINGVIEW: 9,
    TUTORIAL: 10,
    // TradersPulse presets. Feature keys in runtime config: aiBots,
    // aiDeveloper, dtrader, tickPulse, copyTrading, calculator,
    // digitsAnalysis, hybridBots, tradePulse.
    AI_BOTS: 11,
    AI_DEVELOPER: 12,
    DTRADER: 13,
    TICK_PULSE: 14,
    COPY_TRADING: 15,
    CALCULATOR: 16,
    DIGITS_ANALYSIS: 17,
    HYBRID_BOTS: 18,
    TRADE_PULSE: 19,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
    'id-bot-ideas',
    'id-best-bots',
    'id-dbot-dashboard',
    'id-bot-builder',
    'id-auto-trades',
    'id-combo',
    'id-scanner',
    'id-charts',
    'id-analysistool',
    'id-tradingview',
    'id-tutorials',
    // Appended — see the note on DBOT_TABS above.
    'id-ai-bots',
    'id-ai-developer',
    'id-dtrader',
    'id-tick-pulse',
    'id-copy-trading',
    'id-calculator',
    'id-digits-analysis',
    'id-hybrid-bots',
    'id-tradepulse',
];

export const DEBOUNCE_INTERVAL_TIME = 500;

/**
 * `DBOT_TABS` and `TAB_IDS` are two representations of one list, and nothing in
 * TypeScript ties them together: a tab added to one and forgotten in the other
 * renders a pane with no label, or a label with no pane. Worse, the hash in the
 * URL stores the raw index, so a gap silently mis-addresses every later tab.
 *
 * Throws at module load — in development and in tests — rather than shipping a
 * site whose tabs are quietly wrong. Cheap enough to leave on in production.
 */
export const assertTabRegistryConsistent = (): void => {
    const indices = Object.values(DBOT_TABS).sort((a, b) => a - b);
    const expected = indices.map((_, position) => position);

    if (indices.length !== TAB_IDS.length) {
        throw new Error(
            `Tab registry mismatch: DBOT_TABS has ${indices.length} entries but TAB_IDS has ${TAB_IDS.length}. Every tab needs one of each, or the URL hash mis-addresses later tabs.`
        );
    }

    const gap = indices.find((value, position) => value !== expected[position]);
    if (gap !== undefined) {
        throw new Error(
            `Tab registry must use contiguous indices starting at 0; found ${gap} where ${expected[indices.indexOf(gap)]} was expected. Append new tabs instead of inserting them.`
        );
    }
};

assertTabRegistryConsistent();
