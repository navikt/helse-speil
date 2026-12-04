import { SpleisInntektsmelding, SpleisVedtaksperiode } from '@io/rest/spleis';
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

const inntektsmeldinger: SpleisInntektsmelding[] = [
    {
        meldingsreferanseId: 'nyeste-inntektsmelding',
        mottattDato: '2026-02-02T12:00:00',
        førsteFraværsdag: null,
        arbeidsgiverperioder: [],
        inntektsdato: null,
        beregnetInntekt: 35000,
    },
    {
        meldingsreferanseId: 'valgt-inntektsmelding',
        mottattDato: '2026-02-01T12:00:00',
        førsteFraværsdag: '2026-01-01',
        arbeidsgiverperioder: [{ fom: '2026-01-01', tom: '2026-01-16' }],
        inntektsdato: '2026-01-01',
        beregnetInntekt: 30000,
    },
];

const fødselsnummer = '12345678910';
const personPseudoId = '0e4ec8b1-8fad-4003-b4a4-69d90be4eee0';

describe('KnyttTilInntektsmelding', () => {
    beforeEach(() => {
        svarMed(inntektsmeldinger);
    });

    it('henter inntektsmeldingene som overlapper perioden hos samme arbeidsgiver', async () => {
        render(
            <KnyttTilInntektsmelding
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                personPseudoId={personPseudoId}
            />,
        );

        expect(
            await screen.findByRole('radio', {
                name: /Første fraværsdag: 01\.01\.2026 · Arbeidsgiverperiode: 01\.01\.2026–16\.01\.2026 · Inntektsdato: 01\.01\.2026.*valgt-inntektsmelding/,
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('radio', { name: /Arbeidsgiverperiode: ikke oppgitt.*nyeste-inntektsmelding/ }),
        ).toBeChecked();

        const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://localhost');
        expect(url.pathname).toBe(`/api/spleis/personer/${personPseudoId}/inntektsmeldinger`);
        expect(Object.fromEntries(url.searchParams)).toEqual({
            fom: '2026-01-01',
            tom: '2026-01-31',
            organisasjonsnummer: '987654321',
        });
    });

    it('sender valgt meldingsreferanse uten arbeidsgivernummer i meldingen', async () => {
        render(
            <KnyttTilInntektsmelding
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                personPseudoId={personPseudoId}
            />,
        );

        await userEvent.click(await screen.findByRole('radio', { name: /Meldingsreferanse: valgt-inntektsmelding/ }));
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

    it('viser beskjed og ingen knapp når ingen inntektsmeldinger overlapper perioden', async () => {
        svarMed([]);
        render(
            <KnyttTilInntektsmelding
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                personPseudoId={personPseudoId}
            />,
        );

        expect(await screen.findByText('Fant ingen inntektsmeldinger som overlapper perioden')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Knytt til inntektsmelding' })).not.toBeInTheDocument();
    });

    it('viser valget bare når perioden venter på inntektsmelding', () => {
        const { rerender } = render(
            <Handlinger
                vedtaksperiode={{ ...vedtaksperiode, tilstand: 'AVVENTER_GODKJENNING' }}
                fødselsnummer={fødselsnummer}
                personPseudoId={personPseudoId}
            />,
        );

        expect(screen.queryByRole('option', { name: 'Knytt til inntektsmelding' })).not.toBeInTheDocument();

        rerender(
            <Handlinger
                vedtaksperiode={vedtaksperiode}
                fødselsnummer={fødselsnummer}
                personPseudoId={personPseudoId}
            />,
        );

        expect(screen.getByRole('option', { name: 'Knytt til inntektsmelding' })).toBeInTheDocument();
    });
});

function svarMed(svar: SpleisInntektsmelding[]) {
    fetchMock.mockImplementation((input) =>
        Promise.resolve(
            String(input).startsWith('/api/spleis/personer/')
                ? jsonResponse(svar)
                : jsonResponse({
                      meldinger: [{ id: 'en-melding-id', tidspunkt: '2026-10-09T12:00:00', melding: {}, metadata: {} }],
                  }),
        ),
    );
}

function sendteMeldinger() {
    return fetchMock.mock.calls.filter(([input]) => String(input) === '/api/spout/melding').map(([, init]) => init!);
}
