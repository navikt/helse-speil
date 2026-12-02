import { SpleisVedtaksperiode } from '@io/rest/spleis';
import { render, screen } from '@test-utils';
import userEvent from '@testing-library/user-event';

import { fetchMock, jsonResponse } from '../../../../vitest.setup';
import { AvstemPerson } from './AvstemPerson';

const vedtaksperiode: SpleisVedtaksperiode = {
    organisasjonsnummer: '987654321',
    yrkesaktivitetstype: 'ARBEIDSTAKER',
    id: 'en-vedtaksperiode-id',
    tilstand: 'AVVENTER_GODKJENNING',
    skjæringstidspunkt: '2026-01-01',
    fom: '2026-01-01',
    tom: '2026-01-31',
    sykmeldingFom: '2026-01-01',
    sykmeldingTom: '2026-01-31',
    opprettet: '2026-02-01T10:00:00',
    oppdatert: '2026-02-01T12:00:00',
    vilkårsgrunnlag: null,
};

const fødselsnummer = '12345678910';

const sendteMeldinger = () =>
    fetchMock.mock.calls.filter(([input]) => String(input) === '/api/spout/melding').map(([, init]) => init!);

describe('AvstemPerson', () => {
    beforeEach(() => {
        fetchMock.mockImplementation(() =>
            Promise.resolve(
                jsonResponse({
                    meldinger: [{ id: 'en-melding-id', tidspunkt: '2026-10-09T12:00:00', melding: {}, metadata: {} }],
                }),
            ),
        );
    });

    it('sender ikke personavstemming når begrunnelsen er for kort', async () => {
        render(<AvstemPerson vedtaksperiode={vedtaksperiode} fødselsnummer={fødselsnummer} />);

        await userEvent.type(screen.getByLabelText('Begrunnelse'), 'for kort');
        await userEvent.click(screen.getByRole('button', { name: 'Avstem person' }));

        expect(await screen.findByText('Begrunnelsen må være minst 15 tegn')).toBeInTheDocument();
        expect(sendteMeldinger()).toHaveLength(0);
    });

    it('sender person_avstemming for personen til spout', async () => {
        render(<AvstemPerson vedtaksperiode={vedtaksperiode} fødselsnummer={fødselsnummer} />);

        await userEvent.type(screen.getByLabelText('Begrunnelse'), 'Backfill av rettighetskategorier');
        await userEvent.click(screen.getByRole('button', { name: 'Avstem person' }));

        expect(await screen.findByText('Personavstemming sendt')).toBeInTheDocument();

        const [request] = sendteMeldinger();
        const body = request?.body as URLSearchParams;
        expect(body.get('begrunnelse')).toBe('Backfill av rettighetskategorier');
        expect(JSON.parse(body.get('json')!)).toEqual({
            json: {
                '@event_name': 'person_avstemming',
                fødselsnummer,
            },
        });
    });
});
