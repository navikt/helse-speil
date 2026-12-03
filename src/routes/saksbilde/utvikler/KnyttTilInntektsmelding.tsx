import { useState } from 'react';

import { BodyShort, Radio, RadioGroup } from '@navikt/ds-react';

import {
    ApiHendelse,
    ApiHendelsetype,
    ApiInntektsmelding,
    ApiInntektsmeldingType,
} from '@io/rest/generated/spesialist.schemas';
import { SpleisVedtaksperiode, useSpleisHendelseQuery } from '@io/rest/spleis';
import { SpoutHandling } from '@saksbilde/utvikler/SpoutHandling';
import { getFormattedDateString, getFormattedDatetimeString } from '@utils/date';
import { somPengerUtenDesimaler } from '@utils/locale';

interface KnyttTilInntektsmeldingProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
    hendelser: ApiHendelse[];
}

export function KnyttTilInntektsmelding({ vedtaksperiode, fødselsnummer, hendelser }: KnyttTilInntektsmeldingProps) {
    const inntektsmeldinger = hendelser
        .filter(erInntektsmelding)
        .sort((a, b) => Date.parse(b.mottattDato) - Date.parse(a.mottattDato));
    const [valgtId, setValgtId] = useState(inntektsmeldinger[0]?.id ?? '');

    if (inntektsmeldinger.length === 0) {
        return <BodyShort size="small">Fant ingen inntektsmeldinger i hendelsene for perioden</BodyShort>;
    }

    return (
        <SpoutHandling
            tittel="Knytt til inntektsmelding"
            beskrivelse="Spleis bruker inntekt og refusjon fra den valgte inntektsmeldingen og legger på varsel RV_IM_27. Spleis ignorerer meldingen hvis perioden ikke lenger venter på inntektsmelding, eller hvis inntektsmeldingen gjelder en annen arbeidsgiver. Meldingen markeres med deg som avsender og auditlogges med begrunnelsen."
            knappetekst="Knytt til inntektsmelding"
            kvitteringstittel="Inntektsmelding knyttet"
            feiltittel="Kunne ikke knytte til inntektsmelding"
            melding={lagMelding(vedtaksperiode, fødselsnummer, valgtId)}
            vedtaksperiodeId={vedtaksperiode.id}
            fødselsnummer={fødselsnummer}
        >
            <RadioGroup legend="Velg inntektsmelding" size="small" value={valgtId} onChange={setValgtId}>
                {inntektsmeldinger.map((inntektsmelding) => (
                    <Radio key={inntektsmelding.id} value={inntektsmelding.id}>
                        Mottatt {getFormattedDatetimeString(inntektsmelding.mottattDato)} · Inntektsdato:{' '}
                        <Inntektsdato meldingsreferanseId={inntektsmelding.id} /> · Beregnet inntekt per måned:{' '}
                        {somPengerUtenDesimaler(inntektsmelding.beregnetInntekt)} · Meldingsreferanse:{' '}
                        {inntektsmelding.id}
                    </Radio>
                ))}
            </RadioGroup>
        </SpoutHandling>
    );
}

// Inntektsdato finnes ikke i ApiInntektsmelding, så vi leser den fra inntektsmeldingen Spleis har lagret
function Inntektsdato({ meldingsreferanseId }: { meldingsreferanseId: string }) {
    const { data, isPending, error } = useSpleisHendelseQuery(meldingsreferanseId);
    if (isPending) return 'henter…';
    if (error) return 'kunne ikke hentes';
    const inntektsdato = (data as { inntektsdato?: string | null }).inntektsdato;
    return inntektsdato ? getFormattedDateString(inntektsdato) : 'ikke oppgitt';
}

function erInntektsmelding(hendelse: ApiHendelse): hendelse is ApiInntektsmelding {
    return (
        hendelse.hendelsetype === ApiHendelsetype.INNTEKTSMELDING &&
        hendelse.type === ApiInntektsmeldingType.ApiInntektsmelding
    );
}

function lagMelding(vedtaksperiode: SpleisVedtaksperiode, fødselsnummer: string, inntektsmeldingId: string) {
    return {
        '@event_name': 'inntektsopplysninger_fra_lagret_inntektsmelding',
        fødselsnummer,
        organisasjonsnummer: vedtaksperiode.organisasjonsnummer,
        yrkesaktivitetstype: vedtaksperiode.yrkesaktivitetstype,
        vedtaksperiodeId: vedtaksperiode.id,
        inntektsmeldingMeldingsreferanseId: inntektsmeldingId,
    };
}
