import {
    ApiArbeidsgiverinntekt,
    ApiAvviksvurderingForVilkarsgrunnlag,
    ApiSammenligningsgrunnlagPerArbeidsgiver,
    ApiVilkårsgrunnlagInfotrygdV2,
    ApiVilkårsgrunnlagSpleisV2,
} from '@io/rest/generated/spesialist.schemas';
import {
    ApiArbeidsgiverrefusjon,
    ApiInntektIGrunnlaget,
    ApiVilkarsgrunnlag,
} from '@io/rest/generated/spleis/spleis.schemas';

export function settSammenVilkårsgrunnlag(
    grunnlag: ApiVilkarsgrunnlag,
    refusjoner: ApiArbeidsgiverrefusjon[],
    avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag,
): ApiVilkårsgrunnlagSpleisV2 | ApiVilkårsgrunnlagInfotrygdV2 {
    if (grunnlag.type === 'INFOTRYGD') {
        const { type: _type, inntekter, ...felles } = grunnlag;
        return {
            ...felles,
            type: 'ApiVilkårsgrunnlagInfotrygdV2',
            inntekter: inntekter.map((it) => ({
                arbeidsgiver: it.arbeidsgiver,
                omregnetArsinntekt: it.omregnetArsinntekt,
                sammenligningsgrunnlag: null,
                skjonnsmessigFastsatt: null,
                deaktivert: it.deaktivert,
            })),
            arbeidsgiverrefusjoner: refusjoner,
        };
    }

    const { type: _type, inntekter, ...felles } = grunnlag;
    const vurdering = avviksvurdering.avviksvurdering;
    const sammenligningsgrunnlag = vurdering?.sammenligningsgrunnlagPerArbeidsgiver ?? [];
    const arbeidsgivere = new Set([
        ...sammenligningsgrunnlag.map((it) => it.arbeidsgiver),
        ...inntekter.map((it) => it.arbeidsgiver),
    ]);
    return {
        ...felles,
        type: 'ApiVilkårsgrunnlagSpleisV2',
        inntekter: [...arbeidsgivere].map((arbeidsgiver) =>
            tilArbeidsgiverinntekt(
                arbeidsgiver,
                inntekter.find((it) => it.arbeidsgiver === arbeidsgiver),
                sammenligningsgrunnlag.find((it) => it.arbeidsgiver === arbeidsgiver),
            ),
        ),
        arbeidsgiverrefusjoner: refusjoner,
        avviksvurdering: vurdering
            ? {
                  avviksprosent: vurdering.avviksprosent,
                  beregningsgrunnlag: vurdering.beregningsgrunnlag,
                  sammenligningsgrunnlag: vurdering.sammenligningsgrunnlag,
              }
            : null,
    };
}

function tilArbeidsgiverinntekt(
    arbeidsgiver: string,
    inntekt: ApiInntektIGrunnlaget | undefined,
    sammenligningsgrunnlag: ApiSammenligningsgrunnlagPerArbeidsgiver | undefined,
): ApiArbeidsgiverinntekt {
    return {
        arbeidsgiver,
        omregnetArsinntekt: inntekt?.omregnetArsinntekt,
        sammenligningsgrunnlag: sammenligningsgrunnlag
            ? {
                  belop: Number(sammenligningsgrunnlag.belop),
                  inntektFraAOrdningen: sammenligningsgrunnlag.inntektFraAOrdningen.map((it) => ({
                      maned: it.maned,
                      sum: Number(it.sum),
                  })),
              }
            : null,
        skjonnsmessigFastsatt: inntekt?.skjonnsmessigFastsatt,
        deaktivert: inntekt?.deaktivert,
        fom: inntekt?.fom,
        tom: inntekt?.tom,
    };
}
