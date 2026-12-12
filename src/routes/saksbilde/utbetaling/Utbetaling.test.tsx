import { Mock, vi } from 'vitest';

import { useErCoachFagkoordinatorEllerSupersaksbehandler } from '@hooks/brukerrolleHooks';
import { useIsReadOnlyOppgave } from '@hooks/useIsReadOnlyOppgave';
import {
    ApiGraderteAndreYtelser,
    ApiYrkesaktivitetstype,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { ApiGrunnlagForLøpendeVilkårResponse } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import {
    ApiBeregnetPeriode,
    ApiInntektstype,
    ApiPeriode,
    ApiPeriodetilstand,
    ApiUtbetalingsdagtype,
} from '@io/rest/generated/spesialist.schemas';
import { useGraderteAndreYtelser, useGraderteAndreYtelserForPeriode } from '@state/graderteAndreYtelser';
import { useAktivOppgaveForPeriode } from '@state/oppgave';
import { useActivePeriod } from '@state/periode';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enAktivOppgave } from '@test-data/oppgave';
import { enBeregnetPeriode, enDag, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { enUtbetaling } from '@test-data/utbetaling';
import { render } from '@test-utils';
import { screen, within } from '@testing-library/react';
import { generateId } from '@utils/generateId';

import { Utbetaling } from './Utbetaling';

vi.mock('@state/oppgave', async () => ({
    ...(await vi.importActual('@state/oppgave')),
    useAktivOppgaveForPeriode: vi.fn(),
}));

vi.mock('@state/graderteAndreYtelser', async () => ({
    ...(await vi.importActual('@state/graderteAndreYtelser')),
    useGraderteAndreYtelser: vi.fn(),
    useGraderteAndreYtelserForPeriode: vi.fn(),
}));
vi.mock('@state/periode', async () => {
    const faktisk = await vi.importActual<typeof import('@state/periode')>('@state/periode');
    return { ...faktisk, useActivePeriod: vi.fn(faktisk.useActivePeriod) };
});
vi.mock('@hooks/useIsReadOnlyOppgave', () => ({
    useIsReadOnlyOppgave: vi.fn(),
}));
vi.mock('@hooks/brukerrolleHooks', () => ({
    useHarSkrivetilgang: () => true,
    useHarBeslutterrolle: () => true,
    useErCoachFagkoordinatorEllerSupersaksbehandler: vi.fn(),
}));

const grunnlagQuery = vi.hoisted(() => ({
    data: undefined as ApiGrunnlagForLøpendeVilkårResponse | undefined,
}));

vi.mock('@io/rest/generated/avslagsdager/avslagsdager/avslagsdager', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@io/rest/generated/avslagsdager/avslagsdager/avslagsdager')>()),
    useGetGrunnlagForLøpendeVilkårBehandler: () => ({ data: grunnlagQuery.data, isError: false }),
}));

describe('Utbetaling', () => {
    beforeEach(() => {
        grunnlagQuery.data = undefined;
        (useAktivOppgaveForPeriode as Mock).mockImplementation((periode?: ApiBeregnetPeriode | null) =>
            periode ? enAktivOppgave({ id: '1234', vedtaksperiodeId: periode.vedtaksperiodeId }) : null,
        );
        (useErCoachFagkoordinatorEllerSupersaksbehandler as Mock).mockReturnValue(false);
        (useGraderteAndreYtelser as Mock).mockReturnValue([]);
    });

    afterEach(() => {
        vi.resetAllMocks();
    });

    it('rendrer revurderbar utbetaling', () => {
        const tidslinje = [enDag({ dato: '2020-01-01' }), enDag({ dato: '2020-01-02' }), enDag({ dato: '2020-01-03' })];
        const periode = enBeregnetPeriode({ tidslinje });
        const arbeidsgiver = enArbeidsgiver().medPerioder([periode]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);

        render(<Utbetaling person={person} periode={periode} />);

        expect(screen.getByRole('button', { name: 'Endre dagtype' })).toBeVisible();
        expect(screen.getByText('3 dager')).toBeVisible();
        expect(screen.getByText('01.01.2020')).toBeVisible();
        expect(screen.getByText('02.01.2020')).toBeVisible();
        expect(screen.getByText('03.01.2020')).toBeVisible();
        expect(screen.getAllByText('100 %')).toHaveLength(6);
        expect(screen.getAllByText('Syk')).toHaveLength(3);
    });

    it('rendrer utbetaling for forkastet periode', () => {
        const tidslinje = [enDag({ dato: '2020-01-01' })];
        const periode = enBeregnetPeriode({ tidslinje }).somErForkastet().somErTilGodkjenning();
        const arbeidsgiver = enArbeidsgiver().medPerioder([periode]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);

        render(<Utbetaling person={person} periode={periode} />);

        expect(screen.getByText('Kan ikke revurdere perioden på grunn av manglende datagrunnlag')).toBeVisible();
    });

    it('rendrer utbetaling for periode med kun AGP', () => {
        const tidslinje = [
            enDag({ dato: '2020-01-01', utbetalingsdagtype: ApiUtbetalingsdagtype.ARBEIDSGIVERPERIODEDAG }),
        ];
        const periode = enBeregnetPeriode({ tidslinje }).somErTilGodkjenning();
        const arbeidsgiver = enArbeidsgiver().medPerioder([periode]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);

        render(<Utbetaling person={person} periode={periode} />);

        expect(screen.getByRole('button', { name: 'Endre dagtype' })).toBeVisible();
    });

    it('rendrer utbetaling for periode som har vært delvis behandlet i Infotrygd', () => {
        const periodeA = enBeregnetPeriode().somErTilGodkjenning();
        const periodeB = enBeregnetPeriode().medUtbetaling(enUtbetaling({ arbeidsgiverFagsystemId: generateId() }));
        const arbeidsgiver = enArbeidsgiver().medPerioder([periodeB, periodeA]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);

        render(<Utbetaling person={person} periode={periodeA} />);

        expect(screen.getByRole('button', { name: 'Endre dagtype' })).toBeVisible();
    });

    it('rendrer utbetaling for periode som har et tidligere skjæringstidspunkt', () => {
        const periodeA = enBeregnetPeriode({ skjaeringstidspunkt: '2020-01-01' }).somErTilGodkjenning();
        const periodeB = enBeregnetPeriode({ skjaeringstidspunkt: '2020-02-01' });
        const arbeidsgiver = enArbeidsgiver().medPerioder([periodeB, periodeA]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);

        render(<Utbetaling person={person} periode={periodeA} />);

        expect(screen.getByRole('button', { name: 'Endre dagtype' })).toBeVisible();
    });

    it('rendrer utbetaling for periode som ikke kan overstyres eller revurderes', () => {
        const periodeA = enBeregnetPeriode({ inntektstype: ApiInntektstype.FLEREARBEIDSGIVERE }).somErTilGodkjenning();
        const periodeB = enBeregnetPeriode({
            inntektstype: ApiInntektstype.FLEREARBEIDSGIVERE,
            fom: '2024-01-01',
            tom: '2024-01-31',
            skjaeringstidspunkt: '2024-01-01',
        });
        const arbeidsgiverA = enArbeidsgiver().medPerioder([periodeA]);
        const arbeidsgiverB = enArbeidsgiver().medPerioder([periodeB]);
        const person = enPerson().medArbeidsgivere([arbeidsgiverA, arbeidsgiverB]);

        render(<Utbetaling person={person} periode={periodeB} />);

        expect(screen.queryByText('Overstyr dager')).not.toBeInTheDocument();
    });

    it('viser fordelingen i beslutters dagoversikt for saksbehandlere uten særskilt rolle', () => {
        (useIsReadOnlyOppgave as Mock).mockReturnValue(true);
        const tidslinje = [enDag({ dato: '2024-01-01' }), enDag({ dato: '2024-01-02' })];
        const periode = enBeregnetPeriode({ fom: '2024-01-01', tom: '2024-01-02', tidslinje }).somErTilGodkjenning();
        const arbeidsgiver = enArbeidsgiver().medPerioder([periode]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);
        (useGraderteAndreYtelserForPeriode as Mock).mockReturnValue(
            graderteAndreYtelser(arbeidsgiver.organisasjonsnummer, { FORELDREPENGER: 40 }),
        );

        render(<Utbetaling person={person} periode={periode} />);

        expect(screen.queryByRole('button', { name: /dager$/ })).not.toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'Andre ytelser' })).toBeVisible();
        expect(screen.getByText('40 %')).toBeVisible();
        expect(screen.getByText('Foreldrepenger')).toBeVisible();
    });

    it('viser en dag uten fordeling når fordelingen er fjernet', () => {
        (useIsReadOnlyOppgave as Mock).mockReturnValue(true);
        const tidslinje = [enDag({ dato: '2024-01-01' })];
        const periode = enBeregnetPeriode({ fom: '2024-01-01', tom: '2024-01-01', tidslinje }).somErTilGodkjenning();
        const arbeidsgiver = enArbeidsgiver().medPerioder([periode]);
        const person = enPerson().medArbeidsgivere([arbeidsgiver]);
        (useGraderteAndreYtelserForPeriode as Mock).mockReturnValue(
            graderteAndreYtelser(arbeidsgiver.organisasjonsnummer, {}),
        );

        render(<Utbetaling person={person} periode={periode} />);

        const kolonne = screen
            .getAllByRole('columnheader')
            .findIndex((header) => header.textContent === 'Andre ytelser');
        const rad = screen.getByRole('row', { name: /01\.01\.2024/ });
        expect(within(rad).getAllByRole('cell')[kolonne]).toHaveTextContent(/^-$/);
    });

    it('viser fordelingen for perioden i en eldre behandling', () => {
        (useIsReadOnlyOppgave as Mock).mockReturnValue(true);
        const { arbeidsgiver, person, eldrePeriode } = personMedEldreBehandling();
        (useGraderteAndreYtelserForPeriode as Mock).mockReturnValue(
            graderteAndreYtelser(arbeidsgiver.organisasjonsnummer, { OMSORGSPENGER: 20 }),
        );

        render(<Utbetaling person={person} periode={eldrePeriode} />);

        expect(useGraderteAndreYtelserForPeriode).toHaveBeenCalledWith(
            eldrePeriode,
            expect.objectContaining({ organisasjonsnummer: arbeidsgiver.organisasjonsnummer }),
        );
        expect(screen.getByText('20 %')).toBeVisible();
        expect(screen.getByText('Omsorgspenger')).toBeVisible();
    });

    it('kan ikke endre en periode avsluttet uten vedtak i en eldre behandling', () => {
        const eldrePeriode = enUberegnetPeriode({ periodetilstand: ApiPeriodetilstand.IngenUtbetaling });
        const gjeldendePeriode = enBeregnetPeriode({
            vedtaksperiodeId: eldrePeriode.vedtaksperiodeId,
        }).somErTilGodkjenning();
        const { person } = personMedBehandlinger(gjeldendePeriode, eldrePeriode);
        (useActivePeriod as Mock).mockReturnValue(eldrePeriode);

        render(<Utbetaling person={person} periode={eldrePeriode} />);

        expect(screen.getByRole('heading', { name: 'Dagoversikt' })).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Endre dagtype' })).not.toBeInTheDocument();
    });

    it('kan endre en uberegnet periode i den gjeldende behandlingen', () => {
        const eldrePeriode = enUberegnetPeriode();
        const gjeldendePeriode = enUberegnetPeriode({ vedtaksperiodeId: eldrePeriode.vedtaksperiodeId });
        const { person } = personMedBehandlinger(gjeldendePeriode, eldrePeriode);
        (useActivePeriod as Mock).mockReturnValue(gjeldendePeriode);

        render(<Utbetaling person={person} periode={gjeldendePeriode} />);

        expect(screen.getByRole('button', { name: 'Endre dagtype' })).toBeVisible();
    });

    it('viser utlandsoppholdet i en AUU før vedtaksperioden med grunnlaget til forlengelsen', () => {
        const auu = enUberegnetPeriode({
            fom: '2020-01-01',
            tom: '2020-01-16',
            tidslinje: [
                enDag({ dato: '2020-01-09', utbetalingsdagtype: ApiUtbetalingsdagtype.ARBEIDSGIVERPERIODEDAG }),
                enDag({ dato: '2020-01-10', utbetalingsdagtype: ApiUtbetalingsdagtype.ARBEIDSGIVERPERIODEDAG }),
            ],
        });
        const forlengelse = enBeregnetPeriode({
            fom: '2020-01-17',
            tom: '2020-01-31',
            grunnlagForLøpendeVilkårId: 'grunnlag-forlengelse',
        }).somErTilGodkjenning();
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [forlengelse, auu] })] }),
        ]);
        grunnlagQuery.data = {
            grunnlagForLøpendeVilkårId: 'grunnlag-forlengelse',
            periode: { fom: '2020-01-01', tom: '2020-01-31' },
            dagerMedOppgittUtlandsopphold: [{ dato: '2020-01-10', kilder: [] }],
            dagerTilVurdering: [{ dato: '2020-01-10', kilder: [], yrkesaktiviteterTilVurdering: [] }],
            vurderteDager: [],
        };
        (useActivePeriod as Mock).mockReturnValue(auu);

        render(<Utbetaling person={person} periode={auu} />);

        const rader = screen.getAllByRole('row');
        expect(within(radForDato(rader, '10.01.2020')).getByText('Utlandsopphold')).toBeVisible();
        expect(within(radForDato(rader, '09.01.2020')).queryByText('Utlandsopphold')).not.toBeInTheDocument();
    });
});

function radForDato(rader: HTMLElement[], dato: string): HTMLElement {
    const rad = rader.find((it) => within(it).queryByText(dato) !== null);
    if (!rad) throw new Error(`Fant ingen rad for ${dato}`);
    return rad;
}

function personMedEldreBehandling() {
    const tidslinje = [enDag({ dato: '2024-01-01' })];
    const eldrePeriode = enBeregnetPeriode({
        fom: '2024-01-01',
        tom: '2024-01-01',
        tidslinje,
    });
    const gjeldendePeriode = enBeregnetPeriode({
        fom: '2024-01-01',
        tom: '2024-01-01',
        tidslinje,
        vedtaksperiodeId: eldrePeriode.vedtaksperiodeId,
    }).somErTilGodkjenning();
    const { arbeidsgiver, person } = personMedBehandlinger(gjeldendePeriode, eldrePeriode);
    return { arbeidsgiver, person, eldrePeriode };
}

function personMedBehandlinger(gjeldendePeriode: ApiPeriode, eldrePeriode: ApiPeriode) {
    const arbeidsgiver = enArbeidsgiver({
        behandlinger: [enBehandling({ perioder: [gjeldendePeriode] }), enBehandling({ perioder: [eldrePeriode] })],
    });
    const person = enPerson().medArbeidsgivere([arbeidsgiver]);
    return { arbeidsgiver, person };
}

function graderteAndreYtelser(
    organisasjonsnummer: string,
    andreYtelserGrader: Record<string, number>,
): ApiGraderteAndreYtelser {
    return {
        yrkesaktivitet: ApiYrkesaktivitetstype.ARBEIDSTAKER,
        organisasjonsnummer,
        versjonsnummer: 1,
        versjonId: generateId(),
        dager: [
            {
                dato: '2024-01-01',
                andreYtelserGrader,
                sykdomsgrad: 50,
                arbeidsgrad: 10,
                sykdomsgradFørFordeling: 90,
                begrunnelse: 'En begrunnelse',
            },
        ],
        events: [],
    };
}
