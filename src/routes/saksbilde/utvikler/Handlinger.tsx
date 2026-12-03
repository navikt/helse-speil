import { ComponentType, useState } from 'react';

import { Select, VStack } from '@navikt/ds-react';

import { ApiHendelse } from '@io/rest/generated/spesialist.schemas';
import { SpleisVedtaksperiode } from '@io/rest/spleis';
import { AvstemPerson } from '@saksbilde/utvikler/AvstemPerson';
import { ForkastVedtaksperiode } from '@saksbilde/utvikler/ForkastVedtaksperiode';
import { KnyttTilInntektsmelding } from '@saksbilde/utvikler/KnyttTilInntektsmelding';
import { PåminnVedtaksperiode } from '@saksbilde/utvikler/PåminnVedtaksperiode';

interface HandlingProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
    hendelser: ApiHendelse[];
}

interface Handlingsvalg {
    label: string;
    Komponent: ComponentType<HandlingProps>;
    vises?: (vedtaksperiode: SpleisVedtaksperiode) => boolean;
}

type Handling = 'påminnelse' | 'anmodning_om_forkasting' | 'person_avstemming' | 'inntektsmelding';

const handlinger: Record<Handling, Handlingsvalg> = {
    påminnelse: { label: 'Påminn vedtaksperiode', Komponent: PåminnVedtaksperiode },
    anmodning_om_forkasting: { label: 'Forkast vedtaksperiode', Komponent: ForkastVedtaksperiode },
    person_avstemming: { label: 'Avstem person', Komponent: AvstemPerson },
    inntektsmelding: {
        label: 'Knytt til inntektsmelding',
        Komponent: KnyttTilInntektsmelding,
        vises: (vedtaksperiode) => vedtaksperiode.tilstand === 'AVVENTER_INNTEKTSMELDING',
    },
};

interface HandlingerProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
    hendelser?: ApiHendelse[];
}

export function Handlinger({ vedtaksperiode, fødselsnummer, hendelser = [] }: HandlingerProps) {
    const [handling, setHandling] = useState<Handling>('påminnelse');
    const tilgjengelige = (Object.keys(handlinger) as Handling[]).filter(
        (it) => handlinger[it].vises?.(vedtaksperiode) ?? true,
    );
    const valgtHandling = tilgjengelige.includes(handling) ? handling : 'påminnelse';
    const { Komponent } = handlinger[valgtHandling];

    return (
        <VStack gap="space-24">
            <Select
                label="Handling"
                size="small"
                className="max-w-[40rem]"
                value={valgtHandling}
                onChange={(event) => setHandling(event.target.value as Handling)}
            >
                {tilgjengelige.map((verdi) => (
                    <option key={verdi} value={verdi}>
                        {handlinger[verdi].label}
                    </option>
                ))}
            </Select>
            <Komponent
                key={`${valgtHandling}-${vedtaksperiode.id}`}
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                hendelser={hendelser}
            />
        </VStack>
    );
}
