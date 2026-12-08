import React, { ReactElement } from 'react';

import { Alert, Box, HStack, Heading, HelpText } from '@navikt/ds-react';

import { ErrorBoundary } from '@components/ErrorBoundary';
import { Inntektsforholdnavn } from '@components/Inntektsforholdnavn';
import { useActivePeriodHasLatestSkjæringstidspunkt } from '@hooks/revurdering';
import { useIsReadOnlyOppgave } from '@hooks/useIsReadOnlyOppgave';
import { ApiBeregnetPeriode, ApiSaksbildePerson, ApiUberegnetPeriode } from '@io/rest/generated/spesialist.schemas';
import { useGraderteAndreYtelserForPeriode } from '@state/graderteAndreYtelser';
import { useGrunnlagForLøpendeVilkårForDagoversikt } from '@state/grunnlagForLøpendeVilkår';
import {
    Inntektsforhold,
    tilReferanse,
    useAktivtInntektsforhold,
    useDagoverstyringer,
    useErAktivPeriodeLikEllerFørPeriodeTilGodkjenning,
    useSerPåTidligereBehandling,
} from '@state/inntektsforhold/inntektsforhold';
import { useAktivOppgaveForPeriode } from '@state/oppgave';
import { useActivePeriod } from '@state/periode';
import { isInCurrentGeneration } from '@state/selectors/period';
import { useHarBeslutteroppgaveForSkjæringstidspunkt, useTotrinnsvurderingForPeriode } from '@state/totrinnsvurdering';
import { DateString } from '@typer/shared';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';
import { kanOverstyreRevurdering, kanOverstyres, kanRevurderes } from '@utils/overstyring';
import { isBeregnetPeriode, isPerson, isUberegnetPeriode } from '@utils/typeguards';

import { OverstyrbarUtbetaling } from './OverstyrbarUtbetaling';
import { Utbetalingstabell } from './utbetalingstabell/Utbetalingstabell';
import { useTabelldagerMap } from './utbetalingstabell/useTabelldagerMap';

const useIsInCurrentBehandling = (person: ApiSaksbildePerson): boolean => {
    const period = useActivePeriod(person);
    const inntektsforhold = useAktivtInntektsforhold(person);

    if (!period || !inntektsforhold) {
        return false;
    }

    return isInCurrentGeneration(period, inntektsforhold);
};

interface ReadonlyUtbetalingProps {
    fom: DateString;
    tom: DateString;
    dager: Map<string, Utbetalingstabelldag>;
    person: ApiSaksbildePerson;
    inntektsforhold: Inntektsforhold;
    periode: ApiBeregnetPeriode | ApiUberegnetPeriode;
}

const ReadonlyUtbetaling = ({
    fom,
    tom,
    dager,
    person,
    inntektsforhold,
    periode,
}: ReadonlyUtbetalingProps): ReactElement => {
    const hasLatestSkjæringstidspunkt = useActivePeriodHasLatestSkjæringstidspunkt(person);
    const periodeErISisteBehandling = useIsInCurrentBehandling(person);
    const erAktivPeriodeLikEllerFørPeriodeTilGodkjenning = useErAktivPeriodeLikEllerFørPeriodeTilGodkjenning(person);
    const graderteAndreYtelser = useGraderteAndreYtelserForPeriode(periode, inntektsforhold);
    const inntektsforholdReferanse = tilReferanse(inntektsforhold);

    const harTidligereSkjæringstidspunktOgISisteBehandling = !hasLatestSkjæringstidspunkt && periodeErISisteBehandling;

    return (
        <Box paddingBlock="space-32 space-64" paddingInline="space-24" position="relative">
            <HStack align="center" gap="space-8">
                <Heading size="xsmall" level="1">
                    Dagoversikt
                </Heading>
                <Inntektsforholdnavn
                    inntektsforholdReferanse={inntektsforholdReferanse}
                    weight="semibold"
                    size="medium"
                />
                {!(hasLatestSkjæringstidspunkt || erAktivPeriodeLikEllerFørPeriodeTilGodkjenning) && (
                    <HelpText>
                        {harTidligereSkjæringstidspunktOgISisteBehandling
                            ? 'Det er ikke mulig å gjøre endringer i denne perioden'
                            : 'Perioden kan ikke overstyres fordi det finnes en oppgave på en tidligere periode'}
                    </HelpText>
                )}
            </HStack>
            <Box paddingBlock="space-32 space-0" data-testid="utbetaling">
                <Utbetalingstabell
                    fom={fom}
                    tom={tom}
                    dager={dager}
                    person={person}
                    erSelvstendigNæring={inntektsforholdReferanse.type === 'Selvstendig Næring'}
                    graderteAndreYtelser={graderteAndreYtelser}
                />
            </Box>
        </Box>
    );
};

interface UtbetalingBeregnetPeriodeProps {
    period: ApiBeregnetPeriode;
    person: ApiSaksbildePerson;
    inntektsforhold: Inntektsforhold;
}

const UtbetalingBeregnetPeriode = ({
    period,
    person,
    inntektsforhold,
}: UtbetalingBeregnetPeriodeProps): ReactElement => {
    const harAktivOppgave = useAktivOppgaveForPeriode(period) !== null;
    const erBeslutteroppgave = useTotrinnsvurderingForPeriode(period)?.erBeslutteroppgave ?? false;
    const overstyringIsEnabled = kanOverstyres(period, { harAktivOppgave, erBeslutteroppgave });
    const revurderingIsEnabled = kanRevurderes(person, period, erBeslutteroppgave);
    const overstyrRevurderingIsEnabled = kanOverstyreRevurdering(person, period, erBeslutteroppgave);
    const dagoverstyringer = useDagoverstyringer(period.fom, period.tom, inntektsforhold);
    const readOnly = useIsReadOnlyOppgave(person);
    const erAktivPeriodeLikEllerFørPeriodeTilGodkjenning = useErAktivPeriodeLikEllerFørPeriodeTilGodkjenning(person);
    const { grunnlag: grunnlagForLøpendeVilkår } = useGrunnlagForLøpendeVilkårForDagoversikt(person, period);

    const dager: Map<string, Utbetalingstabelldag> = useTabelldagerMap({
        tidslinje: period.tidslinje,
        gjenståendeDager: period.gjenstaendeSykedager,
        overstyringer: dagoverstyringer,
        maksdato: period.maksdato,
        grunnlagForLøpendeVilkår,
        arbeidsgiverperiode: period.arbeidsgiverperiode,
        ventetid: period.ventetid,
    });

    const kanEndres = overstyringIsEnabled.value || revurderingIsEnabled.value || overstyrRevurderingIsEnabled.value;

    return kanEndres && !readOnly && erAktivPeriodeLikEllerFørPeriodeTilGodkjenning ? (
        <OverstyrbarUtbetaling person={person} inntektsforhold={inntektsforhold} dager={dager} periode={period} />
    ) : (
        <ReadonlyUtbetaling
            fom={period.fom}
            tom={period.tom}
            dager={dager}
            person={person}
            inntektsforhold={inntektsforhold}
            periode={period}
        />
    );
};

const UtbetalingBeregnetPeriodeMemoized = React.memo(UtbetalingBeregnetPeriode);

interface UtbetalingUberegnetPeriodeProps {
    person: ApiSaksbildePerson;
    periode: ApiUberegnetPeriode;
    inntektsforhold: Inntektsforhold;
}

const UtbetalingUberegnetPeriode = ({
    person,
    periode,
    inntektsforhold,
}: UtbetalingUberegnetPeriodeProps): ReactElement | null => {
    const dagoverstyringer = useDagoverstyringer(periode.fom, periode.tom, inntektsforhold);
    const { grunnlag: grunnlagForLøpendeVilkår } = useGrunnlagForLøpendeVilkårForDagoversikt(person, periode);
    const dager: Map<string, Utbetalingstabelldag> = useTabelldagerMap({
        tidslinje: periode.tidslinje,
        overstyringer: dagoverstyringer,
        grunnlagForLøpendeVilkår,
        arbeidsgiverperiode: periode.arbeidsgiverperiode,
        ventetid: periode.ventetid,
    });
    const skjæringstidspunktHarPeriodeTilBeslutter = useHarBeslutteroppgaveForSkjæringstidspunkt(
        periode.skjaeringstidspunkt,
    );
    const serPåTidligereBehandling = useSerPåTidligereBehandling(person);
    if (!person) return null;

    return !skjæringstidspunktHarPeriodeTilBeslutter && !serPåTidligereBehandling ? (
        <OverstyrbarUtbetaling person={person} inntektsforhold={inntektsforhold} dager={dager} periode={periode} />
    ) : (
        <ReadonlyUtbetaling
            fom={periode.fom}
            tom={periode.tom}
            dager={dager}
            person={person}
            inntektsforhold={inntektsforhold}
            periode={periode}
        />
    );
};

type UtbetalingProps = {
    person: ApiSaksbildePerson;
    periode: ApiBeregnetPeriode | ApiUberegnetPeriode;
};

const UtbetalingContainer = ({ person, periode }: UtbetalingProps): ReactElement | null => {
    const inntektsforhold = useAktivtInntektsforhold(person);

    if (!isPerson(person) || !inntektsforhold) {
        return null;
    }

    if (isBeregnetPeriode(periode)) {
        return <UtbetalingBeregnetPeriodeMemoized period={periode} person={person} inntektsforhold={inntektsforhold} />;
    } else if (isUberegnetPeriode(periode)) {
        return <UtbetalingUberegnetPeriode person={person} periode={periode} inntektsforhold={inntektsforhold} />;
    } else {
        return null;
    }
};

const UtbetalingError = (): ReactElement => (
    <Alert variant="error" size="small">
        Noe gikk galt. Kan ikke vise utbetaling for denne perioden.
    </Alert>
);

export const Utbetaling = ({ person, periode }: UtbetalingProps): ReactElement => (
    <ErrorBoundary fallback={<UtbetalingError />}>
        <UtbetalingContainer person={person} periode={periode} />
    </ErrorBoundary>
);
