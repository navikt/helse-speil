import mockRouter from 'next-router-mock';
import { useEffect } from 'react';
import { Mock } from 'vitest';

import { useGetInfotrygdperioderForPerson } from '@io/rest/generated/personer/personer';
import { ApiBeregnetPeriode, ApiPeriodetilstand, ApiSaksbildePerson } from '@io/rest/generated/spesialist.schemas';
import { Tidslinje } from '@saksbilde/tidslinje/Tidslinje';
import { useSetActivePeriodIdUtenPerson } from '@state/periode';
import { useFetchPersonQuery } from '@state/person';
import { useNyttSaksbildeoppsett } from '@state/toggles';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enGhostPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { render, screen } from '@test-utils';
import { fireEvent } from '@testing-library/react';

vi.mock('@state/person');
vi.mock('@state/toggles', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/toggles')>()),
    useNyttSaksbildeoppsett: vi.fn(),
    useUtviklersnacks: () => false,
}));
vi.mock('@io/rest/generated/personer/personer', () => ({ useGetInfotrygdperioderForPerson: vi.fn() }));
vi.mock('@io/rest/generated/notater/notater', () => ({
    useGetNotatVedtaksperiodeIderForPerson: () => ({ data: [], isLoading: false }),
}));
vi.mock('@state/tilkommenInntekt', () => ({ useHentTilkommenInntektQuery: () => ({ data: [] }) }));
vi.mock('@external/sparkel-aareg/useOrganisasjonQuery', () => ({
    useOrganisasjonQuery: () => ({ data: undefined, isLoading: false }),
    useOrganisasjonerQuery: () => ({ navnMap: new Map(), isLoading: false }),
}));
vi.mock('@state/oppgave', () => ({
    useAktivOppgaveForPeriode: () => null,
    usePeriodeIdMedAktivOppgave: () => null,
}));
vi.mock('@state/totrinnsvurdering', () => ({ useHarBeslutteroppgave: () => false }));
vi.mock('@hooks/brukerrolleHooks', () => ({ useHarUtviklerRolle: () => false }));
// Vitest bundler @navikt/ds-react, så ToggleGroup og ToggleGroupItem får hver sin kontekst
vi.mock('@saksbilde/tidslinje/timeline/zoom/TimelineZoom', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@saksbilde/tidslinje/timeline/zoom/TimelineZoom')>()),
    TimelineZoom: Object.assign(() => null, { componentType: 'TimelineZoom' }),
}));

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
    },
);

const personPseudoId = 'person-a';
const vilkårsgrunnlagId = '3f1c2a8e-5b7d-4e9a-9c61-2d8f4b7a1e05';
const annetVilkårsgrunnlagId = '8a4e6d21-0c3f-4b8e-a5d7-6f9b2c1e4d38';
const sykefraværstilfelleUrl = `/person/${personPseudoId}/sykefravaerstilfelle/2020-01-01`;

const januar = enBeregnetPeriode({
    fom: '2020-01-01',
    tom: '2020-01-31',
    vilkarsgrunnlagId: vilkårsgrunnlagId,
}).somErTilGodkjenning();
const februar = enBeregnetPeriode({ fom: '2020-02-01', tom: '2020-02-29', vilkarsgrunnlagId: vilkårsgrunnlagId });
const juni = enBeregnetPeriode({
    fom: '2020-06-01',
    tom: '2020-06-30',
    skjaeringstidspunkt: '2020-06-01',
    vilkarsgrunnlagId: annetVilkårsgrunnlagId,
});
const hosB = enBeregnetPeriode({ fom: '2020-01-01', tom: '2020-01-20', vilkarsgrunnlagId: vilkårsgrunnlagId });
const ghostHosC = enGhostPeriode({ fom: '2020-01-01', tom: '2020-02-29', vilkarsgrunnlagId: vilkårsgrunnlagId });

// Radene er A, B, C og Infotrygd
const person = enPerson({
    arbeidsgivere: [
        enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [juni, februar, januar] })], ghostPerioder: [] }),
        enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [hosB] })], ghostPerioder: [] }),
        enArbeidsgiver({ behandlinger: [], ghostPerioder: [ghostHosC] }),
    ],
});

describe('Tidslinje', () => {
    beforeEach(() => {
        (useGetInfotrygdperioderForPerson as Mock).mockReturnValue({
            data: [{ fom: '2019-01-01', tom: '2019-01-31' }],
            isLoading: false,
        });
    });

    describe('med toggelen på', () => {
        beforeEach(() => (useNyttSaksbildeoppsett as Mock).mockReturnValue(true));

        it('markerer bare den valgte perioden i tabgruppen Periode', () => {
            gåTil(periodeUrl(februar));
            const { container } = renderTidslinje();

            expect(perioderIRad(container, 0).map(erAktiv)).toEqual([false, true, false]);
            expect(perioderIRad(container, 0).map(harEgenRamme)).toEqual([false, true, false]);
            expect(container.querySelectorAll('[data-i-sykefravaerstilfellet]')).toHaveLength(0);
            expect(container.querySelectorAll('[data-sykefravaerstilfelle-ramme]')).toHaveLength(0);
        });

        it('markerer periodene i sykefraværstilfellet hos alle arbeidsgivere, også ghost-perioder', () => {
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje();

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([false, true, true]);
            expect(perioderIRad(container, 1).map(erMarkert)).toEqual([true]);
            expect(perioderIRad(container, 2).map(erMarkert)).toEqual([true]);
        });

        it('markerer periodene for selvstendig næring', () => {
            const selvstendigPeriode = enBeregnetPeriode({
                fom: '2020-01-01',
                tom: '2020-01-31',
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [januar] })], ghostPerioder: [] }),
                    ],
                    selvstendigNaering: { behandlinger: [enBehandling({ perioder: [selvstendigPeriode] })] },
                }),
            );

            // Selvstendig næring står øverst
            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([true]);
            expect(perioderIRad(container, 1).map(erMarkert)).toEqual([true]);
        });

        it('gir ikke den valgte perioden egen ramme inne i sykefraværstilfellet', () => {
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje();

            expect(perioderIRad(container, 0).map(harEgenRamme)).toEqual([false, false, false]);
            expect(perioderIRad(container, 0).map(erAktiv)).toEqual([false, false, true]);
            expect(container.querySelectorAll('[data-active-period]')).toHaveLength(1);
        });

        it('markerer ikke Infotrygd-raden', () => {
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje();

            expect(perioderIRad(container, 3).map((periode) => periode.dataset.periodVariant)).toEqual(['infotrygd']);
            expect(perioderIRad(container, 3).map(erMarkert)).toEqual([false]);
            expect(rammerIRad(container, 3)).toHaveLength(0);
        });

        it('viser bare uberegnet annullert som forkastet', () => {
            const forkastet = enUberegnetPeriode({
                fom: '2020-04-01',
                tom: '2020-04-30',
                periodetilstand: ApiPeriodetilstand.Annullert,
            });
            const beregnetAnnullert = enBeregnetPeriode({
                fom: '2020-03-01',
                tom: '2020-03-31',
                vilkarsgrunnlagId: vilkårsgrunnlagId,
                periodetilstand: ApiPeriodetilstand.Annullert,
            });
            const ingenUtbetaling = enBeregnetPeriode({
                fom: '2020-02-01',
                tom: '2020-02-29',
                vilkarsgrunnlagId: vilkårsgrunnlagId,
                periodetilstand: ApiPeriodetilstand.IngenUtbetaling,
            });
            const personMedAnnullertePerioder = enPerson({
                arbeidsgivere: [
                    enArbeidsgiver({
                        behandlinger: [enBehandling({ perioder: [forkastet, beregnetAnnullert, ingenUtbetaling] })],
                        ghostPerioder: [],
                    }),
                ],
            });

            const { container } = renderTidslinje(personMedAnnullertePerioder);

            expect(perioderIRad(container, 0).map((periode) => periode.dataset.periodVariant)).toEqual([
                'forkastet',
                'annullert',
                'ingen_utbetaling',
            ]);
        });

        it('beholder forkastet-status i popover og navigerer til valgt periode', async () => {
            const forkastet = enUberegnetPeriode({
                fom: '2020-04-01',
                tom: '2020-04-30',
                periodetilstand: ApiPeriodetilstand.Annullert,
            });
            const personMedForkastetPeriode = enPerson({
                arbeidsgivere: [
                    enArbeidsgiver({
                        behandlinger: [enBehandling({ perioder: [forkastet] })],
                        ghostPerioder: [],
                    }),
                ],
            });
            gåTil(`/person/${personPseudoId}`);
            const { container } = renderTidslinje(personMedForkastetPeriode);
            const periode = perioderIRad(container, 0)[0]!;

            fireEvent.mouseOver(periode);
            expect(await screen.findByText('Forkastet, tatt ut av speil')).toBeInTheDocument();

            fireEvent.click(periode);
            expect(mockRouter.asPath).toContain(`/periode/${forkastet.vedtaksperiodeId}`);
        });

        it('gir perioder som ligger inntil hverandre på samme rad én felles ramme', () => {
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje();

            expect(rammerIRad(container, 0)).toHaveLength(1);
            expect(rammerIRad(container, 1)).toHaveLength(1);
            expect(rammerIRad(container, 2)).toHaveLength(1);
        });

        it('gir perioder med bare helg imellom én felles ramme', () => {
            // 31. januar 2020 er en fredag
            const fraMandag = enBeregnetPeriode({
                fom: '2020-02-03',
                tom: '2020-02-29',
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [fraMandag, januar] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([true, true]);
            expect(rammerIRad(container, 0)).toHaveLength(1);
        });

        it('gir rammen rette hjørner på samme side som periodene, der en nabo med samme skjæringstidspunkt ligger inntil', () => {
            const marsMedAnnetGrunnlag = enBeregnetPeriode({
                fom: '2020-03-01',
                tom: '2020-03-31',
                vilkarsgrunnlagId: annetVilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [marsMedAnnetGrunnlag, februar, januar] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
                januar.id,
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([false, true, true]);
            const [ramme] = rammerIRad(container, 0);
            expect(ramme).toHaveClass('rounded-l-none');
            expect(ramme).not.toHaveClass('rounded-r-none');
        });

        it('gir perioder med opphold imellom hver sin ramme', () => {
            const mars = enBeregnetPeriode({
                fom: '2020-03-10',
                tom: '2020-03-31',
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [mars, februar, januar] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([true, true, true]);
            expect(rammerIRad(container, 0)).toHaveLength(2);
        });

        it('markerer periodene i den eldre behandlingen som hørte til grunnlaget den gangen', () => {
            const nyereJanuar = enBeregnetPeriode({
                fom: '2020-01-01',
                tom: '2020-01-31',
                vilkarsgrunnlagId: annetVilkårsgrunnlagId,
            });
            const nyereFebruar = enBeregnetPeriode({
                fom: '2020-02-01',
                tom: '2020-02-29',
                vilkarsgrunnlagId: annetVilkårsgrunnlagId,
            });
            const eldreJanuar = enBeregnetPeriode({
                fom: '2020-01-01',
                tom: '2020-01-31',
                vedtaksperiodeId: nyereJanuar.vedtaksperiodeId,
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            const eldreFebruar = enBeregnetPeriode({
                fom: '2020-02-01',
                tom: '2020-02-29',
                vedtaksperiodeId: nyereFebruar.vedtaksperiodeId,
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [
                                enBehandling({ perioder: [nyereFebruar, nyereJanuar] }),
                                enBehandling({ perioder: [eldreFebruar, eldreJanuar] }),
                            ],
                            ghostPerioder: [],
                        }),
                    ],
                }),
                eldreFebruar.id,
            );

            // Raden med den eldre behandlingen åpnes fordi den valgte perioden ligger der
            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([false, false, true, true]);
            expect(perioderIRad(container, 0).map(erAktiv)).toEqual([false, false, true, false]);
        });
        it('åpner radene der en periode i sykefraværstilfellet ligger i en eldre behandling', () => {
            const nyA = enBeregnetPeriode({ vilkarsgrunnlagId: annetVilkårsgrunnlagId });
            const gammelA = enBeregnetPeriode({
                vedtaksperiodeId: nyA.vedtaksperiodeId,
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            const nyB = enBeregnetPeriode({ vilkarsgrunnlagId: annetVilkårsgrunnlagId });
            const gammelB = enBeregnetPeriode({
                vedtaksperiodeId: nyB.vedtaksperiodeId,
                vilkarsgrunnlagId: vilkårsgrunnlagId,
            });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [nyA] }), enBehandling({ perioder: [gammelA] })],
                            ghostPerioder: [],
                        }),
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [nyB] }), enBehandling({ perioder: [gammelB] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
                gammelA.id,
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([false, true]);
            expect(perioderIRad(container, 1).map(erMarkert)).toEqual([false, true]);
        });

        it('markerer uberegnede perioder med samme skjæringstidspunkt sammen med de beregnede', () => {
            const uberegnetMars = enUberegnetPeriode({ fom: '2020-03-01', tom: '2020-03-31' });
            gåTil(sykefraværstilfelleUrl);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [uberegnetMars, februar, januar] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([true, true, true]);
            expect(rammerIRad(container, 0)).toHaveLength(1);
        });

        it('markerer et sykefraværstilfelle med bare uberegnede perioder', () => {
            const uberegnetJuni = enUberegnetPeriode({
                fom: '2020-06-01',
                tom: '2020-06-30',
                skjaeringstidspunkt: '2020-06-01',
            });
            const uberegnetJuli = enUberegnetPeriode({
                fom: '2020-07-01',
                tom: '2020-07-31',
                skjaeringstidspunkt: '2020-06-01',
            });
            gåTil(`/person/${personPseudoId}/sykefravaerstilfelle/2020-06-01`);
            const { container } = renderTidslinje(
                enPerson({
                    arbeidsgivere: [
                        enArbeidsgiver({
                            behandlinger: [enBehandling({ perioder: [uberegnetJuli, uberegnetJuni, januar] })],
                            ghostPerioder: [],
                        }),
                    ],
                }),
            );

            expect(perioderIRad(container, 0).map(erMarkert)).toEqual([true, true, false]);
            expect(rammerIRad(container, 0)).toHaveLength(1);
        });
    });

    describe('med toggelen av', () => {
        beforeEach(() => (useNyttSaksbildeoppsett as Mock).mockReturnValue(false));

        it('markerer bare den valgte perioden', () => {
            gåTil(periodeUrl(februar));
            const { container } = renderTidslinje();

            expect(perioderIRad(container, 0).map(erAktiv)).toEqual([false, true, false]);
            expect(container.querySelectorAll('[data-i-sykefravaerstilfellet]')).toHaveLength(0);
            expect(container.querySelectorAll('[data-sykefravaerstilfelle-ramme]')).toHaveLength(0);
        });
    });
});

function periodeUrl(periode: ApiBeregnetPeriode) {
    return `/person/${personPseudoId}/periode/${periode.vedtaksperiodeId}/behandling/${periode.behandlingId}`;
}

function gåTil(url: string) {
    mockRouter.setCurrentUrl(url);
    window.history.replaceState(null, '', url);
}

function renderTidslinje(medPerson: ApiSaksbildePerson = person, valgtPeriodeId?: string) {
    (useFetchPersonQuery as Mock).mockReturnValue({ loading: false, data: medPerson });
    return render(
        <>
            {valgtPeriodeId && <VelgPeriode id={valgtPeriodeId} />}
            <Tidslinje />
        </>,
    );
}

function VelgPeriode({ id }: { id: string }) {
    const velg = useSetActivePeriodIdUtenPerson();
    useEffect(() => velg(id), [id, velg]);
    return null;
}

function rader(container: HTMLElement): HTMLElement[] {
    return [...container.querySelectorAll<HTMLElement>('[data-tidslinjerad]')];
}

// Nyeste periode først, og nyeste behandling før eldre
function perioderIRad(container: HTMLElement, rad: number): HTMLElement[] {
    return [...rader(container)[rad]!.querySelectorAll<HTMLElement>('[data-period-variant]')];
}

function rammerIRad(container: HTMLElement, rad: number) {
    return rader(container)[rad]!.querySelectorAll('[data-sykefravaerstilfelle-ramme]');
}

function erMarkert(periode: HTMLElement) {
    return periode.hasAttribute('data-i-sykefravaerstilfellet');
}

function erAktiv(periode: HTMLElement) {
    return periode.hasAttribute('data-active-period');
}

function harEgenRamme(periode: HTMLElement) {
    return periode.classList.contains('border-ax-border-accent-strong');
}
