import { NextRequest } from 'next/server';

import { PersonMock } from '@spesialist-mock/storage/person';

import { stub } from './stub';

const personPseudoId = PersonMock.findPersonPseudoId('12345678910')!;

describe('refusjoner-stub fra spleis', () => {
    it('gir refusjonene i sykefraværstilfellet', async () => {
        const response = await hent(personPseudoId, '2020-12-09');

        expect(response.status).toBe(200);
        expect((await response.json()).length).toBeGreaterThan(0);
    });

    it('svarer 404 når personen ikke har et sykefraværstilfelle med skjæringstidspunktet, slik som spleis', async () => {
        expect((await hent(personPseudoId, '1999-01-01')).status).toBe(404);
    });

    it('svarer 400 for en ugyldig dato', async () => {
        expect((await hent(personPseudoId, 'ikke-en-dato')).status).toBe(400);
    });

    it('svarer 404 for en ukjent person', async () => {
        expect((await hent('ukjent', '2020-12-09')).status).toBe(404);
    });
});

function hent(personPseudoId: string, skjaeringstidspunkt: string) {
    return stub(new NextRequest('http://localhost'), Promise.resolve({ personPseudoId, skjaeringstidspunkt }));
}
