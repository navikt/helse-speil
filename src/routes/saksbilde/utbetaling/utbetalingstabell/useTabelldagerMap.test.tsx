import {
    ApiGrunnlagForLøpendeVilkårResponse,
    ApiLøpendeVilkår,
    ApiUtfall,
} from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import {
    ApiDag,
    ApiDagoverstyring,
    ApiDagtype,
    ApiKildetype,
    ApiSykdomsdagtype,
    ApiUtbetalingsdagtype,
} from '@io/rest/generated/spesialist.schemas';
import { renderHook } from '@testing-library/react';
import { DateString } from '@typer/shared';

import { antallSykedagerTilOgMedMaksdato, createDagerMap, useTabelldagerMap } from './useTabelldagerMap';

const getDag = (dato: DateString, overrides?: Partial<ApiDag>): ApiDag => ({
    dato: dato,
    kilde: { id: 'en-id', type: ApiKildetype.INNTEKTSMELDING },
    sykdomsdagtype: ApiSykdomsdagtype.SYKEDAG,
    utbetalingsdagtype: ApiUtbetalingsdagtype.NAVDAG,
    begrunnelser: null,
    vurderingerAvLøpendeVilkår: [],
    grad: null,
    utbetalingsinfo: null,
    ...overrides,
});

const dager: ApiDag[] = [
    getDag('2021-01-01'),
    getDag('2021-01-02', { utbetalingsdagtype: ApiUtbetalingsdagtype.AVVIST_DAG }),
    getDag('2021-01-03'),
    getDag('2021-01-04', { utbetalingsdagtype: ApiUtbetalingsdagtype.HELGEDAG }),
    getDag('2021-01-05', { utbetalingsdagtype: ApiUtbetalingsdagtype.HELGEDAG }),
    getDag('2021-01-06'),
    getDag('2021-01-07'),
    getDag('2021-01-08'),
    getDag('2021-01-09'),
    getDag('2021-01-10'),
    getDag('2021-01-11'),
    getDag('2021-01-12'),
    getDag('2021-01-13'),
];

describe('createDagerMap', () => {
    it('mapper ut riktig antall dager igjen', () => {
        const dagerMap = createDagerMap(dager, 6);
        const utbetalingsdager = Array.from(dagerMap.values()).map((it) => it.dagerIgjen);
        expect(utbetalingsdager).toEqual([5, 5, 4, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0]);
    });
});

describe('antallSykedagerTilOgMedMaksdato', () => {
    it('returnerer antall sykedager t.o.m. maksdato', () => {
        expect(antallSykedagerTilOgMedMaksdato(dager, '2021-01-11')).toEqual(8);
        expect(antallSykedagerTilOgMedMaksdato(dager, '2021-01-04')).toEqual(2);
        expect(antallSykedagerTilOgMedMaksdato(dager, '2021-01-31')).toEqual(10);
        expect(antallSykedagerTilOgMedMaksdato(dager, '2020-01-01')).toEqual(0);
    });
});

describe('useTabelldagerMap', () => {
    const uberegnedeDager: ApiDag[] = [
        getDag('2021-01-01', { utbetalingsdagtype: ApiUtbetalingsdagtype.UKJENT_DAG }),
        getDag('2021-01-02', { utbetalingsdagtype: ApiUtbetalingsdagtype.UKJENT_DAG }),
        getDag('2021-01-03', { utbetalingsdagtype: ApiUtbetalingsdagtype.UKJENT_DAG }),
    ];

    it('merker dagene i arbeidsgiverperioden fra Spleis', () => {
        const { result } = renderHook(() =>
            useTabelldagerMap({
                tidslinje: uberegnedeDager,
                arbeidsgiverperiode: [{ fom: '2020-12-20', tom: '2021-01-02' }],
            }),
        );
        const tabelldager = Array.from(result.current.values());
        expect(tabelldager.map((it) => it.erAGP)).toEqual([true, true, false]);
        expect(tabelldager.map((it) => it.erVentetid)).toEqual([false, false, false]);
    });

    it('merker dagene i ventetiden fra Spleis', () => {
        const { result } = renderHook(() =>
            useTabelldagerMap({
                tidslinje: uberegnedeDager,
                ventetid: [{ fom: '2021-01-02', tom: '2021-01-03' }],
            }),
        );
        const tabelldager = Array.from(result.current.values());
        expect(tabelldager.map((it) => it.erVentetid)).toEqual([false, true, true]);
        expect(tabelldager.map((it) => it.erAGP)).toEqual([false, false, false]);
    });

    it('returnerer et map med utbetalingsdager', () => {
        const { result } = renderHook(() =>
            useTabelldagerMap({
                tidslinje: dager,
                gjenståendeDager: 100,
            }),
        );

        expect(result.current.get('2021-01-01')?.dag.speilDagtype).toEqual('Syk');
        expect(result.current.get('2021-01-02')?.dag.speilDagtype).toEqual('Avslått');
        expect(result.current.get('2021-01-08')?.dag.speilDagtype).toEqual('Syk');
    });

    it('mapper overstyringer', () => {
        const overstyringer: ApiDagoverstyring[] = [
            {
                type: 'ApiDagoverstyring',
                vedtaksperiodeId: '',
                hendelseId: 'en-id',
                timestamp: '2020-01-01',
                begrunnelse: 'Fordi',
                dager: [
                    {
                        dato: '2021-01-02',
                        type: ApiDagtype.Sykedag,
                        grad: 80,
                        fraGrad: null,
                        fraType: null,
                    },
                ],
                saksbehandler: {
                    navn: 'et-navn',
                    ident: 'en-ident',
                },
                ferdigstilt: false,
                organisasjonsnummer: '987654321',
            },
        ];

        const { result } = renderHook(() =>
            useTabelldagerMap({
                tidslinje: dager,
                overstyringer: overstyringer,
                gjenståendeDager: 100,
            }),
        );

        expect(result.current.get('2021-01-01')?.overstyringer).toBeUndefined();
        expect(result.current.get('2021-01-02')?.overstyringer?.[0]?.begrunnelse).toEqual('Fordi');
        expect(result.current.get('2021-01-02')?.overstyringer?.[0]?.saksbehandler.ident).toEqual('en-ident');
        expect(result.current.get('2021-01-02')?.overstyringer?.[0]?.saksbehandler.navn).toEqual('et-navn');
    });

    describe('Grunnlag for løpende vilkår', () => {
        it('viser en sykedag til vurdering som Utlandsopphold', () => {
            expect(tabelldag({}, etGrunnlag({ dagerTilVurdering: [mandag] }))?.dag).toEqual(
                expect.objectContaining({ speilDagtype: 'Utlandsopphold', visningstekst: 'Utlandsopphold' }),
            );
        });

        it('viser en sykhelgedag til vurdering som Utlandsopphold', () => {
            expect(
                tabelldag(
                    {
                        sykdomsdagtype: ApiSykdomsdagtype.SYK_HELGEDAG,
                        utbetalingsdagtype: ApiUtbetalingsdagtype.NAVHELGDAG,
                    },
                    etGrunnlag({ dagerTilVurdering: [lørdag] }),
                    lørdag,
                )?.dag.visningstekst,
            ).toEqual('Utlandsopphold');
        });

        it('viser dagtypen med (Utlandsopphold) for oppgitt opphold som ikke må vurderes', () => {
            expect(
                tabelldag(
                    { sykdomsdagtype: ApiSykdomsdagtype.FERIEDAG, utbetalingsdagtype: ApiUtbetalingsdagtype.FERIEDAG },
                    etGrunnlag({ dagerMedOppgittUtlandsopphold: [mandag] }),
                )?.dag,
            ).toEqual(expect.objectContaining({ speilDagtype: 'Ferie', visningstekst: 'Ferie (Utlandsopphold)' }));
        });

        it('viser ferie som (Utlandsopphold) selv om datoen er til vurdering hos en annen yrkesaktivitet', () => {
            expect(
                tabelldag(
                    { sykdomsdagtype: ApiSykdomsdagtype.FERIEDAG, utbetalingsdagtype: ApiUtbetalingsdagtype.FERIEDAG },
                    etGrunnlag({ dagerTilVurdering: [mandag] }),
                )?.dag.visningstekst,
            ).toEqual('Ferie (Utlandsopphold)');
        });

        it('viser en vurdert dag som Syk med statusen fra grunnlaget', () => {
            const dag = tabelldag({}, etGrunnlag({ vurderteDager: [[mandag, ApiUtfall.Oppfylt]] }));

            expect(dag?.dag.speilDagtype).toEqual('Syk');
            expect(dag?.oppholdskravstatus).toEqual({ type: 'VURDERT', utfall: ApiUtfall.Oppfylt });
        });

        it('viser en avslått dag som Syk (Avslått)', () => {
            expect(
                tabelldag(
                    { utbetalingsdagtype: ApiUtbetalingsdagtype.AVVIST_DAG },
                    etGrunnlag({ vurderteDager: [[mandag, ApiUtfall.IkkeOppfylt]] }),
                )?.dag,
            ).toEqual(expect.objectContaining({ speilDagtype: 'Avslått', visningstekst: 'Syk' }));
        });

        it('viser dager uten grunnlag som før', () => {
            const dag = tabelldag({});

            expect(dag?.dag.speilDagtype).toEqual('Syk');
            expect(dag?.oppholdskravstatus).toBeUndefined();
        });

        it.each([
            [ApiUtbetalingsdagtype.NAVDAG, mandag, 'Syk'],
            [ApiUtbetalingsdagtype.NAVHELGDAG, lørdag, 'SykHelg'],
        ])('viser Syk utenfor EØS uten grunnlag som syk (%s)', (utbetalingsdagtype, dato, speilDagtype) => {
            expect(
                tabelldag({ sykdomsdagtype: ApiSykdomsdagtype.SYK_UTENFOR_EOS, utbetalingsdagtype }, undefined, dato)
                    ?.dag.speilDagtype,
            ).toEqual(speilDagtype);
        });
    });
});

const mandag = '2021-01-04';
const lørdag = '2021-01-09';

function tabelldag(
    overrides: Partial<ApiDag>,
    grunnlagForLøpendeVilkår?: ApiGrunnlagForLøpendeVilkårResponse,
    dato: DateString = mandag,
) {
    const { result } = renderHook(() =>
        useTabelldagerMap({
            tidslinje: [getDag(dato, overrides)],
            gjenståendeDager: 100,
            grunnlagForLøpendeVilkår,
        }),
    );
    return result.current.get(dato);
}

function etGrunnlag({
    dagerTilVurdering = [],
    dagerMedOppgittUtlandsopphold = dagerTilVurdering,
    vurderteDager = [],
}: {
    dagerTilVurdering?: DateString[];
    dagerMedOppgittUtlandsopphold?: DateString[];
    vurderteDager?: [DateString, ApiUtfall][];
}): ApiGrunnlagForLøpendeVilkårResponse {
    const medKilder = (dato: DateString) => ({
        dato,
        kilder: [
            { søknadMeldingsreferanseId: 'en-søknad', yrkesaktivitetstype: 'ARBEIDSTAKER', organisasjonsnummer: '1' },
        ],
    });
    return {
        grunnlagForLøpendeVilkårId: 'et-grunnlag',
        periode: { fom: '2021-01-01', tom: '2021-01-31' },
        dagerTilVurdering: dagerTilVurdering.map(medKilder),
        dagerMedOppgittUtlandsopphold: dagerMedOppgittUtlandsopphold.map(medKilder),
        vurderteDager: vurderteDager.map(([dato, utfall]) => ({
            dato,
            vilkår: ApiLøpendeVilkår.OPPHOLDSKRAV,
            vurderingId: 'en-vurdering',
            utfall,
        })),
    };
}
