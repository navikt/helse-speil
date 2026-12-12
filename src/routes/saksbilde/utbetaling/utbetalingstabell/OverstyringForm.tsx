import { ReactElement, useEffect, useRef, useState } from 'react';
import { useFormContext, useFormState } from 'react-hook-form';

import { Button, ErrorMessage, ErrorSummary, HStack, Textarea, VStack } from '@navikt/ds-react';

import { ButtonKreverSkrivetilgang } from '@components/skrivetilgang/ButtonKreverSkrivetilgang';
import { VisesIkkeIVedtakTag } from '@components/tags/VisesIkkeIVedtakTag';
import { OverstyringFormFields } from '@form-schemas/overstyringSkjema';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';

interface OverstyringFormProps {
    overstyrteDager: Map<string, Utbetalingstabelldag>;
    error?: string;
    toggleOverstyring: () => void;
    fordelerGraderteYtelser?: boolean;
}

export const OverstyringForm = ({
    overstyrteDager,
    error,
    toggleOverstyring,
    fordelerGraderteYtelser = false,
}: OverstyringFormProps): ReactElement => {
    const { register, control } = useFormContext<OverstyringFormFields>();
    const formState = useFormState({ control });
    const [oppsummering, setOppsummering] = useState('');
    const oppsummeringRef = useRef<HTMLDivElement>(null);

    const begrunnelseValidation = register('begrunnelse');

    const harFeil = !formState?.isValid;

    useEffect(() => {
        if (harFeil) oppsummeringRef.current?.focus();
    }, [harFeil]);

    const visFeilOppsummering = !formState.isValid && Object.entries(formState.errors).length > 0;

    return (
        <VStack
            marginInline="space-32"
            paddingBlock="space-32"
            width="640px"
            gap="space-32"
            style={{ width: 'auto', borderTop: '1px solid var(--ax-border-neutral)' }}
        >
            {!fordelerGraderteYtelser && (
                <VStack align="start" gap="space-8" paddingBlock="space-8">
                    <Textarea
                        id="begrunnelse"
                        label={<VisesIkkeIVedtakTag label="Begrunnelse" />}
                        value={oppsummering}
                        description={<span>Teksten vises ikke til den sykmeldte, med mindre hen ber om innsyn.</span>}
                        error={formState.errors.begrunnelse ? (formState.errors.begrunnelse.message as string) : null}
                        data-testid="overstyring-begrunnelse"
                        maxLength={2000}
                        {...begrunnelseValidation}
                        onChange={(event) => {
                            void begrunnelseValidation.onChange(event);
                            setOppsummering(event.target.value);
                        }}
                        rows={6}
                    />
                </VStack>
            )}
            {visFeilOppsummering && (
                <ErrorSummary ref={oppsummeringRef} heading="Skjemaet inneholder følgende feil:">
                    {Object.entries(formState.errors).map(([id, error], index) => {
                        return <ErrorSummary.Item key={`${id}${index}`}>{error?.message as string}</ErrorSummary.Item>;
                    })}
                </ErrorSummary>
            )}
            <HStack gap="space-8" marginBlock="space-0 space-8">
                <ButtonKreverSkrivetilgang
                    size="small"
                    variant="primary"
                    type="submit"
                    data-testid="oppdater"
                    disabled={overstyrteDager.size < 1}
                >
                    {fordelerGraderteYtelser ? 'Lagre alle endringer' : 'Lagre'}
                </ButtonKreverSkrivetilgang>
                <Button size="small" variant="tertiary" type="button" onClick={toggleOverstyring}>
                    Avbryt
                </Button>
            </HStack>
            {error && <ErrorMessage size="small">{error}</ErrorMessage>}
        </VStack>
    );
};
