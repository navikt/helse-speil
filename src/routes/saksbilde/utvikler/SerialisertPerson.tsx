import { BodyShort, Box, CopyButton, Loader, VStack } from '@navikt/ds-react';

import { useSpleisSerialisertPersonQuery } from '@io/rest/spleis';

interface SerialisertPersonProps {
    fødselsnummer: string;
}

// Personene kan være store, så vi viser ren tekst i stedet for JsonVisning, som rendrer hver node som et eget element
export function SerialisertPerson({ fødselsnummer }: SerialisertPersonProps) {
    const { data, isPending, error } = useSpleisSerialisertPersonQuery(fødselsnummer);

    if (isPending) return <Loader size="small" title="Henter person-JSON fra Spleis" />;
    if (error) return <BodyShort>Kunne ikke hente person-JSON fra Spleis: {error.message}</BodyShort>;

    const json = JSON.stringify(data, null, 2);
    return (
        <VStack gap="space-8" align="start">
            <CopyButton size="small" copyText={json} text="Kopier JSON" />
            <Box
                as="pre"
                background="neutral-soft"
                padding="space-12"
                borderRadius="8"
                className="w-full overflow-auto font-mono text-base"
            >
                {json}
            </Box>
        </VStack>
    );
}
