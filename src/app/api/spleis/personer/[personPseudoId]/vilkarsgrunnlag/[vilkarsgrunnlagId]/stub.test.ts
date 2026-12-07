import { NextRequest } from 'next/server';

import { stub as hentAvviksvurdering } from '@app/api/spesialist/personer/[pseudoId]/vilkarsgrunnlag/[vilkarsgrunnlagId]/avviksvurdering/stub';
import { stub as hentRefusjoner } from '@app/api/spleis/personer/[personPseudoId]/sykefravaerstilfeller/[skjaeringstidspunkt]/refusjoner/stub';
import { settSammenVilkårsgrunnlag } from '@saksbilde/sykepengegrunnlag/settSammenVilkårsgrunnlag';
import { hentSaksbilde } from '@spesialist-mock/saksbilde';
import { PersonMock } from '@spesialist-mock/storage/person';

import { stub } from './stub';

const personPseudoId = PersonMock.findPersonPseudoId('12345678910')!;

describe('vilkarsgrunnlag-stub fra spleis', () => {
    it.each(['ApiVilkårsgrunnlagSpleisV2', 'ApiVilkårsgrunnlagInfotrygdV2'])(
        'gir sammen med refusjonene og avviksvurderingen det samme grunnlaget som saksbildet for %s',
        async (type) => {
            const fraSaksbildet = hentSaksbilde(personPseudoId)!.vilkarsgrunnlagV2.find((it) => it.type === type)!;

            const grunnlag = await (await hent(personPseudoId, fraSaksbildet.id)).json();
            const refusjoner = await (
                await hentRefusjoner(
                    new NextRequest('http://localhost'),
                    Promise.resolve({ personPseudoId, skjaeringstidspunkt: fraSaksbildet.skjaeringstidspunkt }),
                )
            ).json();
            const avviksvurdering = await (
                await hentAvviksvurdering(
                    new NextRequest('http://localhost'),
                    Promise.resolve({ pseudoId: personPseudoId, vilkarsgrunnlagId: fraSaksbildet.id }),
                )
            ).json();

            expect(settSammenVilkårsgrunnlag(grunnlag, refusjoner, avviksvurdering)).toMatchObject(fraSaksbildet);
        },
    );

    it('svarer 400 når id-en ikke er en UUID', async () => {
        expect((await hent(personPseudoId, 'ikke-en-uuid')).status).toBe(400);
    });

    it('svarer 404 for et ukjent grunnlag', async () => {
        expect((await hent(personPseudoId, '00000000-0000-0000-0000-000000000000')).status).toBe(404);
    });

    it('svarer 404 for en ukjent person', async () => {
        expect((await hent('ukjent', '00000000-0000-0000-0000-000000000000')).status).toBe(404);
    });
});

function hent(personPseudoId: string, vilkarsgrunnlagId: string) {
    return stub(new NextRequest('http://localhost'), Promise.resolve({ personPseudoId, vilkarsgrunnlagId }));
}
