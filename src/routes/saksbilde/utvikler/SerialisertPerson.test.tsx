import { render, screen } from '@test-utils';

import { fetchMock, jsonBody, jsonResponse } from '../../../../vitest.setup';
import { SerialisertPerson } from './SerialisertPerson';

const fødselsnummer = '12029212345';

describe('SerialisertPerson', () => {
    it('henter personen slik den er lagret i Spleis og viser den som JSON', async () => {
        fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ fødselsnummer, fødselsdato: '1992-02-12' })));

        render(<SerialisertPerson fødselsnummer={fødselsnummer} />);

        expect(await screen.findByText(/"fødselsdato": "1992-02-12"/)).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledWith(
            '/api/spleis/serialisert-person',
            expect.objectContaining({ method: 'POST', body: jsonBody({ fødselsnummer }) }),
        );
    });

    it('viser en feilmelding når personen ikke kan hentes', async () => {
        fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ title: 'Fant ikke person' }, 404)));

        render(<SerialisertPerson fødselsnummer={fødselsnummer} />);

        expect(await screen.findByText(/Kunne ikke hente person-JSON fra Spleis/)).toBeInTheDocument();
    });
});
