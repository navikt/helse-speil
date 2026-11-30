import { BodyShort, Loader } from '@navikt/ds-react';

import { useSpleisSerialisertPersonQuery } from '@io/rest/spleis';
import { JsonVisning } from '@saksbilde/utvikler/JsonVisning';

interface SerialisertPersonProps {
    fødselsnummer: string;
}

export function SerialisertPerson({ fødselsnummer }: SerialisertPersonProps) {
    const { data, isPending, error } = useSpleisSerialisertPersonQuery(fødselsnummer);

    if (isPending) return <Loader size="small" title="Henter person-JSON fra Spleis" />;
    if (error) return <BodyShort>Kunne ikke hente person-JSON fra Spleis: {error.message}</BodyShort>;
    return <JsonVisning data={data} />;
}
