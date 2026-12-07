import { Mock } from 'vitest';

import {
    ApiKildetype,
    ApiMedlemskapshistorikkInnslag,
    ApiMedlemskapsstatus,
    ApiVilkårsvurderingerForPersonResponse,
    ApiVurderingskilde,
} from '@io/rest/generated/medlemskap/medlemskap.schemas';
import { useGetPerson } from '@io/rest/generated/personer/personer';
import {
    ApiPeriodetilstand,
    ApiVilkårsgrunnlagInfotrygdV2,
    ApiVilkårsgrunnlagSpleisV2,
    ApiVilkårsgrunnlagVurdering,
} from '@io/rest/generated/spesialist.schemas';
import { useActivePeriod } from '@state/periode';
import { useNyttSaksbildeoppsett } from '@state/toggles';
import { useTotrinnsvurdering } from '@state/totrinnsvurdering';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { etSpleisgrunnlag } from '@test-data/spleisVilkarsgrunnlag';
import { enTotrinnsvurdering } from '@test-data/totrinnsvurdering';
import { etVilkårsgrunnlagFraSpleis } from '@test-data/vilkårsgrunnlag';
import { render, screen, waitFor, within } from '@test-utils';
import userEvent from '@testing-library/user-event';

import { fetchMock, jsonResponse } from '../../../../vitest.setup';
import { Inngangsvilkår, InngangsvilkårWithContent } from './Inngangsvilkår';

vi.mock('@state/periode');
vi.mock('@state/toggles', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/toggles')>()),
    useNyttSaksbildeoppsett: vi.fn(),
}));
vi.mock('@state/totrinnsvurdering', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/totrinnsvurdering')>()),
    useTotrinnsvurdering: vi.fn(),
}));
vi.mock('@io/rest/generated/personer/personer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@io/rest/generated/personer/personer')>()),
    useGetPerson: vi.fn(),
}));

vi.mock('@io/rest/generated/vilkarsvurderinger/vilkarsvurderinger', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@io/rest/generated/vilkarsvurderinger/vilkarsvurderinger')>()),
    useGetVilkårsvurderingerForPersonBehandler: () => ({ data: undefined, isLoading: true, isError: false }),
    useGetOpptjeningshistorikkBehandler: () => ({ data: undefined, isLoading: true, isError: false }),
}));

const medlemskapQuery = vi.hoisted(() => ({
    kall: [] as string[],
    data: undefined as ApiVilkårsvurderingerForPersonResponse | undefined,
    historikk: [] as ApiMedlemskapshistorikkInnslag[],
}));

vi.mock('@io/rest/generated/medlemskap/vilkarsvurderinger/vilkarsvurderinger', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@io/rest/generated/medlemskap/vilkarsvurderinger/vilkarsvurderinger')>()),
    useGetVilkårsvurderingerForPersonBehandler: (_personId: string, params: { medlemskapsvurderingId: string }) => {
        medlemskapQuery.kall.push(params.medlemskapsvurderingId);
        return { data: medlemskapQuery.data, isLoading: false, isError: false, refetch: vi.fn() };
    },
    useGetMedlemskapshistorikkBehandler: (
        _personId: string,
        params: { skjæringstidspunkt: string },
        options?: { query?: { enabled?: boolean } },
    ) => ({
        data: options?.query?.enabled
            ? { skjæringstidspunkt: params.skjæringstidspunkt, historikk: medlemskapQuery.historikk }
            : undefined,
    }),
}));

const opptjeningProps = {
    personPseudoId: 'en-person',
    opptjeningsvurderingId: 'en-id',
    readOnly: false,
    serPåTidligereBehandling: false,
};

const getVilkårsgrunnlagSpleis = (
    // TODO: Erstatte global type med query type
    overrides?: Partial<ApiVilkårsgrunnlagSpleisV2>,
): ApiVilkårsgrunnlagSpleisV2 => ({
    type: 'ApiVilkårsgrunnlagSpleisV2',
    id: 'en-id',
    antallOpptjeningsdagerErMinst: 100,
    arbeidsgiverrefusjoner: [],
    grunnbelop: 100000,
    inntekter: [],
    vurderingAvKravOmMedlemskap: ApiVilkårsgrunnlagVurdering.OPPFYLT,
    oppfyllerKravOmMinstelonn: true,
    oppfyllerKravOmOpptjening: true,
    opptjeningFra: '2000-01-01',
    opptjeningsvurderingId: 'en-opptjeningsvurdering-id',
    medlemskapsvurderingId: 'en-medlemskapsvurdering-id',
    skjaeringstidspunkt: '2022-01-01',
    sykepengegrunnlag: 1234567,
    beregningsgrunnlag: '1234567',
    forsikringsvurderingId: null,
    avviksvurdering: {
        avviksprosent: '0',
        beregningsgrunnlag: '1234567',
        sammenligningsgrunnlag: '1234567',
    },
    skjonnsmessigFastsattAarlig: null,
    sykepengegrunnlagsgrense: {
        grunnbelop: 106399,
        grense: 6 * 106399,
        virkningstidspunkt: '2021-05-01',
    },
    ...overrides,
});

const getVilkårsgrunnlagInfotrygd = (): ApiVilkårsgrunnlagInfotrygdV2 => ({
    type: 'ApiVilkårsgrunnlagInfotrygdV2',
    id: 'en-id',
    arbeidsgiverrefusjoner: [],
    inntekter: [],
    skjaeringstidspunkt: '2022-01-01',
    sykepengegrunnlag: 1234567,
    omregnetArsinntekt: 1234567,
    opptjeningsvurderingId: 'en-opptjeningsvurdering-id',
    medlemskapsvurderingId: 'en-medlemskapsvurdering-id',
});
describe('Inngangsvilkår', () => {
    beforeEach(() => {
        medlemskapQuery.kall = [];
        medlemskapQuery.historikk = [];
        medlemskapQuery.data = undefined;
    });

    it('rendrer opptjening, sykepengegrunnlag og medlemskap', () => {
        medlemskapQuery.data = medlemskapssvar(ApiMedlemskapsstatus.JA, automatiskKilde);

        render(
            <InngangsvilkårWithContent
                vilkårsgrunnlag={getVilkårsgrunnlagSpleis()}
                fødselsdato="1900-01-01"
                {...opptjeningProps}
            />,
        );

        expect(screen.getByRole('region', { name: 'Opptjeningstid' })).toBeVisible();

        const sykepengegrunnlag = screen.getByRole('region', { name: 'Krav til minste sykepengegrunnlag' });
        expect(within(sykepengegrunnlag).getByText('Krav til minste sykepengegrunnlag')).toBeVisible();
        expect(within(sykepengegrunnlag).getByText('Oppfylt', { selector: '.aksel-tag' })).toBeVisible();

        const medlemskap = screen.getByRole('region', { name: 'Lovvalg og medlemskap' });
        expect(within(medlemskap).getByText('Lovvalg og medlemskap')).toBeVisible();
        expect(within(medlemskap).getByText('Oppfylt', { selector: '.aksel-tag' })).toBeVisible();
        expect(within(medlemskap).getByText(/^Vurdert automatisk/, { selector: '.aksel-tag' })).toBeVisible();
        expect(within(medlemskap).queryByText(/^LovMe/)).not.toBeInTheDocument();
    });

    it('viser ikke oppfylt/ikke vurdert-utfall for sykepengegrunnlag og medlemskap', () => {
        medlemskapQuery.data = medlemskapssvar(ApiMedlemskapsstatus.UAVKLART, automatiskKilde);

        render(
            <InngangsvilkårWithContent
                vilkårsgrunnlag={getVilkårsgrunnlagSpleis({ oppfyllerKravOmMinstelonn: false })}
                fødselsdato="1900-01-01"
                {...opptjeningProps}
            />,
        );

        const sykepengegrunnlag = screen.getByRole('region', { name: 'Krav til minste sykepengegrunnlag' });
        expect(within(sykepengegrunnlag).getByText('Ikke oppfylt', { selector: '.aksel-tag' })).toBeVisible();

        const medlemskap = screen.getByRole('region', { name: 'Lovvalg og medlemskap' });
        expect(within(medlemskap).getByText('Ikke vurdert', { selector: '.aksel-tag' })).toBeVisible();
        expect(within(medlemskap).queryByText(/^Vurdert automatisk/)).not.toBeInTheDocument();
        expect(within(medlemskap).queryByText(/LovMe/)).not.toBeInTheDocument();
    });

    it('viser "Vurdert i Infotrygd" som utfall-tag når vilkårsgrunnlaget er fra Infotrygd', () => {
        medlemskapQuery.data = medlemskapssvar(ApiMedlemskapsstatus.JA, {
            kildetype: ApiKildetype.OVERFOERT_FRA_INFOTRYGD,
        });

        render(
            <InngangsvilkårWithContent
                vilkårsgrunnlag={getVilkårsgrunnlagInfotrygd()}
                fødselsdato="1900-01-01"
                {...opptjeningProps}
            />,
        );

        const sykepengegrunnlag = screen.getByRole('region', { name: 'Krav til minste sykepengegrunnlag' });
        expect(within(sykepengegrunnlag).getByText('Vurdert i Infotrygd')).toBeVisible();

        const medlemskap = screen.getByRole('region', { name: 'Lovvalg og medlemskap' });
        expect(within(medlemskap).getByText('Vurdert i Infotrygd')).toBeVisible();
    });

    describe('medlemskap', () => {
        beforeEach(() => {
            medlemskapQuery.data = {
                skjæringstidspunkt: '2022-01-01',
                medlemskapsvurdering: {
                    id: 'en-medlemskapsvurdering-id',
                    status: ApiMedlemskapsstatus.UAVKLART_MED_BRUKERSPORSMAAL,
                    vurdertTidspunkt: '2022-01-02T10:00:00.000Z',
                    kilde: {
                        kildetype: ApiKildetype.AUTOMATISK,
                        versjonAvKildekode: '1',
                        oppslagsperiode: { fom: '2022-01-01', tom: '2022-01-01' },
                        årsaker: [{ regelId: 'SP6001', forklaringPaaUavklart: 'Arbeid utenfor Norge' }],
                    },
                },
            };
        });

        it('viser vurderingen fra sp-medlemskap', async () => {
            render(
                <InngangsvilkårWithContent
                    vilkårsgrunnlag={getVilkårsgrunnlagSpleis({ medlemskapsvurderingId: 'en-medlemskapsvurdering-id' })}
                    fødselsdato="1900-01-01"
                    {...opptjeningProps}
                />,
            );

            expect(medlemskapQuery.kall).toContain('en-medlemskapsvurdering-id');
            const medlemskap = screen.getByRole('region', { name: 'Lovvalg og medlemskap' });
            expect(within(medlemskap).getByText('Må vurderes', { selector: '.aksel-tag' })).toBeVisible();
            expect(within(medlemskap).queryByText(/^Vurdert automatisk/)).not.toBeInTheDocument();
            expect(within(medlemskap).getByText(/^\(LovMe 02\.01\.2022 kl\./)).toBeVisible();
            const funn = within(medlemskap).getByRole('button', { name: 'Funn fra Lovvalg og medlemskap' });
            expect(funn).toHaveAttribute('aria-expanded', 'false');
            await userEvent.click(funn);
            expect(funn).toHaveAttribute('aria-expanded', 'true');
            expect(within(medlemskap).getByText('Arbeid utenfor Norge (SP6001)')).toBeVisible();
        });

        describe('endringslogg', () => {
            const automatisk: ApiMedlemskapshistorikkInnslag = {
                vurdertTidspunkt: '2022-01-02T10:00:00.000Z',
                medlemskapsvurdering: {
                    id: 'en-medlemskapsvurdering-id',
                    status: ApiMedlemskapsstatus.UAVKLART_MED_BRUKERSPORSMAAL,
                    vurdertTidspunkt: '2022-01-02T10:00:00.000Z',
                    kilde: {
                        kildetype: ApiKildetype.AUTOMATISK,
                        versjonAvKildekode: '1',
                        oppslagsperiode: { fom: '2022-01-01', tom: '2022-01-01' },
                        årsaker: [{ regelId: 'SP6001', forklaringPaaUavklart: 'Arbeid utenfor Norge' }],
                    },
                },
            };
            const manuell: ApiMedlemskapshistorikkInnslag = {
                vurdertTidspunkt: '2022-02-03T12:00:00.000Z',
                medlemskapsvurdering: {
                    id: 'en-manuell-medlemskapsvurdering-id',
                    status: ApiMedlemskapsstatus.JA,
                    vurdertTidspunkt: '2022-02-03T12:00:00.000Z',
                    kilde: {
                        kildetype: ApiKildetype.SAKSBEHANDLER,
                        ident: 'S123456',
                        fritekstbegrunnelse: 'Jobber i Norge',
                        journalpostId: [],
                    },
                },
            };
            const fraInfotrygd: ApiMedlemskapshistorikkInnslag = {
                vurdertTidspunkt: '2021-12-01T10:00:00.000Z',
                medlemskapsvurdering: {
                    id: 'en-infotrygd-medlemskapsvurdering-id',
                    status: ApiMedlemskapsstatus.JA,
                    vurdertTidspunkt: '2021-12-01T10:00:00.000Z',
                    kilde: { kildetype: ApiKildetype.OVERFOERT_FRA_INFOTRYGD },
                },
            };

            function renderMedlemskap() {
                render(
                    <InngangsvilkårWithContent
                        vilkårsgrunnlag={getVilkårsgrunnlagSpleis({
                            medlemskapsvurderingId: 'en-medlemskapsvurdering-id',
                        })}
                        fødselsdato="1900-01-01"
                        {...opptjeningProps}
                    />,
                );
            }

            function endringsloggknapp() {
                return screen.queryByRole('button', { name: 'Vis endringslogg for lovvalg og medlemskap' });
            }

            function endringsloggrader() {
                return within(screen.getByRole('dialog')).getAllByRole('row').slice(1);
            }

            it('viser ikke endringslogg når det bare finnes én medlemskapsvurdering', () => {
                medlemskapQuery.historikk = [automatisk];

                renderMedlemskap();

                expect(endringsloggknapp()).not.toBeInTheDocument();
            });

            it('viser alle vurderingene, nyeste først, når det finnes flere medlemskapsvurderinger', async () => {
                medlemskapQuery.historikk = [automatisk, manuell];

                renderMedlemskap();
                await userEvent.click(endringsloggknapp()!);

                const [nyeste, eldste] = endringsloggrader();
                expect(endringsloggrader()).toHaveLength(2);
                expect(within(nyeste!).getByText(/^03.02.2022/)).toBeVisible();
                expect(within(nyeste!).getByText('Lovvalg og medlemskap')).toBeVisible();
                expect(within(nyeste!).getByText('Oppfylt')).toBeVisible();
                expect(within(nyeste!).getByText('Jobber i Norge')).toBeVisible();
                expect(within(nyeste!).getByText('S123456')).toHaveAttribute('data-sensitive');
                expect(within(eldste!).getByText('Må vurderes')).toBeVisible();
                expect(within(eldste!).getByText('Automatisk')).toBeVisible();
            });

            it('viser årsakene til en automatisk vurdering når raden ekspanderes', async () => {
                medlemskapQuery.historikk = [automatisk, manuell];

                renderMedlemskap();
                await userEvent.click(endringsloggknapp()!);
                await userEvent.click(within(endringsloggrader()[1]!).getByRole('button'));

                expect(within(screen.getByRole('dialog')).getByText('Arbeid utenfor Norge (SP6001)')).toBeVisible();
            });

            it('kan ikke ekspandere medlemskapsvurderinger fra Infotrygd', async () => {
                medlemskapQuery.historikk = [manuell, fraInfotrygd];

                renderMedlemskap();
                await userEvent.click(endringsloggknapp()!);

                expect(within(endringsloggrader()[0]!).getByRole('button')).toBeEnabled();
                expect(within(endringsloggrader()[1]!).getByText('Infotrygd')).toBeVisible();
                expect(within(endringsloggrader()[1]!).queryByRole('button')).not.toBeInTheDocument();
            });
        });
    });

    describe('redigering', () => {
        const vilkårsgrunnlag = etVilkårsgrunnlagFraSpleis({ skjaeringstidspunkt: '2020-01-01' });
        const periodeTilGodkjenning = enBeregnetPeriode({
            vilkarsgrunnlagId: vilkårsgrunnlag.id,
            fom: '2020-01-01',
            tom: '2020-01-31',
        }).somErTilGodkjenning();
        const beregnetPeriode = enBeregnetPeriode({
            vilkarsgrunnlagId: vilkårsgrunnlag.id,
            fom: '2020-02-01',
            tom: '2020-02-29',
        });
        const uberegnetPeriode = enUberegnetPeriode({ fom: '2020-03-01', tom: '2020-03-31' });
        // Spleis sender annullerte perioder uten vilkårsgrunnlag
        const annullertPeriode = enBeregnetPeriode({
            vilkarsgrunnlagId: null,
            periodetilstand: ApiPeriodetilstand.Annullert,
            fom: '2020-04-01',
            tom: '2020-04-30',
        });
        const person = enPerson({
            arbeidsgivere: [
                enArbeidsgiver({
                    behandlinger: [
                        enBehandling({ perioder: [annullertPeriode, beregnetPeriode, periodeTilGodkjenning] }),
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
                enArbeidsgiver({
                    organisasjonsnummer: '987654321',
                    behandlinger: [enBehandling({ perioder: [uberegnetPeriode] })],
                }),
            ],
            vilkarsgrunnlagV2: [vilkårsgrunnlag],
        });
        const valgbarePerioder = [
            { periodetype: 'beregnet', valgtPeriode: beregnetPeriode },
            { periodetype: 'uberegnet', valgtPeriode: uberegnetPeriode },
            { periodetype: 'annullert', valgtPeriode: annullertPeriode },
        ];

        beforeEach(() => {
            medlemskapQuery.data = medlemskapssvar(ApiMedlemskapsstatus.UAVKLART_MED_BRUKERSPORSMAAL, automatiskKilde);
            (useGetPerson as Mock).mockReturnValue({ data: { fødselsdato: '1900-01-01' } });
            (useNyttSaksbildeoppsett as Mock).mockReturnValue(true);
            fetchMock.mockImplementation((input) => {
                const url = String(input);
                if (url.endsWith('/avviksvurdering')) return Promise.resolve(jsonResponse({ avviksvurdering: null }));
                if (url.endsWith('/refusjoner')) return Promise.resolve(jsonResponse([]));
                if (url.endsWith(`/vilkarsgrunnlag/${vilkårsgrunnlag.id}`))
                    return Promise.resolve(
                        jsonResponse(etSpleisgrunnlag({ id: vilkårsgrunnlag.id, skjaeringstidspunkt: '2020-01-01' })),
                    );
                return Promise.resolve(jsonResponse({ status: 404 }, 404));
            });
        });

        it.each(valgbarePerioder)('vises når den valgte perioden er $periodetype', async ({ valgtPeriode }) => {
            (useActivePeriod as Mock).mockReturnValue(valgtPeriode);
            render(<Inngangsvilkår person={person} periode={periodeTilGodkjenning} />);

            expect(await vurderMedlemskapKnapp()).toBeInTheDocument();
        });

        it.each(valgbarePerioder)(
            'skjules når totrinnsvurderingen venter på beslutter og den valgte perioden er $periodetype',
            async ({ valgtPeriode }) => {
                (useTotrinnsvurdering as Mock).mockReturnValue(enTotrinnsvurdering({ erBeslutteroppgave: true }));
                (useActivePeriod as Mock).mockReturnValue(valgtPeriode);
                render(<Inngangsvilkår person={person} periode={periodeTilGodkjenning} />);

                expect(await screen.findByRole('region', { name: 'Lovvalg og medlemskap' })).toBeInTheDocument();
                expect(screen.queryByRole('button', { name: 'Vurder vilkår' })).not.toBeInTheDocument();
            },
        );

        it('viser ingenting når grunnlaget i saksbildet ikke finnes hos spleis', async () => {
            fetchMock.mockImplementation((input) =>
                Promise.resolve(
                    String(input).endsWith('/avviksvurdering')
                        ? jsonResponse({ avviksvurdering: null })
                        : jsonResponse({ status: 404 }, 404),
                ),
            );
            (useActivePeriod as Mock).mockReturnValue(periodeTilGodkjenning);
            const { container } = render(<Inngangsvilkår person={person} periode={periodeTilGodkjenning} />);

            await waitFor(() => expect(fetchMock).toHaveBeenCalled());
            await waitFor(() => expect(container.querySelector('[class*="skeleton"]')).toBeNull());
            expect(screen.queryByRole('region', { name: 'Lovvalg og medlemskap' })).not.toBeInTheDocument();
            expect(screen.queryByText(/Noe gikk galt/)).not.toBeInTheDocument();
        });

        async function vurderMedlemskapKnapp() {
            return within(await screen.findByRole('region', { name: 'Lovvalg og medlemskap' })).queryByRole('button', {
                name: 'Vurder vilkår',
            });
        }
    });
});

const automatiskKilde: ApiVurderingskilde = {
    kildetype: ApiKildetype.AUTOMATISK,
    versjonAvKildekode: '1',
    oppslagsperiode: { fom: '2022-01-01', tom: '2022-01-01' },
    årsaker: [],
};

function medlemskapssvar(
    status: ApiMedlemskapsstatus,
    kilde: ApiVurderingskilde,
): ApiVilkårsvurderingerForPersonResponse {
    return {
        skjæringstidspunkt: '2022-01-01',
        medlemskapsvurdering: {
            id: 'en-medlemskapsvurdering-id',
            status,
            vurdertTidspunkt: '2022-01-02T10:00:00.000Z',
            kilde,
        },
    };
}
