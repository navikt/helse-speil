import { NextRequest } from 'next/server';

import { ApiArbeidsgiverinntekt, ApiVilkårsgrunnlagV2 } from '@io/rest/generated/spesialist.schemas';
import { ApiInntektIGrunnlaget, ApiVilkarsgrunnlag } from '@io/rest/generated/spleis/spleis.schemas';
import { problemDetails } from '@spesialist-mock/problemDetails';
import { hentSaksbilde } from '@spesialist-mock/saksbilde';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function stub(
    _request: NextRequest,
    params: Promise<{ personPseudoId: string; vilkarsgrunnlagId: string }>,
) {
    const { personPseudoId, vilkarsgrunnlagId } = await params;
    if (!uuid.test(vilkarsgrunnlagId)) return problemDetails(400, null, 'Ugyldig vilkarsgrunnlagId');

    const grunnlag = hentSaksbilde(personPseudoId)?.vilkarsgrunnlagV2.find((it) => it.id === vilkarsgrunnlagId);
    if (!grunnlag) return problemDetails(404, null, 'Fant ikke vilkårsgrunnlaget');

    return Response.json(tilSpleisgrunnlag(grunnlag));
}

function tilSpleisgrunnlag(grunnlag: ApiVilkårsgrunnlagV2): ApiVilkarsgrunnlag {
    if (grunnlag.type === 'ApiVilkårsgrunnlagInfotrygdV2') {
        const { type: _type, arbeidsgiverrefusjoner: _refusjoner, inntekter, ...felles } = grunnlag;
        return { ...felles, type: 'INFOTRYGD', inntekter: inntekter.map(tilInntektIGrunnlaget) };
    }
    const {
        type: _type,
        arbeidsgiverrefusjoner: _refusjoner,
        avviksvurdering: _avviksvurdering,
        inntekter,
        ...felles
    } = grunnlag;
    // Arbeidsgivere som bare er med i sammenligningsgrunnlaget, kommer fra avviksvurderingen i Spesialist
    return {
        ...felles,
        type: 'SPLEIS',
        inntekter: inntekter.filter((it) => it.omregnetArsinntekt != null).map(tilInntektIGrunnlaget),
    };
}

function tilInntektIGrunnlaget(inntekt: ApiArbeidsgiverinntekt): ApiInntektIGrunnlaget {
    return {
        arbeidsgiver: inntekt.arbeidsgiver,
        deaktivert: inntekt.deaktivert ?? false,
        fom: inntekt.fom,
        tom: inntekt.tom,
        omregnetArsinntekt: inntekt.omregnetArsinntekt,
        skjonnsmessigFastsatt: inntekt.skjonnsmessigFastsatt,
    };
}
