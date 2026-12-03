import { NextRequest } from 'next/server';

import { ApiHendelsetype, ApiInntektsmelding } from '@io/rest/generated/spesialist.schemas';
import { lesTestpersonfiler } from '@spesialist-mock/storage/person';

export async function stub(_request: NextRequest, params: Promise<{ meldingsreferanse: string }>) {
    const { meldingsreferanse } = await params;

    const inntektsmelding = finnInntektsmelding(meldingsreferanse);
    if (inntektsmelding) {
        return Response.json(
            {
                '@id': meldingsreferanse,
                '@event_name': 'inntektsmelding',
                '@opprettet': inntektsmelding.mottattDato,
                virksomhetsnummer: inntektsmelding.organisasjonsnummer,
                beregnetInntekt: inntektsmelding.beregnetInntekt,
                mottattDato: inntektsmelding.mottattDato,
                inntektsdato: inntektsmelding.skjaeringstidspunkt,
            },
            { status: 200 },
        );
    }

    return Response.json(
        {
            '@id': meldingsreferanse,
            '@event_name': 'sendt_søknad_nav',
            '@opprettet': '2026-02-01T10:00:00',
            fom: '2026-01-01',
            tom: '2026-01-31',
        },
        { status: 200 },
    );
}

function finnInntektsmelding(meldingsreferanse: string) {
    for (const fil of lesTestpersonfiler()) {
        for (const arbeidsgiver of fil.saksbilde.arbeidsgivere) {
            for (const behandling of arbeidsgiver.behandlinger) {
                for (const periode of behandling.perioder) {
                    const hendelse = periode.hendelser.find(
                        (it): it is ApiInntektsmelding =>
                            it.id === meldingsreferanse && it.hendelsetype === ApiHendelsetype.INNTEKTSMELDING,
                    );
                    if (hendelse)
                        return {
                            ...hendelse,
                            organisasjonsnummer: arbeidsgiver.organisasjonsnummer,
                            skjaeringstidspunkt: periode.skjaeringstidspunkt,
                        };
                }
            }
        }
    }
    return undefined;
}
