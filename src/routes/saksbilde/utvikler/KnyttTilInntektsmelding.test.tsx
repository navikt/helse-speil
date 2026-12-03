import { ApiHendelse, ApiHendelsetype, ApiInntektsmeldingType } from '@io/rest/generated/spesialist.schemas';
import { SpleisVedtaksperiode } from '@io/rest/spleis';
import { render, screen } from '@test-utils';
import userEvent from '@testing-library/user-event';

import { fetchMock, jsonResponse } from '../../../../vitest.setup';
import { Handlinger } from './Handlinger';
import { KnyttTilInntektsmelding } from './KnyttTilInntektsmelding';

const vedtaksperiode: SpleisVedtaksperiode = {
    organisasjonsnummer: '987654321',
    yrkesaktivitetstype: 'ARBEIDSTAKER',
    id: 'en-vedtaksperiode-id',
    tilstand: 'AVVENTER_INNTEKTSMELDING',
    skjæringstidspunkt: '2026-01-01',
    fom: '2026-01-01',
    tom: '2026-01-31',
    sykmeldingFom: '2026-01-01',
    sykmeldingTom: '2026-01-31',
    opprettet: '2026-02-01T10:00:00',
    oppdatert: '2026-02-01T12:00:00',
    vilkårsgrunnlag: null,
};

const inntektsmeldinger: ApiHendelse[] = [
    {
        id: 'nyeste-inntektsmelding',
        hendelsetype: ApiHendelsetype.INNTEKTSMELDING,
        mottattDato: '2026-02-02T12:00:00',
        beregnetInntekt: 35000,
        type: ApiInntektsmeldingType.ApiInntektsmelding,
    },
    {
        id: 'valgt-inntektsmelding',
        hendelsetype: ApiHendelsetype.INNTEKTSMELDING,
        mottattDato: '2026-02-01T12:00:00',
        beregnetInntekt: 30000,
        type: ApiInntektsmeldingType.ApiInntektsmelding,
    },
];

const fødselsnummer = '12345678910';

describe('KnyttTilInntektsmelding', () => {
    beforeEach(() => {
        fetchMock.mockImplementation((input) =>
            Promise.resolve(
                String(input).startsWith('/api/spleis/hendelse-json/')
                    ? jsonResponse({ inntektsdato: '2026-01-01' })
                    : jsonResponse({
                          meldinger: [
                              { id: 'en-melding-id', tidspunkt: '2026-10-09T12:00:00', melding: {}, metadata: {} },
                          ],
                      }),
            ),
        );
    });

    it('viser inntektsdato fra den lagrede inntektsmeldingen', async () => {
        render(
            <KnyttTilInntektsmelding
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                hendelser={inntektsmeldinger}
            />,
        );

        expect(
            await screen.findByRole('radio', { name: /Inntektsdato: 01\.01\.2026.*valgt-inntektsmelding/ }),
        ).toBeInTheDocument();
    });

    it('sender valgt meldingsreferanse uten arbeidsgivernummer i meldingen', async () => {
        render(
            <KnyttTilInntektsmelding
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                hendelser={inntektsmeldinger}
            />,
        );

        await userEvent.click(screen.getByRole('radio', { name: /Meldingsreferanse: valgt-inntektsmelding/ }));
        await userEvent.type(screen.getByLabelText('Begrunnelse'), 'Knytter riktig inntektsmelding til perioden');
        await userEvent.click(screen.getByRole('button', { name: 'Knytt til inntektsmelding' }));

        expect(await screen.findByText('Inntektsmelding knyttet')).toBeInTheDocument();

        const [request] = sendteMeldinger();
        const body = request?.body as URLSearchParams;
        expect(JSON.parse(body.get('json')!)).toEqual({
            json: {
                '@event_name': 'inntektsopplysninger_fra_lagret_inntektsmelding',
                fødselsnummer,
                organisasjonsnummer: '987654321',
                yrkesaktivitetstype: 'ARBEIDSTAKER',
                vedtaksperiodeId: 'en-vedtaksperiode-id',
                inntektsmeldingMeldingsreferanseId: 'valgt-inntektsmelding',
            },
        });
    });

    it('viser beskjed og ingen knapp når perioden ikke har inntektsmeldinger', async () => {
        render(
            <KnyttTilInntektsmelding vedtaksperiode={vedtaksperiode} fødselsnummer={fødselsnummer} hendelser={[]} />,
        );

        expect(await screen.findByText('Fant ingen inntektsmeldinger i hendelsene for perioden')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Knytt til inntektsmelding' })).not.toBeInTheDocument();
    });

    it('viser valget bare når perioden venter på inntektsmelding', () => {
        const { rerender } = render(
            <Handlinger
                vedtaksperiode={{ ...vedtaksperiode, tilstand: 'AVVENTER_GODKJENNING' }}
                fødselsnummer={fødselsnummer}
                hendelser={inntektsmeldinger}
            />,
        );

        expect(screen.queryByRole('option', { name: 'Knytt til inntektsmelding' })).not.toBeInTheDocument();

        rerender(
            <Handlinger vedtaksperiode={vedtaksperiode} fødselsnummer={fødselsnummer} hendelser={inntektsmeldinger} />,
        );

        expect(screen.getByRole('option', { name: 'Knytt til inntektsmelding' })).toBeInTheDocument();
    });
});

function sendteMeldinger() {
    return fetchMock.mock.calls.filter(([input]) => String(input) === '/api/spout/melding').map(([, init]) => init!);
}
