import dayjs from 'dayjs';
import { NextRequest } from 'next/server';

import { ApiHendelsetype, ApiInntektsmelding } from '@io/rest/generated/spesialist.schemas';
import { SpleisInntektsmelding } from '@io/rest/spleis';
import { PersonMock, finnTestpersonfil } from '@spesialist-mock/storage/person';
import { ISO_DATOFORMAT, erIPeriode, perioderOverlapper } from '@utils/date';

// Testpersonfilene har ikke hele inntektsmeldingen, så vi avleder første fraværsdag, arbeidsgiverperiode og inntektsdato fra perioden
export async function stub(request: NextRequest, params: Promise<{ personPseudoId: string }>) {
    const { personPseudoId } = await params;
    const fom = request.nextUrl.searchParams.get('fom');
    const tom = request.nextUrl.searchParams.get('tom');
    const organisasjonsnummer = request.nextUrl.searchParams.get('organisasjonsnummer');
    if (!fom || !tom || !organisasjonsnummer) return new Response(null, { status: 400 });

    const fødselsnummer = PersonMock.findFødselsnummerForPersonPseudoId(personPseudoId);
    const arbeidsgiver = finnTestpersonfil(fødselsnummer ?? '')?.saksbilde.arbeidsgivere.find(
        (it) => it.organisasjonsnummer === organisasjonsnummer,
    );

    const inntektsmeldinger = new Map<string, SpleisInntektsmelding>();
    for (const behandling of arbeidsgiver?.behandlinger ?? []) {
        for (const periode of behandling.perioder) {
            for (const hendelse of periode.hendelser) {
                if (hendelse.hendelsetype !== ApiHendelsetype.INNTEKTSMELDING) continue;
                const { id, mottattDato, beregnetInntekt } = hendelse as ApiInntektsmelding;
                inntektsmeldinger.set(id, {
                    meldingsreferanseId: id,
                    mottattDato,
                    førsteFraværsdag: periode.fom,
                    arbeidsgiverperioder: [
                        { fom: periode.fom, tom: dayjs(periode.fom).add(15, 'day').format(ISO_DATOFORMAT) },
                    ],
                    inntektsdato: periode.skjaeringstidspunkt,
                    beregnetInntekt,
                });
            }
        }
    }

    const periode = { fom, tom };
    const treff = [...inntektsmeldinger.values()]
        .filter(
            (it) =>
                it.arbeidsgiverperioder.some((agp) => perioderOverlapper(agp, periode)) ||
                (it.førsteFraværsdag != null && erIPeriode(it.førsteFraværsdag, periode)) ||
                (it.inntektsdato != null && erIPeriode(it.inntektsdato, periode)),
        )
        .sort((a, b) => Date.parse(b.mottattDato) - Date.parse(a.mottattDato));

    return Response.json(treff, { status: 200 });
}
