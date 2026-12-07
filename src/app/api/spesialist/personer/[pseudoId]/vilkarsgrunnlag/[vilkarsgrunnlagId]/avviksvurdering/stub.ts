import { NextRequest } from 'next/server';

import {
    ApiAvviksvurderingForVilkarsgrunnlag,
    ApiGetAvviksvurderingForVilkarsgrunnlagErrorCode,
} from '@io/rest/generated/spesialist.schemas';
import { problemDetails } from '@spesialist-mock/problemDetails';
import { hentSaksbilde } from '@spesialist-mock/saksbilde';

export async function stub(_request: NextRequest, params: Promise<{ pseudoId: string; vilkarsgrunnlagId: string }>) {
    const { pseudoId, vilkarsgrunnlagId } = await params;
    const saksbilde = hentSaksbilde(pseudoId);
    if (!saksbilde) {
        return problemDetails(
            404,
            ApiGetAvviksvurderingForVilkarsgrunnlagErrorCode.PERSON_PSEUDO_ID_IKKE_FUNNET,
            'PersonPseudoId har utløpt (eller aldri eksistert)',
        );
    }

    const grunnlag = saksbilde.vilkarsgrunnlagV2.find((it) => it.id === vilkarsgrunnlagId);
    const vurdering = grunnlag?.type === 'ApiVilkårsgrunnlagSpleisV2' ? grunnlag.avviksvurdering : null;
    const svar: ApiAvviksvurderingForVilkarsgrunnlag = {
        avviksvurdering:
            grunnlag && vurdering
                ? {
                      ...vurdering,
                      sammenligningsgrunnlagPerArbeidsgiver: grunnlag.inntekter.flatMap(
                          ({ arbeidsgiver, sammenligningsgrunnlag }) =>
                              sammenligningsgrunnlag
                                  ? [
                                        {
                                            arbeidsgiver,
                                            belop: String(sammenligningsgrunnlag.belop),
                                            inntektFraAOrdningen: sammenligningsgrunnlag.inntektFraAOrdningen.map(
                                                ({ maned, sum }) => ({ maned, sum: String(sum) }),
                                            ),
                                        },
                                    ]
                                  : [],
                      ),
                  }
                : null,
    };

    return Response.json(svar);
}
