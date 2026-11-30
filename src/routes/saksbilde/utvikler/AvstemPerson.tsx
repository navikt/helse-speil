import { SpleisVedtaksperiode } from '@io/rest/spleis';
import { SpoutHandling } from '@saksbilde/utvikler/SpoutHandling';

interface AvstemPersonProps {
    vedtaksperiode: SpleisVedtaksperiode;
    fødselsnummer: string;
}

const lagPersonAvstemming = (fødselsnummer: string) => ({
    '@event_name': 'person_avstemming',
    fødselsnummer,
});

export const AvstemPerson = ({ vedtaksperiode, fødselsnummer }: AvstemPersonProps) => (
    <SpoutHandling
        tittel="Avstem person"
        beskrivelse="Sender en person_avstemming for personen via Spout. Meldingen markeres med deg som avsender og auditlogges med begrunnelsen."
        knappetekst="Avstem person"
        kvitteringstittel="Personavstemming sendt"
        feiltittel="Kunne ikke sende personavstemming"
        melding={lagPersonAvstemming(fødselsnummer)}
        vedtaksperiodeId={vedtaksperiode.id}
        fødselsnummer={fødselsnummer}
    />
);
