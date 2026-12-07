import { NextRequest } from 'next/server';

import { ApiArbeidsgiverrefusjon } from '@io/rest/generated/spleis/spleis.schemas';
import { problemDetails } from '@spesialist-mock/problemDetails';
import { hentSaksbilde } from '@spesialist-mock/saksbilde';

export async function stub(
    _request: NextRequest,
    params: Promise<{ personPseudoId: string; skjaeringstidspunkt: string }>,
) {
    const { personPseudoId, skjaeringstidspunkt } = await params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(skjaeringstidspunkt)) {
        return problemDetails(400, null, 'Ugyldig skjæringstidspunkt');
    }

    const saksbilde = hentSaksbilde(personPseudoId);
    if (!saksbilde) return problemDetails(404, null, 'Fant ikke personen');

    const grunnlag = saksbilde.vilkarsgrunnlagV2.find((it) => it.skjaeringstidspunkt === skjaeringstidspunkt);
    if (!grunnlag) return problemDetails(404, null, 'Fant ikke sykefraværstilfellet');

    const refusjoner: ApiArbeidsgiverrefusjon[] = grunnlag.arbeidsgiverrefusjoner;
    return Response.json(refusjoner);
}
