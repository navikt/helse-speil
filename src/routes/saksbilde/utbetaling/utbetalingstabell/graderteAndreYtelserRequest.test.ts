import {
    ApiGraderteAndreYtelser,
    ApiGraderteAndreYtelserDag,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { ApiArbeidsgiver, ApiSelvstendigNaering } from '@io/rest/generated/spesialist.schemas';
import { tilDagendring, tilEndringForDag } from '@saksbilde/utbetaling/utbetalingstabell/endringForm/endreDagerUtils';
import { lagDag } from '@saksbilde/utbetaling/utbetalingstabell/validering.fixtures';
import { AndreYtelserGrader } from '@typer/utbetalingstabell';

import { tilGraderteAndreYtelserRequest } from './graderteAndreYtelserRequest';
import { tilGraderteAndreYtelserEndring } from './graderteAndreYtelserUtils';
import { Feriedag, Sykedag } from './utbetalingstabelldager';

const selvstendig = { behandlinger: [], overstyringer: [] } as ApiSelvstendigNaering;
const vedtaksperiodeId = '77b462eb-0d6a-4ce1-a30f-107adccccaf4';

describe('tilGraderteAndreYtelserRequest', () => {
    it('sender bare graderte dager med full fordeling', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [
                gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 }),
                lagDag({ dato: '2024-07-02', dag: Sykedag, grad: 50 }),
                gradertDag('2024-07-03', 20, { PLEIEPENGER: 50 }),
            ],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request).toEqual({
            yrkesaktivitet: 'ARBEIDSTAKER',
            organisasjonsnummer: '967170232',
            versjonsnummer: null,
            vedtaksperiodeId,
            endringer: [
                {
                    datoer: ['2024-07-01'],
                    ytelsesfordeling: {
                        andreYtelserGrader: { FORELDREPENGER: 40 },
                        sykdomsgrad: 30,
                        arbeidsgrad: 30,
                        sykdomsgradFørFordeling: 70,
                    },
                    begrunnelse: 'Begrunnelse for datoene',
                },
                {
                    datoer: ['2024-07-03'],
                    ytelsesfordeling: {
                        andreYtelserGrader: { PLEIEPENGER: 50 },
                        sykdomsgrad: 20,
                        arbeidsgrad: 30,
                        sykdomsgradFørFordeling: 70,
                    },
                    begrunnelse: 'Begrunnelse for datoene',
                },
            ],
        });
    });

    it('sender én endring per sett med datoer, med begrunnelsen til settet', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [
                gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 }, 'Første sett med datoer'),
                gradertDag('2024-07-02', 30, { FORELDREPENGER: 40 }, 'Første sett med datoer'),
                gradertDag('2024-07-03', 20, { PLEIEPENGER: 50 }, 'Andre sett med datoer'),
            ],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [],
            vedtaksperiodeId,
            begrunnelse: 'Felles begrunnelse',
        });

        expect(request.endringer.map(({ datoer, begrunnelse }) => ({ datoer, begrunnelse }))).toEqual([
            { datoer: ['2024-07-01', '2024-07-02'], begrunnelse: 'Første sett med datoer' },
            { datoer: ['2024-07-03'], begrunnelse: 'Andre sett med datoer' },
        ]);
    });

    it('skiller dager med lik fordeling men ulik sykdomsgrad før fordeling', () => {
        const andreDag = gradertDag('2024-07-02', 30, { FORELDREPENGER: 40 });
        andreDag.gradertAnnenYtelse!.sykdomsgradFørFordeling = 80;

        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 }), andreDag],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.endringer.map((it) => it.datoer)).toEqual([['2024-07-01'], ['2024-07-02']]);
    });

    it('bruker versjonsnummeret for samme arbeidsgiver', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 })],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [
                lagGraderteAndreYtelser({ organisasjonsnummer: '947064649', versjonsnummer: 7 }),
                lagGraderteAndreYtelser({ versjonsnummer: 3 }),
            ],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.versjonsnummer).toBe(3);
    });

    it('sender null som versjonsnummer når arbeidsgiveren ikke har graderte andre ytelser', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 })],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [lagGraderteAndreYtelser({ organisasjonsnummer: '947064649' })],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.versjonsnummer).toBeNull();
    });

    it('bevarer sykdomsgrad før fordeling uten å beregne den fra de fordelte gradene', () => {
        const dag = gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 });
        dag.gradertAnnenYtelse!.sykdomsgradFørFordeling = 60;

        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [dag],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.endringer[0]!.ytelsesfordeling?.sykdomsgradFørFordeling).toBe(60);
    });

    it('sender selvstendig uten organisasjonsnummer', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [gradertDag('2024-07-01', 30, { FORELDREPENGER: 40 })],
            inntektsforhold: selvstendig,
            graderteAndreYtelser: [
                lagGraderteAndreYtelser({ yrkesaktivitet: 'SELVSTENDIG', organisasjonsnummer: null }),
            ],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request).toMatchObject({
            yrkesaktivitet: 'SELVSTENDIG',
            organisasjonsnummer: null,
            versjonsnummer: 1,
        });
    });

    it('fjerner lagret fordeling fra dager som ikke lenger har fordeling, uansett dagtype', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [
                lagDag({ dato: '2024-07-01', dag: Sykedag, grad: 100 }),
                lagDag({ dato: '2024-07-02', dag: Feriedag, grad: undefined }),
            ],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [
                lagGraderteAndreYtelser({
                    dager: [
                        lagretDag('2024-07-01', 100, { FORELDREPENGER: 40 }),
                        lagretDag('2024-07-02', 80, { PLEIEPENGER: 30 }),
                    ],
                }),
            ],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.endringer).toEqual([
            { datoer: ['2024-07-01', '2024-07-02'], ytelsesfordeling: null, begrunnelse: 'En begrunnelse' },
        ]);
    });

    it('fjerner fordelingen med begrunnelsen til settet med datoer der saksbehandler fjernet den', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [
                {
                    ...lagDag({ dato: '2024-07-01', dag: Sykedag, grad: 100 }),
                    gradertAnnenYtelse: null,
                    begrunnelseForFjernetFordeling: 'Ytelsen er opphørt',
                },
                lagDag({ dato: '2024-07-02', dag: Feriedag, grad: undefined }),
            ],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [
                lagGraderteAndreYtelser({
                    dager: [
                        lagretDag('2024-07-01', 100, { FORELDREPENGER: 40 }),
                        lagretDag('2024-07-02', 80, { PLEIEPENGER: 30 }),
                    ],
                }),
            ],
            vedtaksperiodeId,
            begrunnelse: 'Felles begrunnelse',
        });

        expect(request.endringer).toEqual([
            { datoer: ['2024-07-01'], ytelsesfordeling: null, begrunnelse: 'Ytelsen er opphørt' },
            { datoer: ['2024-07-02'], ytelsesfordeling: null, begrunnelse: 'Felles begrunnelse' },
        ]);
    });

    it('sender ikke dager uten lagret fordeling eller der fordelingen allerede er fjernet', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [
                lagDag({ dato: '2024-07-01', dag: Feriedag, grad: undefined }),
                lagDag({ dato: '2024-07-02', dag: Feriedag, grad: undefined }),
            ],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [lagGraderteAndreYtelser({ dager: [lagretDag('2024-07-02', 80, {})] })],
            vedtaksperiodeId,
            begrunnelse: 'En begrunnelse',
        });

        expect(request.endringer).toEqual([]);
    });

    it('sender alle ytelsene for dagen', () => {
        const request = tilGraderteAndreYtelserRequest({
            overstyrteDager: [gradertDag('2024-07-01', 10, { FORELDREPENGER: 20, OMSORGSPENGER: 20 })],
            inntektsforhold: arbeidsgiver('967170232'),
            graderteAndreYtelser: [],
            vedtaksperiodeId,
            begrunnelse: 'Felles begrunnelse',
        });

        expect(request.endringer[0]!.ytelsesfordeling).toEqual({
            andreYtelserGrader: { FORELDREPENGER: 20, OMSORGSPENGER: 20 },
            sykdomsgrad: 10,
            arbeidsgrad: 50,
            sykdomsgradFørFordeling: 70,
        });
    });
});

describe('tilDagendring', () => {
    it('fjerner fordelingen når dagtypen endres', () => {
        const endring = tilDagendring({ dagtype: 'Syk', grad: 100 });

        expect(endring.gradertAnnenYtelse).toBeNull();
    });
});

describe('tilEndringForDag', () => {
    const endringMedFordeling = tilGraderteAndreYtelserEndring({
        ytelser: ['FORELDREPENGER'],
        sykepengerGrad: 30,
        andreYtelserGrader: { FORELDREPENGER: 20 },
        begrunnelse: 'Begrunnelse for datoene',
    });

    it('bruker sykdomsgraden dagen har i Spleis som sykdomsgrad før fordeling', () => {
        const endring = tilEndringForDag(endringMedFordeling, lagDag({ dato: '2026-01-01', grad: 60 }));

        expect(endring.gradertAnnenYtelse).toEqual({
            sykdomsgrad: 30,
            andreYtelserGrader: { FORELDREPENGER: 20 },
            sykdomsgradFørFordeling: 60,
            begrunnelse: 'Begrunnelse for datoene',
        });
    });

    it('gir hver dag sin egen sykdomsgrad før fordeling', () => {
        const dager = [lagDag({ dato: '2026-01-01', grad: 100 }), lagDag({ dato: '2026-01-02', grad: 80 })];

        const førFordeling = dager.map(
            (dag) => tilEndringForDag(endringMedFordeling, dag).gradertAnnenYtelse?.sykdomsgradFørFordeling,
        );

        expect(førFordeling).toEqual([100, 80]);
    });

    it('sender 0 som sykdomsgrad før fordeling når dagen ikke har grad i Spleis', () => {
        const endring = tilEndringForDag(endringMedFordeling, lagDag({ dato: '2026-01-01', grad: null }));

        expect(endring.gradertAnnenYtelse?.sykdomsgradFørFordeling).toBe(0);
    });

    it('lar endringer uten fordeling være som de er', () => {
        const endring = tilDagendring({ dagtype: 'Syk', grad: 100 });

        expect(tilEndringForDag(endring, lagDag({ dato: '2026-01-01', grad: 60 }))).toEqual(endring);
    });
});

function arbeidsgiver(organisasjonsnummer: string): ApiArbeidsgiver {
    return { organisasjonsnummer, behandlinger: [] } as unknown as ApiArbeidsgiver;
}

function lagGraderteAndreYtelser(overstyringer: Partial<ApiGraderteAndreYtelser>): ApiGraderteAndreYtelser {
    return {
        yrkesaktivitet: 'ARBEIDSTAKER',
        organisasjonsnummer: '967170232',
        versjonsnummer: 1,
        versjonId: 'versjon-1',
        dager: [],
        events: [],
        ...overstyringer,
    };
}

function lagretDag(
    dato: string,
    sykdomsgradFørFordeling: number,
    andreYtelserGrader: Record<string, number>,
): ApiGraderteAndreYtelserDag {
    const andreYtelser = Object.values(andreYtelserGrader).reduce((sum, grad) => sum + grad, 0);
    return {
        dato,
        andreYtelserGrader,
        sykdomsgrad: sykdomsgradFørFordeling - andreYtelser,
        arbeidsgrad: 100 - sykdomsgradFørFordeling,
        sykdomsgradFørFordeling,
        begrunnelse: 'Lagret begrunnelse',
    };
}

function gradertDag(
    dato: string,
    sykdomsgrad: number,
    andreYtelserGrader: AndreYtelserGrader,
    begrunnelse = 'Begrunnelse for datoene',
) {
    return lagDag({
        dato,
        dag: Sykedag,
        grad: 70,
        gradertAnnenYtelse: { sykdomsgrad, andreYtelserGrader, sykdomsgradFørFordeling: 70, begrunnelse },
    });
}
