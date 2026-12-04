import { useState } from 'react';

import { BodyShort, Loader, Radio, RadioGroup } from '@navikt/ds-react';

import { SpleisInntektsmelding, SpleisVedtaksperiode, useSpleisInntektsmeldingerQuery } from '@io/rest/spleis';
import { SpoutHandling } from '@saksbilde/utvikler/SpoutHandling';
import { getFormattedDateString, getFormattedDatetimeString } from '@utils/date';
import { somPengerUtenDesimaler } from '@utils/locale';

interface KnyttTilInntektsmeldingProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
    personPseudoId: string;
}

export function KnyttTilInntektsmelding({
    vedtaksperiode,
    fødselsnummer,
    personPseudoId,
}: KnyttTilInntektsmeldingProps) {
    const { data, isPending, error } = useSpleisInntektsmeldingerQuery(
        personPseudoId,
        vedtaksperiode.fom,
        vedtaksperiode.tom,
        vedtaksperiode.organisasjonsnummer,
    );

    if (isPending) return <Loader size="small" title="Henter inntektsmeldinger fra Spleis" />;
    if (error) return <BodyShort size="small">Kunne ikke hente inntektsmeldinger: {error.message}</BodyShort>;
    if (data.length === 0) {
        return <BodyShort size="small">Fant ingen inntektsmeldinger som overlapper perioden</BodyShort>;
    }

    return (
        <VelgInntektsmelding vedtaksperiode={vedtaksperiode} fødselsnummer={fødselsnummer} inntektsmeldinger={data} />
    );
}

interface VelgInntektsmeldingProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
    inntektsmeldinger: SpleisInntektsmelding[];
}

function VelgInntektsmelding({ vedtaksperiode, fødselsnummer, inntektsmeldinger }: VelgInntektsmeldingProps) {
    const [valgtId, setValgtId] = useState(inntektsmeldinger[0]!.meldingsreferanseId);

    return (
        <SpoutHandling
            tittel="Knytt til inntektsmelding"
            beskrivelse="Listen viser inntektsmeldinger fra samme arbeidsgiver der arbeidsgiverperioden, første fraværsdag eller inntektsdatoen overlapper perioden. Spleis bruker inntekt og refusjon fra den valgte inntektsmeldingen og legger på varsel RV_IM_27. Spleis ignorerer meldingen hvis perioden ikke lenger venter på inntektsmelding, eller hvis inntektsmeldingen gjelder en annen arbeidsgiver. Meldingen markeres med deg som avsender og auditlogges med begrunnelsen."
            knappetekst="Knytt til inntektsmelding"
            kvitteringstittel="Inntektsmelding knyttet"
            feiltittel="Kunne ikke knytte til inntektsmelding"
            melding={lagMelding(vedtaksperiode, fødselsnummer, valgtId)}
            vedtaksperiodeId={vedtaksperiode.id}
            fødselsnummer={fødselsnummer}
        >
            <RadioGroup legend="Velg inntektsmelding" size="small" value={valgtId} onChange={setValgtId}>
                {inntektsmeldinger.map((inntektsmelding) => (
                    <Radio key={inntektsmelding.meldingsreferanseId} value={inntektsmelding.meldingsreferanseId}>
                        Mottatt {getFormattedDatetimeString(inntektsmelding.mottattDato)} · Første fraværsdag:{' '}
                        {datoEllerIkkeOppgitt(inntektsmelding.førsteFraværsdag)} · Arbeidsgiverperiode:{' '}
                        {arbeidsgiverperioder(inntektsmelding)} · Inntektsdato:{' '}
                        {datoEllerIkkeOppgitt(inntektsmelding.inntektsdato)} · Beregnet inntekt per måned:{' '}
                        {somPengerUtenDesimaler(inntektsmelding.beregnetInntekt)} · Meldingsreferanse:{' '}
                        {inntektsmelding.meldingsreferanseId}
                    </Radio>
                ))}
            </RadioGroup>
        </SpoutHandling>
    );
}

function datoEllerIkkeOppgitt(dato: string | null) {
    return dato ? getFormattedDateString(dato) : 'ikke oppgitt';
}

function arbeidsgiverperioder({ arbeidsgiverperioder }: SpleisInntektsmelding) {
    if (arbeidsgiverperioder.length === 0) return 'ikke oppgitt';
    return arbeidsgiverperioder
        .map(({ fom, tom }) => `${getFormattedDateString(fom)}–${getFormattedDateString(tom)}`)
        .join(', ');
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
