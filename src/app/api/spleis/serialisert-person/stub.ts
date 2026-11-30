import { NextRequest } from 'next/server';

import { SpleisPersonRequest } from '@io/rest/spleis';

export async function stub(request: NextRequest) {
    const { fødselsnummer }: Partial<SpleisPersonRequest> = await request.json();

    if (fødselsnummer == null) return new Response(null, { status: 400 });

    return Response.json(
        {
            fødselsnummer,
            fødselsdato: '1992-02-12',
            opprettet: '2026-02-01T10:00:00',
            arbeidsgivere: [],
            infotrygdhistorikk: [],
            vilkårsgrunnlagHistorikk: [],
            minimumSykdomsgradVurdering: [],
            skjæringstidspunkter: [],
            dødsdato: null,
        },
        { status: 200 },
    );
}
