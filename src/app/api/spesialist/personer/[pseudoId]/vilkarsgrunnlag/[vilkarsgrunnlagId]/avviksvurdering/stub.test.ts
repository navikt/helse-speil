import { NextRequest } from 'next/server';

import { PersonMock } from '@spesialist-mock/storage/person';

import { stub } from './stub';

const personPseudoId = PersonMock.findPersonPseudoId('12345678910')!;
const utenAvviksvurdering = '941720f7-825f-4d0f-bf01-13d539a353db';

describe('avviksvurdering-stub', () => {
    it('gir avviksvurderingen for grunnlaget', async () => {
        const response = await hent(personPseudoId, 'ed12b836-8d84-4273-90f1-39027f3e02f5');

        expect(response.status).toBe(200);
        expect((await response.json()).avviksvurdering).not.toBeNull();
    });

    it('gir null når grunnlaget ikke er avviksvurdert', async () => {
        expect(await (await hent(personPseudoId, utenAvviksvurdering)).json()).toEqual({ avviksvurdering: null });
    });

    it('svarer 404 for en ukjent person', async () => {
        expect((await hent('ukjent', utenAvviksvurdering)).status).toBe(404);
    });
});

function hent(pseudoId: string, vilkarsgrunnlagId: string) {
    return stub(new NextRequest('http://localhost'), Promise.resolve({ pseudoId, vilkarsgrunnlagId }));
}
