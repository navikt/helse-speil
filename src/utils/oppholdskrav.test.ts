import { describe, expect, it } from 'vitest';

import {
    ApiGrunnlagForLøpendeVilkårResponse,
    ApiUtfall,
    ApiVurdertDag,
} from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { ApiSykdomsdagtype } from '@io/rest/generated/spesialist.schemas';
import { enDag } from '@test-data/periode';
import { harDagerTilVurderingTilOgMed, oppholdskravstatus } from '@utils/oppholdskrav';

describe('oppholdskravstatus fra grunnlaget for løpende vilkår', () => {
    it('sykedag i dagerTilVurdering er til vurdering', () => {
        const grunnlag = etGrunnlag({
            dagerTilVurdering: ['2020-01-02'],
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
        });

        expect(oppholdskravstatus(grunnlag, enDag({ dato: '2020-01-02' }))).toEqual({ type: 'TIL_VURDERING' });
    });

    it.each([
        ApiSykdomsdagtype.SYKEDAG,
        ApiSykdomsdagtype.SYK_HELGEDAG,
        ApiSykdomsdagtype.SYKEDAG_NAV,
        ApiSykdomsdagtype.ARBEIDSGIVERDAG,
        ApiSykdomsdagtype.FORELDET_SYKEDAG,
    ])('%s i dagerTilVurdering er til vurdering', (sykdomsdagtype) => {
        const grunnlag = etGrunnlag({
            dagerTilVurdering: ['2020-01-02'],
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
        });

        expect(oppholdskravstatus(grunnlag, enDag({ dato: '2020-01-02', sykdomsdagtype }))).toEqual({
            type: 'TIL_VURDERING',
        });
    });

    it('ferie hos denne yrkesaktiviteten er oppgitt opphold, selv om dagen er til vurdering hos en annen', () => {
        const grunnlag = etGrunnlag({
            dagerTilVurdering: ['2020-01-02'],
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
        });
        const ferie = enDag({ dato: '2020-01-02', sykdomsdagtype: ApiSykdomsdagtype.FERIEDAG });

        expect(oppholdskravstatus(grunnlag, ferie)).toEqual({ type: 'OPPGITT_OPPHOLD' });
    });

    it('dag med oppgitt opphold som ikke må vurderes, er oppgitt opphold', () => {
        const grunnlag = etGrunnlag({ dagerMedOppgittUtlandsopphold: ['2020-01-02'] });
        const ferie = enDag({ dato: '2020-01-02', sykdomsdagtype: ApiSykdomsdagtype.FERIEDAG });

        expect(oppholdskravstatus(grunnlag, ferie)).toEqual({ type: 'OPPGITT_OPPHOLD' });
    });

    it.each([ApiUtfall.Oppfylt, ApiUtfall.IkkeOppfylt])('vurdert dag har utfallet %s', (utfall) => {
        const grunnlag = etGrunnlag({
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
            vurderteDager: [{ dato: '2020-01-02', vilkår: 'OPPHOLDSKRAV', vurderingId: 'en-vurdering', utfall }],
        });

        expect(oppholdskravstatus(grunnlag, enDag({ dato: '2020-01-02' }))).toEqual({ type: 'VURDERT', utfall });
    });

    it('dag til vurdering går foran en eldre vurdering av samme dato', () => {
        const grunnlag = etGrunnlag({
            dagerTilVurdering: ['2020-01-02'],
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
            vurderteDager: [
                { dato: '2020-01-02', vilkår: 'OPPHOLDSKRAV', vurderingId: 'en-vurdering', utfall: ApiUtfall.Oppfylt },
            ],
        });

        expect(oppholdskravstatus(grunnlag, enDag({ dato: '2020-01-02' }))).toEqual({ type: 'TIL_VURDERING' });
    });

    it('dag uten opphold og uten vurdering har ingen status', () => {
        const grunnlag = etGrunnlag({
            dagerTilVurdering: ['2020-01-02'],
            dagerMedOppgittUtlandsopphold: ['2020-01-02'],
        });

        expect(oppholdskravstatus(grunnlag, enDag({ dato: '2020-01-03' }))).toBeUndefined();
        expect(oppholdskravstatus(undefined, enDag({ dato: '2020-01-02' }))).toBeUndefined();
    });

    it('grunnlaget har dager til vurdering til og med en dato når en dag til vurdering er på eller før datoen', () => {
        const grunnlag = etGrunnlag({ dagerTilVurdering: ['2020-01-02'] });

        expect(harDagerTilVurderingTilOgMed(grunnlag, '2020-01-02')).toBe(true);
        expect(harDagerTilVurderingTilOgMed(grunnlag, '2020-01-01')).toBe(false);
        expect(harDagerTilVurderingTilOgMed(etGrunnlag(), '2020-01-31')).toBe(false);
        expect(harDagerTilVurderingTilOgMed(undefined, '2020-01-31')).toBe(false);
    });
});

function etGrunnlag({
    dagerTilVurdering = [],
    dagerMedOppgittUtlandsopphold = [],
    vurderteDager = [],
}: {
    dagerTilVurdering?: string[];
    dagerMedOppgittUtlandsopphold?: string[];
    vurderteDager?: ApiVurdertDag[];
} = {}): ApiGrunnlagForLøpendeVilkårResponse {
    const medKilder = (dato: string) => ({
        dato,
        kilder: [
            { søknadMeldingsreferanseId: 'en-søknad', yrkesaktivitetstype: 'ARBEIDSTAKER', organisasjonsnummer: '1' },
        ],
        yrkesaktiviteterTilVurdering: [{ yrkesaktivitetstype: 'ARBEIDSTAKER', organisasjonsnummer: '1' }],
    });
    return {
        grunnlagForLøpendeVilkårId: 'et-grunnlag',
        periode: { fom: '2020-01-01', tom: '2020-01-31' },
        dagerTilVurdering: dagerTilVurdering.map(medKilder),
        dagerMedOppgittUtlandsopphold: dagerMedOppgittUtlandsopphold.map(medKilder),
        vurderteDager,
    };
}
