import type { AIBotSpec, AIEntryRule } from '@/utils/ai-bot-xml-builder';
export type AIStrategy = Required<
    Pick<
        AIBotSpec,
        | 'name'
        | 'symbol'
        | 'contractType'
        | 'barrier'
        | 'recoveryBarrier'
        | 'durationTicks'
        | 'baseStake'
        | 'martingaleMultiplier'
        | 'takeProfit'
        | 'stopLoss'
        | 'entryFilter'
        | 'entryDigit'
    >
> & {
    virtualHook: { virtualLosses: number; virtualWins: number } | null;
    rules?: AIEntryRule[];
    /**
     * Both of these are optional on AIBotSpec and the AI can emit them, but the
     * pick above omitted them, so ai-assistant.tsx could not read the values it
     * displays. Optional here, matching AIBotSpec — a strategy is still valid
     * without either.
     */
    hedge?: AIBotSpec['hedge'];
    marketRotation?: AIBotSpec['marketRotation'];
};
export function validateSpec(value: unknown): value is AIStrategy;
export function validateAnswer(value: unknown): value is { reply: string; spec: AIStrategy | null };
export function specProblem(value: unknown): string | null;
export function answerProblem(value: unknown): string | null;
export function sensitive(value: string): boolean;
