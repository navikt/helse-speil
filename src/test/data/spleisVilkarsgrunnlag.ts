import {
    ApiInfotrygdVilkarsgrunnlag,
    ApiInntektIGrunnlaget,
    ApiSpleisVilkarsgrunnlag,
} from '@io/rest/generated/spleis/spleis.schemas';
import { OverridableConstructor } from '@typer/shared';

export const enInntektIGrunnlaget: OverridableConstructor<ApiInntektIGrunnlaget> = (overrides) => ({
    arbeidsgiver: '987654321',
    deaktivert: false,
    fom: null,
    tom: null,
    omregnetArsinntekt: {
        belop: 480000,
        manedsbelop: 40000,
        kilde: 'INNTEKTSMELDING',
        inntektFraAOrdningen: null,
    },
    skjonnsmessigFastsatt: null,
    ...overrides,
});

export const etSpleisgrunnlag: OverridableConstructor<ApiSpleisVilkarsgrunnlag> = (overrides) => ({
    type: 'SPLEIS',
    id: 'c5f6e9a4-0b7e-4f8e-9f4c-6d2a3b1e0f11',
    skjaeringstidspunkt: '2026-01-01',
    inntekter: [enInntektIGrunnlaget()],
    sykepengegrunnlag: 480000,
    skjonnsmessigFastsattAarlig: null,
    beregningsgrunnlag: '480000',
    antallOpptjeningsdagerErMinst: 365,
    grunnbelop: 130160,
    sykepengegrunnlagsgrense: { grunnbelop: 130160, grense: 780960, virkningstidspunkt: '2025-05-01' },
    vurderingAvKravOmMedlemskap: 'OPPFYLT',
    oppfyllerKravOmMinstelonn: true,
    oppfyllerKravOmOpptjening: true,
    opptjeningFra: '2025-01-01',
    opptjeningsvurderingId: '11111111-1111-1111-1111-111111111111',
    medlemskapsvurderingId: '22222222-2222-2222-2222-222222222222',
    forsikringsvurderingId: null,
    ...overrides,
});

export const etInfotrygdgrunnlag: OverridableConstructor<ApiInfotrygdVilkarsgrunnlag> = (overrides) => ({
    type: 'INFOTRYGD',
    id: 'd7a1c2b3-4e5f-4a6b-8c9d-0e1f2a3b4c5d',
    skjaeringstidspunkt: '2020-01-01',
    inntekter: [enInntektIGrunnlaget()],
    sykepengegrunnlag: 480000,
    omregnetArsinntekt: 480000,
    opptjeningsvurderingId: '11111111-1111-1111-1111-111111111111',
    medlemskapsvurderingId: '22222222-2222-2222-2222-222222222222',
    ...overrides,
});
