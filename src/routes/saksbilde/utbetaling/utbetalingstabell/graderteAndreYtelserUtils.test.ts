import { ApiGraderteAndreYtelserDag } from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';

import { finnUtfylling, tilGraderteAndreYtelserEndring } from './graderteAndreYtelserUtils';
import { Sykedag } from './utbetalingstabelldager';

describe('tilGraderteAndreYtelserEndring', () => {
    it('tar vare på fordelingen for de valgte ytelsene uten å endre dagen fra Spleis', () => {
        const endring = tilGraderteAndreYtelserEndring({
            ytelser: ['FORELDREPENGER', 'OMSORGSPENGER'],
            sykepengerGrad: 30,
            andreYtelserGrader: { FORELDREPENGER: 20, OMSORGSPENGER: 20, PLEIEPENGER: 10 },
            begrunnelse: 'Begrunnelse for klyngen',
        });

        expect(endring).not.toHaveProperty('dag');
        expect(endring).not.toHaveProperty('grad');
        expect(endring.gradertAnnenYtelse).toEqual({
            sykdomsgrad: 30,
            andreYtelserGrader: { FORELDREPENGER: 20, OMSORGSPENGER: 20 },
            begrunnelse: 'Begrunnelse for klyngen',
        });
    });
});

describe('finnUtfylling', () => {
    it('fyller ut fordelingen når alle de valgte dagene har lik lagret fordeling', () => {
        const utfylling = finnUtfylling([lagDag('2020-01-01'), lagDag('2020-01-02')], new Map(), [
            lagretDag('2020-01-01', 30, { FORELDREPENGER: 20 }, 'Første'),
            lagretDag('2020-01-02', 30, { FORELDREPENGER: 20 }, 'Andre'),
        ]);

        expect(utfylling).toEqual({
            ytelser: ['FORELDREPENGER'],
            sykepengerGrad: 30,
            andreYtelserGrader: { FORELDREPENGER: 20 },
            harUlikeFordelinger: false,
        });
    });

    it('står tomt når de valgte dagene har ulike fordelinger', () => {
        const utfylling = finnUtfylling([lagDag('2020-01-01'), lagDag('2020-01-02')], new Map(), [
            lagretDag('2020-01-01', 30, { FORELDREPENGER: 20 }),
            lagretDag('2020-01-02', 30, { OMSORGSPENGER: 20 }),
        ]);

        expect(utfylling).toEqual(tomUtfylling(true));
    });

    it('står tomt uten tekst når ingen av de valgte dagene har en fordeling', () => {
        const utfylling = finnUtfylling([lagDag('2020-01-01'), lagDag('2020-01-02')], new Map(), []);

        expect(utfylling).toEqual(tomUtfylling(false));
    });

    it('står tomt når bare noen av de valgte dagene har en fordeling', () => {
        const utfylling = finnUtfylling([lagDag('2020-01-01'), lagDag('2020-01-02')], new Map(), [
            lagretDag('2020-01-02', 30, { FORELDREPENGER: 20 }),
        ]);

        expect(utfylling).toEqual(tomUtfylling(true));
    });

    it('bruker endringer som ikke er lagret, før det som er lagret', () => {
        const utfylling = finnUtfylling(
            [lagDag('2020-01-01'), lagDag('2020-01-02')],
            new Map([['2020-01-02', lagEndretDag('2020-01-02', 30, { FORELDREPENGER: 20 })]]),
            [lagretDag('2020-01-01', 30, { FORELDREPENGER: 20 }), lagretDag('2020-01-02', 40, { PLEIEPENGER: 10 })],
        );

        expect(utfylling).toEqual({
            ytelser: ['FORELDREPENGER'],
            sykepengerGrad: 30,
            andreYtelserGrader: { FORELDREPENGER: 20 },
            harUlikeFordelinger: false,
        });
    });
});

function lagEndretDag(
    dato: string,
    sykdomsgrad: number,
    andreYtelserGrader: Record<string, number>,
): Utbetalingstabelldag {
    return {
        ...lagDag(dato),
        gradertAnnenYtelse: { sykdomsgrad, andreYtelserGrader, sykdomsgradFørFordeling: 50, begrunnelse: 'Ny' },
    };
}

function tomUtfylling(harUlikeFordelinger: boolean) {
    return { ytelser: [], sykepengerGrad: null, andreYtelserGrader: {}, harUlikeFordelinger };
}

function lagDag(dato: string): Utbetalingstabelldag {
    return { dato, dag: Sykedag, grad: 50 } as Utbetalingstabelldag;
}

function lagretDag(
    dato: string,
    sykdomsgrad: number,
    andreYtelserGrader: Record<string, number>,
    begrunnelse: string = 'Begrunnelse',
): ApiGraderteAndreYtelserDag {
    const ytelsesgrad = Object.values(andreYtelserGrader).reduce((sum, grad) => sum + grad, 0);
    return {
        dato,
        andreYtelserGrader,
        sykdomsgrad,
        arbeidsgrad: 100 - sykdomsgrad - ytelsesgrad,
        sykdomsgradFørFordeling: 50,
        begrunnelse,
    };
}
