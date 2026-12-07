import { ApiAvviksvurderingForVilkarsgrunnlag } from '@io/rest/generated/spesialist.schemas';
import { ApiArbeidsgiverrefusjon } from '@io/rest/generated/spleis/spleis.schemas';
import { settSammenVilkårsgrunnlag } from '@saksbilde/sykepengegrunnlag/settSammenVilkårsgrunnlag';
import { etInfotrygdgrunnlag, etSpleisgrunnlag } from '@test-data/spleisVilkarsgrunnlag';

const ingenRefusjoner: ApiArbeidsgiverrefusjon[] = [];

describe('settSammenVilkårsgrunnlag', () => {
    it('legger sammenligningsgrunnlaget og avviket fra avviksvurderingen på Spleis-grunnlaget', () => {
        const avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag = {
            avviksvurdering: {
                avviksprosent: '4.0',
                beregningsgrunnlag: '480000',
                sammenligningsgrunnlag: '500000',
                sammenligningsgrunnlagPerArbeidsgiver: [
                    {
                        arbeidsgiver: '987654321',
                        belop: '500000',
                        inntektFraAOrdningen: [
                            { maned: '2025-11', sum: '250000' },
                            { maned: '2025-12', sum: '250000' },
                        ],
                    },
                ],
            },
        };

        const resultat = settSammenVilkårsgrunnlag(etSpleisgrunnlag(), ingenRefusjoner, avviksvurdering);

        expect(resultat).toEqual({
            type: 'ApiVilkårsgrunnlagSpleisV2',
            id: 'c5f6e9a4-0b7e-4f8e-9f4c-6d2a3b1e0f11',
            skjaeringstidspunkt: '2026-01-01',
            inntekter: [
                {
                    arbeidsgiver: '987654321',
                    omregnetArsinntekt: {
                        belop: 480000,
                        manedsbelop: 40000,
                        kilde: 'INNTEKTSMELDING',
                        inntektFraAOrdningen: null,
                    },
                    sammenligningsgrunnlag: {
                        belop: 500000,
                        inntektFraAOrdningen: [
                            { maned: '2025-11', sum: 250000 },
                            { maned: '2025-12', sum: 250000 },
                        ],
                    },
                    skjonnsmessigFastsatt: null,
                    deaktivert: false,
                    fom: null,
                    tom: null,
                },
            ],
            arbeidsgiverrefusjoner: [],
            avviksvurdering: { avviksprosent: '4.0', beregningsgrunnlag: '480000', sammenligningsgrunnlag: '500000' },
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
        });
    });

    it('gir en inntektslinje til en arbeidsgiver som bare har sammenligningsgrunnlag', () => {
        const avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag = {
            avviksvurdering: {
                avviksprosent: '0',
                beregningsgrunnlag: '480000',
                sammenligningsgrunnlag: '480000',
                sammenligningsgrunnlagPerArbeidsgiver: [
                    {
                        arbeidsgiver: '111222333',
                        belop: '60000',
                        inntektFraAOrdningen: [{ maned: '2025-12', sum: '60000' }],
                    },
                ],
            },
        };

        const resultat = settSammenVilkårsgrunnlag(etSpleisgrunnlag(), ingenRefusjoner, avviksvurdering);

        expect(resultat.inntekter).toEqual([
            {
                arbeidsgiver: '111222333',
                omregnetArsinntekt: undefined,
                sammenligningsgrunnlag: { belop: 60000, inntektFraAOrdningen: [{ maned: '2025-12', sum: 60000 }] },
                skjonnsmessigFastsatt: undefined,
                deaktivert: undefined,
                fom: undefined,
                tom: undefined,
            },
            expect.objectContaining({ arbeidsgiver: '987654321', sammenligningsgrunnlag: null }),
        ]);
    });

    it('gir et grunnlag uten avviksvurdering og uten sammenligningsgrunnlag når avviksvurderingen mangler', () => {
        const resultat = settSammenVilkårsgrunnlag(etSpleisgrunnlag(), ingenRefusjoner, { avviksvurdering: null });

        expect(resultat).toMatchObject({ avviksvurdering: null });
        expect(resultat.inntekter).toEqual([
            expect.objectContaining({ arbeidsgiver: '987654321', sammenligningsgrunnlag: null }),
        ]);
    });

    it('legger refusjonene på grunnlaget', () => {
        const refusjoner: ApiArbeidsgiverrefusjon[] = [
            {
                arbeidsgiver: '987654321',
                refusjonsopplysninger: [
                    {
                        fom: '2026-01-01',
                        tom: null,
                        belop: 40000,
                        meldingsreferanseId: 'a1b2c3d4-0000-0000-0000-000000000000',
                    },
                ],
            },
        ];

        const resultat = settSammenVilkårsgrunnlag(etSpleisgrunnlag(), refusjoner, { avviksvurdering: null });

        expect(resultat.arbeidsgiverrefusjoner).toEqual([
            {
                arbeidsgiver: '987654321',
                refusjonsopplysninger: [
                    {
                        fom: '2026-01-01',
                        tom: null,
                        belop: 40000,
                        meldingsreferanseId: 'a1b2c3d4-0000-0000-0000-000000000000',
                    },
                ],
            },
        ]);
    });

    it('gir et Infotrygd-grunnlag uten sammenligningsgrunnlag', () => {
        const grunnlag = etInfotrygdgrunnlag();

        const resultat = settSammenVilkårsgrunnlag(grunnlag, ingenRefusjoner, { avviksvurdering: null });

        expect(resultat).toEqual({
            type: 'ApiVilkårsgrunnlagInfotrygdV2',
            id: 'd7a1c2b3-4e5f-4a6b-8c9d-0e1f2a3b4c5d',
            skjaeringstidspunkt: '2020-01-01',
            inntekter: [
                {
                    arbeidsgiver: '987654321',
                    omregnetArsinntekt: {
                        belop: 480000,
                        manedsbelop: 40000,
                        kilde: 'INNTEKTSMELDING',
                        inntektFraAOrdningen: null,
                    },
                    sammenligningsgrunnlag: null,
                    skjonnsmessigFastsatt: null,
                    deaktivert: false,
                },
            ],
            arbeidsgiverrefusjoner: [],
            sykepengegrunnlag: 480000,
            omregnetArsinntekt: 480000,
            opptjeningsvurderingId: '11111111-1111-1111-1111-111111111111',
            medlemskapsvurderingId: '22222222-2222-2222-2222-222222222222',
        });
    });
});
