'use client';

import dynamic from 'next/dynamic';
import { ReactElement } from 'react';

// Togglen for nytt saksbildeoppsett ligger i sessionStorage, så serveren ville rendret feil tabgruppe
const SaksbildeSide = dynamic(() => import('@saksbilde/SaksbildeSide').then((mod) => mod.SaksbildeSide), {
    ssr: false,
});

export default function Page(): ReactElement {
    return <SaksbildeSide />;
}
