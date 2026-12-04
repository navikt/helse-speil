import { NextRequest } from 'next/server';

import { ApiPeriodetilstand } from '@io/rest/generated/spesialist.schemas';
import { SpleisVedtaksperiode, SpleisVedtaksperiodeRequest } from '@io/rest/spleis';
import { finnTestpersonfil } from '@spesialist-mock/storage/person';

export async function stub(request: NextRequest, params: Promise<{ vedtaksperiodeId: string }>) {
    const { vedtaksperiodeId } = await params;
    const { fødselsnummer }: Partial<SpleisVedtaksperiodeRequest> = await request.json();

    if (fødselsnummer == null) return new Response(null, { status: 400 });

    const testperiode = finnTestperiode(fødselsnummer, vedtaksperiodeId);

    const vedtaksperiode: SpleisVedtaksperiode = {
        organisasjonsnummer: testperiode?.organisasjonsnummer ?? '987654321',
        yrkesaktivitetstype: 'ARBEIDSTAKER',
        id: vedtaksperiodeId,
        tilstand:
            testperiode?.periodetilstand === ApiPeriodetilstand.AvventerInntektsopplysninger
                ? 'AVVENTER_INNTEKTSMELDING'
                : 'AVVENTER_GODKJENNING',
        skjæringstidspunkt: testperiode?.skjaeringstidspunkt ?? '2026-01-01',
        fom: testperiode?.fom ?? '2026-01-01',
        tom: testperiode?.tom ?? '2026-01-31',
        sykmeldingFom: testperiode?.fom ?? '2026-01-01',
        sykmeldingTom: testperiode?.tom ?? '2026-01-31',
        opprettet: '2026-02-01T10:00:00',
        oppdatert: '2026-02-01T12:00:00',
        vilkårsgrunnlag: { rettighetskategoriId: '5f0c1b2a-3d4e-4f60-8a7b-9c0d1e2f3a4b' },
    };

    return Response.json(vedtaksperiode, { status: 200 });
}

function finnTestperiode(fødselsnummer: string, vedtaksperiodeId: string) {
    for (const arbeidsgiver of finnTestpersonfil(fødselsnummer)?.saksbilde.arbeidsgivere ?? []) {
        for (const behandling of arbeidsgiver.behandlinger) {
            const periode = behandling.perioder.find((it) => it.vedtaksperiodeId === vedtaksperiodeId);
            if (periode) return { organisasjonsnummer: arbeidsgiver.organisasjonsnummer, ...periode };
        }
    }
    return undefined;
}
