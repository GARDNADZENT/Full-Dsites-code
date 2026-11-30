/**
 * Type shim for @deriv-com/translations.
 *
 * The package ships JavaScript without declarations, so every `import { Localize }`
 * in the app was an implicit-any error -- 189 of them before this file existed,
 * which buried real errors in the noise. This declares only the surface the app
 * actually uses; add to it rather than casting at each call site.
 */
declare module '@deriv-com/translations' {
    import type { ComponentType, ReactElement, ReactNode } from 'react';

    export interface LocalizeProps {
        i18n_default_text: string;
        values?: Record<string, string | number>;
        components?: ReactElement[];
        shouldUnescape?: boolean;
        children?: ReactNode;
    }

    export const Localize: ComponentType<LocalizeProps>;

    export function localize(text: string, values?: Record<string, string | number>): string;

    export function useTranslations(): {
        localize: typeof localize;
        currentLanguage: string;
        changeLanguage: (language: string) => void;
        isLocalize: boolean;
    };

    export const TranslationContext: React.Context<unknown>;
}
