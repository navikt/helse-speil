'use client';

import 'dayjs/locale/nb';
import type { WritableAtom } from 'jotai';
import { Provider } from 'jotai';
import { useHydrateAtoms } from 'jotai/utils';
import { ThemeProvider } from 'next-themes';
import { usePathname } from 'next/navigation';
import { PropsWithChildren, ReactElement, ReactNode, useEffect, useState } from 'react';

import { configureLogger } from '@navikt/next-logger';

import useExposeQueryClient from '@app/useExposeQueryClient';
import { Bruker, BrukerContext } from '@auth/brukerContext';
import { AnonymizationProvider } from '@components/anonymization/context';
import { useLoadingToast } from '@hooks/useLoadingToast';
import { prøvPåNyttVedForbigåendeFeil } from '@io/rest/retry';
import { InnblikkScript } from '@observability/InnblikkScript';
import { initInstrumentation } from '@observability/faro';
import { settInnblikkAnalyseId } from '@observability/innblikk';
import { hydrateDialogmeldingFilters } from '@oversikt/table/state/dialogmeldingFilter';
import { hydrateFilters } from '@oversikt/table/state/filter';
import { useFetchPersonQuery } from '@state/person';
import { hydrateToggleState } from '@state/toggles';
import { useSetVarsler } from '@state/varsler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@utils/dayjs.setup';

initInstrumentation();
configureLogger({});

type Props = {
    bruker: Bruker;
    analyseId?: string;
    innblikkKode?: string;
};

export const Providers = ({ children, bruker, analyseId, innblikkKode }: PropsWithChildren<Props>): ReactElement => {
    settInnblikkAnalyseId(analyseId);
    const [queryClient] = useState(
        () => new QueryClient({ defaultOptions: { queries: { retry: prøvPåNyttVedForbigåendeFeil } } }),
    );
    const [atomValues] = useState(getAtomValues);
    useExposeQueryClient(queryClient);

    return (
        <ThemeProvider attribute="class" enableSystem={false} defaultTheme="light" disableTransitionOnChange={false}>
            <QueryClientProvider client={queryClient}>
                <InnblikkScript nettstedId={innblikkKode} />
                <Provider>
                    <AtomsHydrator atomValues={atomValues}>
                        <SyncAlerts>
                            <AnonymizationProvider>
                                <div id="root">
                                    <BrukerContext.Provider value={bruker}>{children}</BrukerContext.Provider>
                                </div>
                            </AnonymizationProvider>
                        </SyncAlerts>
                    </AtomsHydrator>
                </Provider>
            </QueryClientProvider>
        </ThemeProvider>
    );
};

function getAtomValues() {
    return typeof window !== 'undefined' ? [hydrateToggleState(), hydrateFilters(), hydrateDialogmeldingFilters()] : [];
}

function AtomsHydrator({
    atomValues,
    children,
}: {
    atomValues: Iterable<readonly [WritableAtom<unknown, [never], unknown>, unknown]>;
    children: ReactNode;
}) {
    useHydrateAtoms(
        new Map(
            atomValues
                ? Array.from(atomValues, ([atom, value]) => [
                      atom as unknown as WritableAtom<unknown, [unknown], unknown>,
                      value,
                  ])
                : [],
        ),
    );
    return children;
}

const SyncAlerts = ({ children }: PropsWithChildren): ReactNode => {
    const { loading } = useFetchPersonQuery();

    useLoadingToast({ isLoading: loading, message: 'Henter person' });

    useSyncAlertsToLocation();

    return children;
};

const useSyncAlertsToLocation = () => {
    const pathname = usePathname();
    const setVarsler = useSetVarsler();

    useEffect(() => {
        setVarsler((prevState) =>
            prevState.filter((it) => it.scope === pathname || (it.name === 'tildeling' && pathname !== '/')),
        );
    }, [pathname, setVarsler]);
};
