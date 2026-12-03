import mockRouter from 'next-router-mock';
import { Mock } from 'vitest';

import { ApiBeregnetPeriode, ApiPeriodetilstand, ApiUberegnetPeriode } from '@io/rest/generated/spesialist.schemas';
import { SaksbildeDropdownMenu } from '@saksbilde/saksbildeMenu/dropdown/SaksbildeDropdownMenu';
import { useFetchPersonQuery } from '@state/person';
import { useHarBeslutteroppgaveForSkjæringstidspunkt } from '@state/totrinnsvurdering';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { render, screen } from '@test-utils';
import userEvent from '@testing-library/user-event';

vi.mock('@state/person');
vi.mock('@state/totrinnsvurdering', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/totrinnsvurdering')>()),
    useHarBeslutteroppgaveForSkjæringstidspunkt: vi.fn(),
}));

const personPseudoId = 'person-a';

describe('SaksbildeDropdownMenu', () => {
    beforeEach(() => {
        harBeslutteroppgavePå(null);
    });

    it('viser Annuller når Spleis sier at perioden kan annulleres', async () => {
        await åpneMenyFor(enBeregnetPeriode({ kanAnnulleres: true }));

        expect(screen.getByRole('menuitem', { name: 'Annuller' })).toBeInTheDocument();
    });

    it('viser ikke Annuller når Spleis sier at perioden ikke kan annulleres, selv om den er utbetalt', async () => {
        await åpneMenyFor(enBeregnetPeriode({ kanAnnulleres: false, periodetilstand: ApiPeriodetilstand.Utbetalt }));

        expect(screen.queryByRole('menuitem', { name: 'Annuller' })).not.toBeInTheDocument();
    });

    it('viser Annuller for en periode til revurdering når Spleis sier at den kan annulleres', async () => {
        await åpneMenyFor(enBeregnetPeriode({ kanAnnulleres: true }).somErTilRevurdering());

        expect(screen.getByRole('menuitem', { name: 'Annuller' })).toBeInTheDocument();
    });

    it('viser ikke Annuller når det finnes en beslutteroppgave på samme skjæringstidspunkt', async () => {
        harBeslutteroppgavePå('2020-01-01');

        await åpneMenyFor(enBeregnetPeriode({ kanAnnulleres: true, skjaeringstidspunkt: '2020-01-01' }));

        expect(screen.queryByRole('menuitem', { name: 'Annuller' })).not.toBeInTheDocument();
    });

    it('viser Annuller når beslutteroppgaven gjelder et annet skjæringstidspunkt', async () => {
        harBeslutteroppgavePå('2021-01-01');

        await åpneMenyFor(enBeregnetPeriode({ kanAnnulleres: true, skjaeringstidspunkt: '2020-01-01' }));

        expect(screen.getByRole('menuitem', { name: 'Annuller' })).toBeInTheDocument();
    });

    it('viser ikke Annuller for en uberegnet periode', async () => {
        await åpneMenyFor(enUberegnetPeriode());

        expect(screen.queryByRole('menuitem', { name: 'Annuller' })).not.toBeInTheDocument();
    });
});

function harBeslutteroppgavePå(skjæringstidspunkt: string | null) {
    (useHarBeslutteroppgaveForSkjæringstidspunkt as Mock).mockImplementation(
        (periodensSkjæringstidspunkt: string) => periodensSkjæringstidspunkt === skjæringstidspunkt,
    );
}

async function åpneMenyFor(periode: ApiBeregnetPeriode | ApiUberegnetPeriode) {
    const person = enPerson({
        arbeidsgivere: [enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [periode] })], ghostPerioder: [] })],
    });
    (useFetchPersonQuery as Mock).mockReturnValue({ loading: false, data: person, refetch: vi.fn() });
    mockRouter.setCurrentUrl(
        `/person/${personPseudoId}/periode/${periode.vedtaksperiodeId}/behandling/${periode.behandlingId}`,
    );

    render(<SaksbildeDropdownMenu person={person} activePeriod={periode} />);
    await userEvent.click(screen.getByRole('button', { name: 'Meny' }));
    await screen.findByRole('menuitem', { name: 'Stans automatisk behandling' });
}
