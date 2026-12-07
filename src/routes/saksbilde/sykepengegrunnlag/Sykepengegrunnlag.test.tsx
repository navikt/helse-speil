import { createStore } from 'jotai';
import { Mock, vi } from 'vitest';

import { useSkjønnsfastsettelsesMaler } from '@external/sanity';
import { useEndringerForPeriode } from '@hooks/useEndringerForPeriode';
import {
    ApiAvviksvurderingForVilkarsgrunnlag,
    ApiBeregnetPeriode,
    ApiPeriodetilstand,
} from '@io/rest/generated/spesialist.schemas';
import { ApiVilkarsgrunnlag } from '@io/rest/generated/spleis/spleis.schemas';
import { PersonStoreContext } from '@state/contexts/personStore';
import { useActivePeriod } from '@state/periode';
import { useFetchPersonQuery } from '@state/person';
import { useNyttSaksbildeoppsett } from '@state/toggles';
import { useTotrinnsvurdering } from '@state/totrinnsvurdering';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enArbeidsgiverinntekt } from '@test-data/arbeidsgiverinntekt';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { enInntektIGrunnlaget, etSpleisgrunnlag } from '@test-data/spleisVilkarsgrunnlag';
import { tilleggsinfoFraEnInntektskilde } from '@test-data/tilleggsinfoFraInntektskilde';
import { enTotrinnsvurdering } from '@test-data/totrinnsvurdering';
import { etVilkårsgrunnlagFraSpleis } from '@test-data/vilkårsgrunnlag';
import { render, screen } from '@test-utils';

import { fetchMock, jsonResponse } from '../../../../vitest.setup';
import { Sykepengegrunnlag } from './Sykepengegrunnlag';

vi.mock('@external/sanity');
vi.mock('@state/periode');
vi.mock('@state/toggles');
vi.mock('@state/person');
vi.mock('@hooks/useEndringerForPeriode');
vi.mock('@state/totrinnsvurdering', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/totrinnsvurdering')>()),
    useTotrinnsvurdering: vi.fn(),
}));

describe('Sykepengegrunnlag', () => {
    const vilkårsgrunnlag = etVilkårsgrunnlagFraSpleis({ skjaeringstidspunkt: '2020-01-01' });
    const periodeHosSnill = enBeregnetPeriode({ vilkarsgrunnlagId: vilkårsgrunnlag.id });
    const periodeHosFrisør = enBeregnetPeriode({ vilkarsgrunnlagId: vilkårsgrunnlag.id });
    const snill = enArbeidsgiver({
        organisasjonsnummer: '967170232',
        navn: 'Snill Torpedo',
        behandlinger: [enBehandling({ perioder: [periodeHosSnill] })],
    });
    const frisør = enArbeidsgiver({
        organisasjonsnummer: '839942907',
        navn: 'Hårreisende Frisør',
        behandlinger: [enBehandling({ perioder: [periodeHosFrisør] })],
    });
    const vilkårsgrunnlagMedInntekter = vilkårsgrunnlag.medInntekter([
        enArbeidsgiverinntekt({ arbeidsgiver: snill.organisasjonsnummer }).medInntektFraAOrdningen(),
        enArbeidsgiverinntekt({ arbeidsgiver: frisør.organisasjonsnummer }).medInntektFraAOrdningen(),
    ]);
    const person = enPerson({ vilkarsgrunnlagV2: [vilkårsgrunnlagMedInntekter] })
        .medArbeidsgivere([snill, frisør])
        .medTilleggsinfoForInntektskilder([
            tilleggsinfoFraEnInntektskilde({ navn: snill.navn, orgnummer: snill.organisasjonsnummer }),
            tilleggsinfoFraEnInntektskilde({ navn: frisør.navn, orgnummer: frisør.organisasjonsnummer }),
        ]);

    beforeEach(() => {
        (useSkjønnsfastsettelsesMaler as Mock).mockReturnValue({ maler: [], loading: false });
        (useFetchPersonQuery as Mock).mockReturnValue({ data: person });
        (useEndringerForPeriode as Mock).mockReturnValue({
            inntektsendringer: [],
            arbeidsforholdendringer: [],
            dagendringer: [],
            skjønnsfastsettingsendringer: [],
        });
    });

    afterEach(() => vi.clearAllMocks());

    it('viser arbeidsgiveren til den valgte perioden når saksbehandler velger en periode hos en annen arbeidsgiver i samme sykefraværstilfelle', () => {
        const store = createStore();
        (useActivePeriod as Mock).mockReturnValue(periodeHosSnill);
        const { rerender } = render(<SykepengegrunnlagMedStore store={store} periode={periodeHosSnill} />);
        expect(screen.getAllByText(snill.navn)).toHaveLength(2);

        (useActivePeriod as Mock).mockReturnValue(periodeHosFrisør);
        rerender(<SykepengegrunnlagMedStore store={store} periode={periodeHosFrisør} />);

        expect(screen.getAllByText(frisør.navn)).toHaveLength(2);
        expect(screen.getAllByText(snill.navn)).toHaveLength(1);
    });

    function SykepengegrunnlagMedStore({
        store,
        periode,
    }: {
        store: ReturnType<typeof createStore>;
        periode: ApiBeregnetPeriode;
    }) {
        return (
            <PersonStoreContext.Provider value={store}>
                <Sykepengegrunnlag person={person} periode={periode} />
            </PersonStoreContext.Provider>
        );
    }

    describe('redigering', () => {
        const periodeTilGodkjenning = enBeregnetPeriode({
            vilkarsgrunnlagId: vilkårsgrunnlag.id,
            fom: '2020-01-01',
            tom: '2020-01-31',
        }).somErTilGodkjenning();
        const periodeEtterPeriodenTilGodkjenning = enBeregnetPeriode({
            vilkarsgrunnlagId: vilkårsgrunnlag.id,
            fom: '2020-02-01',
            tom: '2020-02-29',
        });
        const uberegnetPeriode = enUberegnetPeriode({ fom: '2020-03-01', tom: '2020-03-31' });
        const annullertPeriode = enBeregnetPeriode({
            vilkarsgrunnlagId: null,
            periodetilstand: ApiPeriodetilstand.Annullert,
            fom: '2020-04-01',
            tom: '2020-04-30',
        });
        const personMedFlerePerioder = enPerson({
            vilkarsgrunnlagV2: [
                etVilkårsgrunnlagFraSpleis({ id: vilkårsgrunnlag.id, skjaeringstidspunkt: '2020-01-01' }).medInntekter([
                    enArbeidsgiverinntekt({ arbeidsgiver: snill.organisasjonsnummer }).medInntektFraAOrdningen(),
                ]),
            ],
        })
            .medArbeidsgivere([
                enArbeidsgiver({
                    organisasjonsnummer: snill.organisasjonsnummer,
                    navn: snill.navn,
                    behandlinger: [
                        enBehandling({
                            perioder: [annullertPeriode, periodeEtterPeriodenTilGodkjenning, periodeTilGodkjenning],
                        }),
                        enBehandling({
                            perioder: [
                                enBeregnetPeriode({
                                    vedtaksperiodeId: annullertPeriode.vedtaksperiodeId,
                                    vilkarsgrunnlagId: vilkårsgrunnlag.id,
                                    fom: '2020-04-01',
                                    tom: '2020-04-30',
                                }),
                            ],
                        }),
                    ],
                }),
                // Den uberegnede perioden ligger hos en annen arbeidsgiver, så knappen kan ikke hente noe fra den valgte perioden
                enArbeidsgiver({
                    organisasjonsnummer: '987654321',
                    behandlinger: [enBehandling({ perioder: [uberegnetPeriode] })],
                }),
            ])
            .medTilleggsinfoForInntektskilder([
                tilleggsinfoFraEnInntektskilde({ navn: snill.navn, orgnummer: snill.organisasjonsnummer }),
            ]);
        const valgbarePerioder = [
            { periodetype: 'beregnet', valgtPeriode: periodeEtterPeriodenTilGodkjenning },
            { periodetype: 'uberegnet', valgtPeriode: uberegnetPeriode },
            { periodetype: 'annullert', valgtPeriode: annullertPeriode },
        ];

        beforeEach(() => {
            (useFetchPersonQuery as Mock).mockReturnValue({ data: personMedFlerePerioder });
        });

        describe('med toggelen på', () => {
            beforeEach(() => {
                (useNyttSaksbildeoppsett as Mock).mockReturnValue(true);
                svarMed(
                    etSpleisgrunnlag({
                        id: vilkårsgrunnlag.id,
                        skjaeringstidspunkt: '2020-01-01',
                        inntekter: [enInntektIGrunnlaget({ arbeidsgiver: snill.organisasjonsnummer })],
                    }),
                );
            });

            it.each(valgbarePerioder)('vises når den valgte perioden er $periodetype', async ({ valgtPeriode }) => {
                (useActivePeriod as Mock).mockReturnValue(valgtPeriode);
                visSykepengegrunnlag(periodeTilGodkjenning);

                expect(await screen.findByRole('button', { name: 'Revurder' })).toBeInTheDocument();
            });

            it.each(valgbarePerioder)(
                'skjules når totrinnsvurderingen venter på beslutter og den valgte perioden er $periodetype',
                async ({ valgtPeriode }) => {
                    (useTotrinnsvurdering as Mock).mockReturnValue(enTotrinnsvurdering({ erBeslutteroppgave: true }));
                    (useActivePeriod as Mock).mockReturnValue(valgtPeriode);
                    visSykepengegrunnlag(periodeTilGodkjenning);

                    expect(
                        await screen.findByRole('button', { name: 'Perioden kan ikke overstyres' }),
                    ).toBeInTheDocument();
                    expect(screen.queryByRole('button', { name: /Endre|Revurder/ })).not.toBeInTheDocument();
                },
            );

            it('viser det nye grunnlaget når perioden får en ny vilkarsgrunnlagId', async () => {
                const nyttGrunnlag = etSpleisgrunnlag({
                    id: 'e8b2d3c4-5f6a-4b7c-9d0e-1f2a3b4c5d6e',
                    skjaeringstidspunkt: '2020-01-01',
                    inntekter: [
                        enInntektIGrunnlaget({
                            arbeidsgiver: snill.organisasjonsnummer,
                            omregnetArsinntekt: {
                                belop: 612345,
                                manedsbelop: 51028.75,
                                kilde: 'INNTEKTSMELDING',
                                inntektFraAOrdningen: null,
                            },
                        }),
                    ],
                });
                (useActivePeriod as Mock).mockReturnValue(periodeTilGodkjenning);
                const { rerender } = visSykepengegrunnlag(periodeTilGodkjenning);
                await screen.findAllByText(/480 000/);

                svarMed(nyttGrunnlag);
                rerender(
                    <PersonStoreContext.Provider value={createStore()}>
                        <Sykepengegrunnlag
                            person={personMedFlerePerioder}
                            periode={{ ...periodeTilGodkjenning, vilkarsgrunnlagId: nyttGrunnlag.id }}
                        />
                    </PersonStoreContext.Provider>,
                );

                expect((await screen.findAllByText(/612 345/)).length).toBeGreaterThan(0);
            });

            it('viser en feilmelding når en av ressursene feiler', async () => {
                fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ status: 500 }, 500)));
                (useActivePeriod as Mock).mockReturnValue(periodeTilGodkjenning);
                visSykepengegrunnlag(periodeTilGodkjenning);

                expect(
                    await screen.findByText('Noe gikk galt. Kan ikke vise sykepengegrunnlag for denne perioden.'),
                ).toBeInTheDocument();
            });
        });

        describe('med toggelen av', () => {
            beforeEach(() => (useNyttSaksbildeoppsett as Mock).mockReturnValue(false));

            it('skjules når den valgte perioden ligger etter perioden til godkjenning, som i dag', () => {
                (useActivePeriod as Mock).mockReturnValue(periodeEtterPeriodenTilGodkjenning);
                visSykepengegrunnlag(periodeEtterPeriodenTilGodkjenning);

                expect(screen.getByRole('button', { name: 'Perioden kan ikke overstyres' })).toBeInTheDocument();
                expect(screen.queryByRole('button', { name: /Endre|Revurder/ })).not.toBeInTheDocument();
            });
        });

        function visSykepengegrunnlag(periode: ApiBeregnetPeriode) {
            return render(
                <PersonStoreContext.Provider value={createStore()}>
                    <Sykepengegrunnlag person={personMedFlerePerioder} periode={periode} />
                </PersonStoreContext.Provider>,
            );
        }

        function svarMed(grunnlag: ApiVilkarsgrunnlag) {
            const avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag = { avviksvurdering: null };
            fetchMock.mockImplementation((input) => {
                const url = String(input);
                if (url.endsWith('/avviksvurdering')) return Promise.resolve(jsonResponse(avviksvurdering));
                if (url.endsWith('/refusjoner')) return Promise.resolve(jsonResponse([]));
                if (url.endsWith(`/vilkarsgrunnlag/${grunnlag.id}`)) return Promise.resolve(jsonResponse(grunnlag));
                return Promise.resolve(jsonResponse({ status: 404 }, 404));
            });
        }
    });
});
