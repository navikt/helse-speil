'use client';

import Script from 'next/script';
import { ReactElement } from 'react';

import { erUtvikling } from '@/env';
import { useHarSkrivetilgang } from '@hooks/brukerrolleHooks';
import { innblikkHookNavn, installerInnblikkHook } from '@observability/innblikk';

installerInnblikkHook();

export function InnblikkScript({ nettstedId }: { nettstedId?: string }): ReactElement | null {
    const harSkrivetilgang = useHarSkrivetilgang();
    if (!nettstedId || !harSkrivetilgang) return null;

    return (
        <Script
            defer
            strategy="afterInteractive"
            src={`https://cdn.nav.no/team-researchops/sporing/sporing${erUtvikling ? '-dev' : ''}.js`}
            data-website-id={nettstedId}
            data-before-send={innblikkHookNavn}
        />
    );
}
