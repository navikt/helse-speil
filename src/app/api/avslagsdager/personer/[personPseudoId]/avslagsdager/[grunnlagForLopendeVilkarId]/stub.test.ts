import {
    MINIMALISTISK_AROMA_GRUNNLAG_ID,
    gjeldendeGrunnlagForLøpendeVilkårId,
    nullstillGrunnlag,
} from '@app/api/avslagsdager/avslagsdagerMock';
import { stub as vurderingStub } from '@app/api/avslagsdager/personer/[personPseudoId]/vurderinger/oppholdskrav/stub';
import { ApiOppholdskravvurderingRequest } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { ApiBeregnetPeriode } from '@io/rest/generated/spesialist.schemas';
import { hentSaksbilde } from '@spesialist-mock/saksbilde';
import { PersonMock } from '@spesialist-mock/storage/person';
import { SaksbehandlerhandlingMock } from '@spesialist-mock/storage/saksbehandlerhandling';

import { stub } from './stub';

const personPseudoId = PersonMock.findPersonPseudoId('2407074650987')!;
const grunnlagForLopendeVilkarId = MINIMALISTISK_AROMA_GRUNNLAG_ID;
const slappAppelsinPseudoId = PersonMock.findPersonPseudoId('2564094783926')!;

describe('grunnlag-stub', () => {
    beforeEach(() => {
        SaksbehandlerhandlingMock.nullstill();
        nullstillGrunnlag();
    });

    it('gir grunnlaget med dager til vurdering for testpersonen', async () => {
        const response = await hent();

        expect(response.status).toBe(200);
        const grunnlag = await response.json();
        expect(grunnlag).toMatchObject({
            grunnlagForLøpendeVilkårId: grunnlagForLopendeVilkarId,
            periode: { fom: '2023-04-01', tom: '2023-04-30' },
            vurderteDager: [],
        });
        expect(grunnlag.dagerTilVurdering.map(({ dato }: { dato: string }) => dato)).toEqual([
            '2023-04-20',
            '2023-04-21',
            '2023-04-22',
            '2023-04-23',
            '2023-04-24',
            '2023-04-25',
        ]);
        expect(grunnlag.dagerMedOppgittUtlandsopphold).toEqual(grunnlag.dagerTilVurdering);
    });

    it('gir et nytt grunnlag der de vurderte dagene ikke lenger er til vurdering', async () => {
        await vurder({ dager: ['2023-04-20', '2023-04-21'], oppholdIGodkjentOmråde: true });
        await vurder({ dager: ['2023-04-22'], oppholdIGodkjentOmråde: false });

        const nyId = gjeldendeGrunnlagForLøpendeVilkårId(grunnlagForLopendeVilkarId);
        expect(nyId).not.toBe(grunnlagForLopendeVilkarId);
        const grunnlag = await (await hent(personPseudoId, nyId)).json();

        expect(grunnlag.grunnlagForLøpendeVilkårId).toBe(nyId);

        expect(grunnlag.dagerTilVurdering.map(({ dato }: { dato: string }) => dato)).toEqual([
            '2023-04-23',
            '2023-04-24',
            '2023-04-25',
        ]);
        expect(grunnlag.vurderteDager).toEqual([
            expect.objectContaining({ dato: '2023-04-20', vilkår: 'OPPHOLDSKRAV', utfall: 'Oppfylt' }),
            expect.objectContaining({ dato: '2023-04-21', vilkår: 'OPPHOLDSKRAV', utfall: 'Oppfylt' }),
            expect.objectContaining({ dato: '2023-04-22', vilkår: 'OPPHOLDSKRAV', utfall: 'IkkeOppfylt' }),
        ]);
        expect(grunnlag.dagerMedOppgittUtlandsopphold).toHaveLength(6);
    });

    it('endrer ikke grunnlaget som ble vurdert', async () => {
        await vurder({ dager: ['2023-04-20'], oppholdIGodkjentOmråde: true });

        const grunnlag = await (await hent()).json();

        expect(grunnlag.dagerTilVurdering).toHaveLength(6);
        expect(grunnlag.vurderteDager).toEqual([]);
    });

    it('saksbildet viser det nye grunnlaget på perioden', async () => {
        await vurder({ dager: ['2023-04-20'], oppholdIGodkjentOmråde: true });

        expect(finnPerioden()).toMatchObject({
            grunnlagForLøpendeVilkårId: gjeldendeGrunnlagForLøpendeVilkårId(grunnlagForLopendeVilkarId),
        });
        expect(gjeldendeGrunnlagForLøpendeVilkårId(grunnlagForLopendeVilkarId)).not.toBe(grunnlagForLopendeVilkarId);
    });

    it('saksbildet viser dager som ikke oppfyller oppholdskravet som avviste', async () => {
        await vurder({ dager: ['2023-04-20'], oppholdIGodkjentOmråde: false });
        await vurder({ dager: ['2023-04-21'], oppholdIGodkjentOmråde: true });

        const tidslinje = (finnPerioden() as ApiBeregnetPeriode).tidslinje;

        expect(tidslinje.find((dag) => dag.dato === '2023-04-20')).toMatchObject({
            utbetalingsdagtype: 'AVVIST_DAG',
            begrunnelser: ['OPPHOLDSKRAV'],
        });
        expect(tidslinje.find((dag) => dag.dato === '2023-04-21')?.utbetalingsdagtype).not.toBe('AVVIST_DAG');
    });

    it('saksbildet viser avslåtte dager uten oppgitt utlandsopphold som avviste', async () => {
        await vurder({ dager: ['2023-04-10'], oppholdIGodkjentOmråde: false });

        const tidslinje = (finnPerioden() as ApiBeregnetPeriode).tidslinje;

        expect(tidslinje.find((dag) => dag.dato === '2023-04-10')).toMatchObject({
            utbetalingsdagtype: 'AVVIST_DAG',
            begrunnelser: ['OPPHOLDSKRAV'],
        });
    });

    it('gir perioder uten grunnlag et tomt grunnlag', async () => {
        const periode = finnPeriodeForSlappAppelsin();

        expect(periode.grunnlagForLøpendeVilkårId).toBeDefined();
        const grunnlag = await (await hent(slappAppelsinPseudoId, periode.grunnlagForLøpendeVilkårId!)).json();
        expect(grunnlag).toMatchObject({
            periode: { fom: '2022-08-01', tom: '2022-08-31' },
            dagerMedOppgittUtlandsopphold: [],
            dagerTilVurdering: [],
            vurderteDager: [],
        });
    });

    it('saksbildet viser avslåtte dager for en person som ikke hadde grunnlag som avviste', async () => {
        finnPeriodeForSlappAppelsin();

        await vurder({ dager: ['2022-08-15'], oppholdIGodkjentOmråde: false }, slappAppelsinPseudoId);

        expect(finnPeriodeForSlappAppelsin().tidslinje.find((dag) => dag.dato === '2022-08-15')).toMatchObject({
            utbetalingsdagtype: 'AVVIST_DAG',
            begrunnelser: ['OPPHOLDSKRAV'],
        });
    });

    it('endrer ikke grunnlagene til andre personer', async () => {
        finnPeriodeForSlappAppelsin();

        await vurder({ dager: ['2022-08-15'], oppholdIGodkjentOmråde: false });

        expect(
            finnPeriodeForSlappAppelsin().tidslinje.find((dag) => dag.dato === '2022-08-15')?.utbetalingsdagtype,
        ).not.toBe('AVVIST_DAG');
    });

    it('svarer 404 for ukjent grunnlag', async () => {
        const response = await hent(personPseudoId, crypto.randomUUID());

        expect(response.status).toBe(404);
    });

    it('svarer 404 for ukjent person', async () => {
        const response = await hent('ukjent');

        expect(response.status).toBe(404);
    });
});

function finnPerioden() {
    return hentSaksbilde(personPseudoId)!
        .arbeidsgivere.flatMap((arbeidsgiver) => arbeidsgiver.behandlinger.flatMap((behandling) => behandling.perioder))
        .find((periode) => periode.behandlingId === 'c3864aee-7628-4d5d-9302-1a58910edff4');
}

function finnPeriodeForSlappAppelsin(): ApiBeregnetPeriode {
    return hentSaksbilde(slappAppelsinPseudoId)!.arbeidsgivere[0]!.behandlinger[0]!.perioder[0] as ApiBeregnetPeriode;
}

function hent(id = personPseudoId, grunnlagId = grunnlagForLopendeVilkarId) {
    return stub(
        new Request('http://localhost/api/avslagsdager'),
        Promise.resolve({ personPseudoId: id, grunnlagForLopendeVilkarId: grunnlagId }),
    );
}

function vurder(overstyringer: Partial<ApiOppholdskravvurderingRequest>, id = personPseudoId) {
    const body: ApiOppholdskravvurderingRequest = {
        behandlingId: 'c3864aee-7628-4d5d-9302-1a58910edff4',
        dager: [],
        eøsBorger: true,
        oppholdIGodkjentOmråde: false,
        unntakAndreLedd: 'INGEN',
        godkjentOppholdInntilFireUker: false,
        fritekstbegrunnelse: 'Begrunnelse',
        journalpostId: [],
        ...overstyringer,
    };
    return vurderingStub(
        new Request('http://localhost/api/avslagsdager', { method: 'POST', body: JSON.stringify(body) }),
        Promise.resolve({ personPseudoId: id }),
    );
}
