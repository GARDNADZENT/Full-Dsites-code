import React, { lazy, Suspense, useEffect, useState } from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useLocation, useNavigate } from 'react-router-dom';
import ChunkLoader from '@/components/loader/chunk-loader';
import { generateOAuthURL, isDomainFeatureEnabled } from '@/components/shared';
import DesktopWrapper from '@/components/shared_ui/desktop-wrapper';
import Dialog from '@/components/shared_ui/dialog';
import MobileWrapper from '@/components/shared_ui/mobile-wrapper';
import Tabs from '@/components/shared_ui/tabs/tabs';
import TradeTypeConfirmationModal from '@/components/trade-type-confirmation-modal';
import TradingViewComponent from '@/components/trading-view-chart/trading-view';
import TradingViewModal from '@/components/trading-view-chart/trading-view-modal';
import { DBOT_TABS, TAB_IDS } from '@/constants/bot-contents';
import { api_base, updateWorkspaceName } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { isDbotRTL } from '@/external/bot-skeleton/utils/workspace';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import {
    disableUrlParameterApplication,
    enableUrlParameterApplication,
    setupTradeTypeChangeListener,
} from '@/utils/blockly-url-param-handler';
import {
    checkAndShowTradeTypeModal,
    getModalState,
    handleTradeTypeCancel,
    handleTradeTypeConfirm,
    resetUrlParamProcessing,
    setModalStateChangeCallback,
} from '@/utils/trade-type-modal-handler';
import {
    LabelPairedChartLineCaptionRegularIcon,
    LabelPairedChartMixedCaptionRegularIcon,
    LabelPairedChartTrendUpCaptionRegularIcon,
    LabelPairedCircleStarCaptionRegularIcon,
    LabelPairedLightbulbCaptionRegularIcon,
    LabelPairedMagnifyingGlassPlusCaptionRegularIcon,
    LabelPairedObjectsColumnCaptionRegularIcon,
    LabelPairedPlayLgFillIcon,
    LabelPairedPuzzlePieceTwoCaptionBoldIcon,
} from '@deriv/quill-icons/LabelPaired';
import { LegacyGuide1pxIcon } from '@deriv/quill-icons/Legacy';
import { Localize, localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import RunPanel from '../../components/run-panel';
import AutoTrades from '../auto-trades/auto-trades';
import BestBots from '../best-bots';
import BotIdeas from '../bot-ideas';
import ChartModal from '../chart/chart-modal';
import Combo from '../combo';
import Dashboard from '../dashboard';
import RunStrategy from '../dashboard/run-strategy';
import Scanner from '../scanner';
import Analysistool from '../analysistool';
import './main.scss';

const ChartWrapper = lazy(() => import('../chart/chart-wrapper'));
const Tutorial = lazy(() => import('../tutorials'));
// TradersPulse panes. Kept lazy so a site that has not enabled one never pays
// for it in the initial download.
const RiskCalculator = lazy(() => import('../calculator'));
const AIBotsPage = lazy(() => import('../ai-bots'));
const AIDeveloperPage = lazy(() => import('../ai-developer'));
const DTraderPage = lazy(() => import('../dtrader'));
const TickPulsePage = lazy(() => import('../tick-pulse'));
const CopyTradingPage = lazy(() => import('../copy-trading/copy-trading'));
const DigitsAnalysisPage = lazy(() => import('../digits-analysis/digits-analysis'));
const HybridBotsPage = lazy(() => import('../hybrid-bots'));

const AppWrapper = observer(() => {
    const { connectionStatus } = useApiBase();
    const { dashboard, load_modal, run_panel, quick_strategy, summary_card, blockly_store } = useStore();
    const { is_loading } = blockly_store;
    const {
        active_tab,
        active_tour,
        is_chart_modal_visible,
        is_trading_view_modal_visible,
        setActiveTab,
        setWebSocketState,
        setActiveTour,
        setTourDialogVisibility,
    } = dashboard;
    const { dashboard_strategies } = load_modal;
    const {
        is_dialog_open,
        is_drawer_open,
        dialog_options,
        onCancelButtonClick,
        onCloseDialog,
        onOkButtonClick,
        stopBot,
    } = run_panel;
    const { is_open } = quick_strategy;
    const { cancel_button_text, ok_button_text, title, message, dismissable, is_closed_on_cancel } = dialog_options as {
        [key: string]: string;
    };
    const { clear } = summary_card;
    const { BOT_BUILDER, BOT_IDEAS, DASHBOARD, SCANNER: SCANNER_TAB, AUTO_TRADES, COMBO } = DBOT_TABS;
    const init_render = React.useRef(true);
    const hash = [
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
        'tutorial',
    ];
    const show_bot_ideas = isDomainFeatureEnabled('botIdeas');
    const show_scanner = isDomainFeatureEnabled('scanner');
    const show_auto_trades = isDomainFeatureEnabled('autoTrades');
    const show_combo = isDomainFeatureEnabled('comboTrades');

    /**
     * Per-site tab visibility for the TradersPulse tabs.
     *
     * The original four flags above are DomainFeatureFlags, a closed set. The
     * appended tabs need one rule each and must default to OFF: a site that was
     * configured before these tabs existed has no opinion about them, and
     * showing a brand-new pane to existing traders would be a surprise release.
     * `false` therefore means "this site has not opted in", not "you turned it
     * off" — the flag is only meaningful on sites that enabled it.
     *
     * The panes below are written as `cond ? <div/> : null`. The four original
     * panes use `cond && <div/>`, which widens the Tabs `label` prop to
     * `false | Element` against its ReactElement type — four of the app's
     * pre-existing errors. A JSX comment cannot be nested among these children
     * either, since it evaluates to undefined, so notes go here instead.
     */
    const isTradersPulseTabVisible: Record<number, boolean> = {
        [DBOT_TABS.AI_BOTS]: isDomainFeatureEnabled('aiBots'),
        [DBOT_TABS.AI_DEVELOPER]: isDomainFeatureEnabled('aiDeveloper'),
        [DBOT_TABS.DTRADER]: isDomainFeatureEnabled('dtrader'),
        [DBOT_TABS.TICK_PULSE]: isDomainFeatureEnabled('tickPulse'),
        [DBOT_TABS.COPY_TRADING]: isDomainFeatureEnabled('copyTrading'),
        [DBOT_TABS.CALCULATOR]: isDomainFeatureEnabled('calculator'),
        [DBOT_TABS.DIGITS_ANALYSIS]: isDomainFeatureEnabled('digitsAnalysis'),
        [DBOT_TABS.HYBRID_BOTS]: isDomainFeatureEnabled('hybridBots'),
        [DBOT_TABS.TRADE_PULSE]: isDomainFeatureEnabled('tradePulse'),
    };

    const isMainTabVisible = (tab_index: number) => {
        if (tab_index === BOT_IDEAS) return show_bot_ideas;
        if (tab_index === SCANNER_TAB) return show_scanner;
        if (tab_index === AUTO_TRADES) return show_auto_trades;
        if (tab_index === COMBO) return show_combo;
        if (tab_index in isTradersPulseTabVisible) return isTradersPulseTabVisible[tab_index] === true;
        return true;
    };
    const { isDesktop } = useDevice();
    const location = useLocation();
    const navigate = useNavigate();
    const [left_tab_shadow, setLeftTabShadow] = useState<boolean>(false);
    const [right_tab_shadow, setRightTabShadow] = useState<boolean>(false);

    // Trade type modal state
    const [tradeTypeModalState, setTradeTypeModalState] = useState(getModalState());

    /**
     * Helper function to get modal props with enhanced type safety and clear documentation
     *
     * Props serve distinct purposes:
     * - current_trade_type: Technical identifier for API/internal use (format: "category/type")
     * - current_trade_type_display_name: Human-readable name for UI display
     *
     * This separation ensures proper data flow between technical systems and user interface
     */
    const getTradeTypeModalProps = () => {
        const { tradeTypeData } = tradeTypeModalState;

        return {
            is_visible: tradeTypeModalState.isVisible,
            trade_type_display_name: tradeTypeData?.displayName || '',

            // Technical identifier for internal/API use (e.g., "callput/callput")
            // Used by backend systems and technical integrations
            current_trade_type: tradeTypeData?.currentTradeType
                ? `${tradeTypeData.currentTradeType.tradeTypeCategory}/${tradeTypeData.currentTradeType.tradeType}`
                : 'N/A',

            // Human-readable display name for UI (e.g., "Rise/Fall")
            // Used for user-facing text and modal content
            current_trade_type_display_name: tradeTypeData?.currentTradeTypeDisplayName || 'N/A',

            onConfirm: handleTradeTypeConfirm,
            onCancel: handleTradeTypeCancel,
        };
    };

    let tab_value: number | string = active_tab;
    const GetHashedValue = (tab: number) => {
        tab_value = location.hash?.split('#')[1];
        if (!tab_value) return isMainTabVisible(tab) ? tab : DBOT_TABS.BEST_BOTS;
        const hash_tab_index = Number(hash.indexOf(String(tab_value)));
        return hash_tab_index >= 0 && isMainTabVisible(hash_tab_index) ? hash_tab_index : DBOT_TABS.BEST_BOTS;
    };
    const active_hash_tab = GetHashedValue(active_tab);

    // Set up modal state change listener
    React.useEffect(() => {
        setModalStateChangeCallback(new_state => {
            setTradeTypeModalState(new_state);
        });
    }, [is_loading]);

    // Reset URL parameter processing when location changes
    React.useEffect(() => {
        resetUrlParamProcessing();
    }, [location.search]);

    React.useEffect(() => {
        const el_dashboard = document.getElementById('id-dbot-dashboard');
        const el_tutorial = document.getElementById('id-tutorials');

        const observer_dashboard = new window.IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setLeftTabShadow(false);
                    return;
                }
                setLeftTabShadow(true);
            },
            {
                root: null,
                threshold: 0.5, // set offset 0.1 means trigger if atleast 10% of element in viewport
            }
        );

        const observer_tutorial = new window.IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setRightTabShadow(false);
                    return;
                }
                setRightTabShadow(true);
            },
            {
                root: null,
                threshold: 0.5, // set offset 0.1 means trigger if atleast 10% of element in viewport
            }
        );
        observer_dashboard.observe(el_dashboard);
        observer_tutorial.observe(el_tutorial);
    });

    React.useEffect(() => {
        if (connectionStatus !== CONNECTION_STATUS.OPENED) {
            const is_bot_running = document.getElementById('db-animation__stop-button') !== null;
            if (is_bot_running) {
                clear();
                stopBot();
                api_base.setIsRunning(false);
                setWebSocketState(false);
            }
        }
    }, [clear, connectionStatus, setWebSocketState, stopBot]);

    // Update tab shadows height to match bot builder height
    const updateTabShadowsHeight = () => {
        const botBuilderEl = document.getElementById('id-bot-builder');
        const leftShadow = document.querySelector('.tabs-shadow--left') as HTMLElement;
        const rightShadow = document.querySelector('.tabs-shadow--right') as HTMLElement;

        if (botBuilderEl && leftShadow && rightShadow) {
            const height = botBuilderEl.offsetHeight;
            leftShadow.style.height = `${height}px`;
            rightShadow.style.height = `${height}px`;
        }
    };

    React.useEffect(() => {
        let pollTimeoutId: ReturnType<typeof setTimeout> | null = null;

        // Handle URL trade type parameters when switching to Bot Builder tab
        if (active_tab === BOT_BUILDER) {
            // Use requestAnimationFrame to ensure Blockly workspace is fully initialized
            requestAnimationFrame(() => {
                // Disable automatic URL parameter application to prevent changes before modal
                disableUrlParameterApplication();

                // Set up listener for manual trade type changes (only once)
                setupTradeTypeChangeListener();

                // Create unified handler for both immediate and delayed execution
                const handleTradeTypeModal = () => {
                    checkAndShowTradeTypeModal(
                        // onConfirm: Changes are now handled by the modal component
                        () => {
                            // Re-enable URL parameter application for future parameters
                            enableUrlParameterApplication();
                        },
                        // onCancel: URL parameter removal is now handled by the modal component
                        () => {}
                    );
                };

                // Wait for Blockly to finish loading before checking for URL parameters
                if (!blockly_store.is_loading) {
                    // Blockly is loaded, but add longer delay to ensure workspace is fully initialized
                    // and trade type fields are populated
                    setTimeout(() => {
                        handleTradeTypeModal();
                    }, 500);
                } else {
                    // Blockly is still loading, wait for it to finish with optimized polling
                    let pollAttempts = 0;
                    const maxPollAttempts = 10; // Maximum 5 seconds (10 * 500ms) - optimized performance

                    const checkBlocklyLoaded = () => {
                        if (!blockly_store.is_loading) {
                            handleTradeTypeModal();
                            return; // Exit polling once loaded
                        }

                        if (pollAttempts < maxPollAttempts) {
                            pollAttempts++;
                            // Use 500ms intervals for better performance (5x improvement from 100ms)
                            pollTimeoutId = setTimeout(checkBlocklyLoaded, 500);
                        } else {
                            console.warn(
                                'Blockly loading timeout after 5 seconds - proceeding without URL parameter check'
                            );
                        }
                    };

                    checkBlocklyLoaded();
                }
            });
        }

        // Cleanup function to prevent memory leaks
        return () => {
            if (pollTimeoutId) {
                clearTimeout(pollTimeoutId);
                pollTimeoutId = null;
            }
        };
    }, [active_tab, is_loading]);

    React.useEffect(() => {
        // Run on mount and when active tab changes
        updateTabShadowsHeight();

        if (is_open) {
            setTourDialogVisibility(false);
        }
        if (init_render.current) {
            setActiveTab(Number(active_hash_tab));
            if (!isDesktop) handleTabChange(Number(active_hash_tab));
            init_render.current = false;
        } else {
            // Preserve URL parameters when navigating
            const currentSearch = window.location.search;
            navigate(`${currentSearch}#${hash[active_tab] || hash[0]}`);
        }
        if (active_tour !== '') {
            setActiveTour('');
        }

        // Keep tab content scrollable. Older tutorial handling added a page-level
        // scroll lock, which can make every tab feel unscrollable.
        const mainElement = document.querySelector('.main__container');
        if (document.body.style.overflow === 'hidden') {
            document.body.style.overflow = '';
        }
        if (mainElement instanceof HTMLElement) {
            mainElement.classList.remove('no-scroll');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active_tab]);

    React.useEffect(() => {
        const trashcan_init_id = setTimeout(() => {
            if (active_tab === BOT_BUILDER && Blockly?.derivWorkspace?.trashcan) {
                const trashcanY = window.innerHeight - 250;
                let trashcanX;
                if (is_drawer_open) {
                    trashcanX = isDbotRTL() ? 380 : window.innerWidth - 460;
                } else {
                    trashcanX = isDbotRTL() ? 20 : window.innerWidth - 100;
                }
                Blockly?.derivWorkspace?.trashcan?.setTrashcanPosition(trashcanX, trashcanY);
            }
        }, 100);

        return () => {
            clearTimeout(trashcan_init_id); // Clear the timeout on unmount
        };
        //eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active_tab, is_drawer_open]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        if (dashboard_strategies.length > 0) {
            // Needed to pass this to the Callback Queue as on tab changes
            // document title getting override by 'Bot | Deriv' only
            timer = setTimeout(() => {
                updateWorkspaceName();
            });
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [dashboard_strategies, active_tab]);

    const handleTabChange = React.useCallback(
        (tab_index: number) => {
            setActiveTab(tab_index);
            const el_id = TAB_IDS[tab_index];
            if (el_id) {
                const el_tab = document.getElementById(el_id);
                setTimeout(() => {
                    el_tab?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
                }, 10);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [active_tab]
    );

    // [AI]
    const handleLoginGeneration = async () => {
        const oauthUrl = await generateOAuthURL();
        if (oauthUrl) {
            window.location.replace(oauthUrl);
        } else {
            console.error('Failed to generate OAuth URL');
        }
    };
    // [/AI]
    return (
        <React.Fragment>
            <div className='main'>
                <div
                    className={classNames('main__container', {
                        'main__container--active': active_tour && active_tab === DASHBOARD && !isDesktop,
                    })}
                >
                    <div>
                        {!isDesktop && left_tab_shadow && <span className='tabs-shadow tabs-shadow--left' />}{' '}
                        <Tabs active_index={active_tab} className='main__tabs' onTabItemClick={handleTabChange} top>
                            {show_bot_ideas && (
                                <div
                                    label={
                                        <>
                                            <LabelPairedLightbulbCaptionRegularIcon
                                                height='24px'
                                                width='24px'
                                                fill='#f97316'
                                            />
                                            <Localize i18n_default_text='Bot Ideas' />
                                        </>
                                    }
                                    id='id-bot-ideas'
                                >
                                    <BotIdeas />
                                </div>
                            )}
                            <div
                                label={
                                    <>
                                        <LabelPairedCircleStarCaptionRegularIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <Localize i18n_default_text='Best Bots' />
                                    </>
                                }
                                id='id-best-bots'
                            >
                                <BestBots />
                            </div>
                            <div
                                label={
                                    <>
                                        <LabelPairedObjectsColumnCaptionRegularIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <Localize i18n_default_text='Dashboard' />
                                    </>
                                }
                                id='id-dbot-dashboard'
                            >
                                <Dashboard handleTabChange={handleTabChange} />
                            </div>
                            <div
                                label={
                                    <>
                                        <LabelPairedPuzzlePieceTwoCaptionBoldIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <Localize i18n_default_text='Bot Builder' />
                                    </>
                                }
                                id='id-bot-builder'
                            />
                            {show_auto_trades && (
                                <div
                                    label={
                                        <>
                                            <LabelPairedChartTrendUpCaptionRegularIcon
                                                height='24px'
                                                width='24px'
                                                fill='#f97316'
                                            />
                                            <Localize i18n_default_text='Auto Trades' />
                                        </>
                                    }
                                    id='id-auto-trades'
                                >
                                    <AutoTrades />
                                </div>
                            )}
                            {show_combo && (
                                <div
                                    label={
                                        <>
                                            <LabelPairedChartMixedCaptionRegularIcon
                                                height='24px'
                                                width='24px'
                                                fill='#f97316'
                                            />
                                            <Localize i18n_default_text='Combo' />
                                        </>
                                    }
                                    id='id-combo'
                                >
                                    <Combo />
                                </div>
                            )}
                            {show_scanner && (
                                <div
                                    label={
                                        <>
                                            <LabelPairedMagnifyingGlassPlusCaptionRegularIcon
                                                height='24px'
                                                width='24px'
                                                fill='#f97316'
                                            />
                                            <Localize i18n_default_text='Scanner' />
                                        </>
                                    }
                                    id='id-scanner'
                                >
                                    <Scanner />
                                </div>
                            )}
                            <div
                                label={
                                    <>
                                        <LabelPairedChartLineCaptionRegularIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <Localize i18n_default_text='Charts' />
                                    </>
                                }
                                id={
                                    is_chart_modal_visible || is_trading_view_modal_visible
                                        ? 'id-charts--disabled'
                                        : 'id-charts'
                                }
                            >
                                <Suspense
                                    fallback={<ChunkLoader message={localize('Please wait, loading chart...')} />}
                                >
                                    <ChartWrapper show_digits_stats={false} />
                                </Suspense>
                            </div>
                            <div
                                label={
                                    <>
                                        <LabelPairedChartLineCaptionRegularIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <Localize i18n_default_text='Analysis Tool' />
                                    </>
                                }
                                id='id-analysistool'
                            >
                                <Analysistool />
                            </div>
                            <div
                                label={
                                    <>
                                        <LabelPairedChartTrendUpCaptionRegularIcon
                                            height='24px'
                                            width='24px'
                                            fill='#f97316'
                                        />
                                        <span>TradingView</span>
                                    </>
                                }
                                id='id-tradingview'
                            >
                                <div className='main__iframe-page'>
                                    <TradingViewComponent />
                                </div>
                            </div>
                            <div
                                label={
                                    <>
                                        <LegacyGuide1pxIcon
                                            height='16px'
                                            width='16px'
                                            fill='#f97316'
                                            className='icon-orange-fill-g-path'
                                        />
                                        <Localize i18n_default_text='Tutorials' />
                                    </>
                                }
                                id='id-tutorials'
                            >
                                <div className='tutorials-wrapper'>
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading tutorials...')} />
                                        }
                                    >
                                        <Tutorial handleTabChange={handleTabChange} />
                                    </Suspense>
                                </div>
                            </div>
                            {isTradersPulseTabVisible[DBOT_TABS.CALCULATOR] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 4v4h10V6H7zm0 6v2h2v-2H7zm4 0v2h2v-2h-2zm4 0v2h2v-2h-2zM7 16v2h2v-2H7zm4 0v2h2v-2h-2zm4 0v2h2v-2h-2z' />
                                            </svg>
                                            <Localize i18n_default_text='Calculator' />
                                        </>
                                    }
                                    id='id-calculator'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading calculator...')} />
                                        }
                                    >
                                        <RiskCalculator />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.AI_BOTS] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M12 2a1.75 1.75 0 1 1 0 3.5V7h4.5A3.5 3.5 0 0 1 20 10.5V12h1.5v3H20v2.5A3.5 3.5 0 0 1 16.5 21h-9A3.5 3.5 0 0 1 4 17.5V15H2.5v-3H4v-1.5A3.5 3.5 0 0 1 7.5 7H11V5.5A1.75 1.75 0 0 1 12 2zm-3 9.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8.5 17h7v1.5h-7V17z' />
                                            </svg>
                                            <Localize i18n_default_text='AI Bots' />
                                        </>
                                    }
                                    id='id-ai-bots'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading ai bots...')} />
                                        }
                                    >
                                        <AIBotsPage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.AI_DEVELOPER] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3h1V6a4 4 0 0 1 4-4zm-2 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z' />
                                            </svg>
                                            <Localize i18n_default_text='AI Developer' />
                                        </>
                                    }
                                    id='id-ai-developer'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading ai developer...')} />
                                        }
                                    >
                                        <AIDeveloperPage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.DTRADER] ? (
                                <div
                                    label={
                                        <>
                                            <LabelPairedPlayLgFillIcon height='14px' width='14px' fill='var(--text-general)' />
                                            <Localize i18n_default_text='DTrader' />
                                        </>
                                    }
                                    id='id-dtrader'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading dtrader...')} />
                                        }
                                    >
                                        <DTraderPage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.TICK_PULSE] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M12 2a10 10 0 1 0 10 10A10.01 10.01 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8.01 8.01 0 0 1-8 8zm-1.1-5.2L8.4 9.6 6.8 13H4.5v-2h1.1l2.8-5.8 2.6 5.4 2.1-3.8 1.8 3.2h4.6v2h-5.8l-.8-1.4-2 3.6z' />
                                            </svg>
                                            <Localize i18n_default_text='TickPulse' />
                                        </>
                                    }
                                    id='id-tick-pulse'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading tickpulse...')} />
                                        }
                                    >
                                        <TickPulsePage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.COPY_TRADING] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z' />
                                            </svg>
                                            <Localize i18n_default_text='Copy Trading' />
                                        </>
                                    }
                                    id='id-copy-trading'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading copy trading...')} />
                                        }
                                    >
                                        <CopyTradingPage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.DIGITS_ANALYSIS] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M3 3h4v18H3V3zm7 6h4v12h-4V9zm7-4h4v16h-4V5z' />
                                            </svg>
                                            <Localize i18n_default_text='Digits Analysis' />
                                        </>
                                    }
                                    id='id-digits-analysis'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading digits analysis...')} />
                                        }
                                    >
                                        <DigitsAnalysisPage />
                                    </Suspense>
                                </div>
                            ) : null}
                            {isTradersPulseTabVisible[DBOT_TABS.HYBRID_BOTS] ? (
                                <div
                                    label={
                                        <>
                                            <svg width='15' height='15' viewBox='0 0 24 24' fill='none'>
                                                <path d='M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3h1V6a4 4 0 0 1 4-4zm-2 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z' />
                                            </svg>
                                            <Localize i18n_default_text='Hybrid Bots' />
                                        </>
                                    }
                                    id='id-hybrid-bots'
                                >
                                    <Suspense
                                        fallback={
                                            <ChunkLoader message={localize('Please wait, loading hybrid bots...')} />
                                        }
                                    >
                                        <HybridBotsPage />
                                    </Suspense>
                                </div>
                            ) : null}
                        </Tabs>
                        {!isDesktop && right_tab_shadow && <span className='tabs-shadow tabs-shadow--right' />}{' '}
                    </div>
                </div>
            </div>
            <DesktopWrapper>
                <div className='main__run-strategy-wrapper'>
                    <RunStrategy />
                    <RunPanel />
                </div>
                <ChartModal />
                <TradingViewModal />
            </DesktopWrapper>
            <MobileWrapper>{!is_open && <RunPanel />}</MobileWrapper>
            <Dialog
                cancel_button_text={cancel_button_text || localize('Cancel')}
                className='dc-dialog__wrapper--fixed'
                confirm_button_text={ok_button_text || localize('Ok')}
                has_close_icon
                is_mobile_full_width={false}
                is_visible={is_dialog_open}
                onCancel={onCancelButtonClick}
                onClose={onCloseDialog}
                onConfirm={onOkButtonClick || onCloseDialog}
                portal_element_id='modal_root'
                title={title}
                login={handleLoginGeneration}
                dismissable={dismissable} // Prevents closing on outside clicks
                is_closed_on_cancel={is_closed_on_cancel}
            >
                {message}
            </Dialog>

            {/* Trade Type Confirmation Modal */}
            {(() => {
                const modalProps = getTradeTypeModalProps();
                return (
                    <TradeTypeConfirmationModal
                        is_visible={modalProps.is_visible}
                        trade_type_display_name={modalProps.trade_type_display_name}
                        current_trade_type={modalProps.current_trade_type}
                        current_trade_type_display_name={modalProps.current_trade_type_display_name}
                        onConfirm={modalProps.onConfirm}
                        onCancel={modalProps.onCancel}
                    />
                );
            })()}
        </React.Fragment>
    );
});

export default AppWrapper;
