import dayjs from 'dayjs';
import { atom, useAtom } from 'jotai';
import { useRouter } from 'next/navigation';
import React, { ReactElement, useState } from 'react';

import { BodyShort, Box, HStack, Loader } from '@navikt/ds-react';

import { useErBeslutteroppgaveOgHarTilgang } from '@hooks/useErBeslutteroppgaveOgHarTilgang';
import { useIsReadOnlyOppgave } from '@hooks/useIsReadOnlyOppgave';
import { harUvurderteVarslerPåEllerFør } from '@hooks/uvurderteVarsler';
import { ApiBeregnetPeriode, ApiPeriodetilstand, ApiSaksbildePerson } from '@io/rest/generated/spesialist.schemas';
import { usePersonStore } from '@state/contexts/personStore';
import { useGrunnlagForLøpendeVilkår } from '@state/grunnlagForLøpendeVilkår';
import { InntektsforholdReferanse, finnAlleInntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { useAktivOppgaveForPeriode } from '@state/oppgave';
import { useInntektOgRefusjon } from '@state/overstyring';
import { isGodkjent, isRevurdering } from '@state/selectors/utbetaling';
import { useTotrinnsvurderingForPeriode } from '@state/totrinnsvurdering';
import { useVisningenOppdateresValue } from '@state/visningenOppdateres';
import { ISO_DATOFORMAT } from '@utils/date';
import { getPeriodState } from '@utils/mapping';
import { grunnlagForLøpendeVilkårFeiletTekst, harDagerTilVurderingTilOgMed } from '@utils/oppholdskrav';
import { isBeregnetPeriode } from '@utils/typeguards';

import { IndividuellBegrunnelse } from '../individuellBegrunnelse/IndividuellBegrunnelse';
import { useKreverIndividuellBegrunnelse } from '../individuellBegrunnelse/useKreverIndividuellBegrunnelse';
import { AvvisningButton } from './AvvisningButton';
import { GodkjenningButton } from './GodkjenningButton';
import { ReturButton } from './ReturButton';
import { SendTilGodkjenningButton } from './SendTilGodkjenningButton';

import styles from './Utbetaling.module.css';

interface UtbetalingProps {
    period: ApiBeregnetPeriode;
    person: ApiSaksbildePerson;
    inntektsforholdReferanse: InntektsforholdReferanse;
}

const vedtaksbegrunnelseAtom = atom<string>('initalValue');

export const Utbetaling = ({ period, person, inntektsforholdReferanse }: UtbetalingProps): ReactElement | null => {
    const [godkjentPeriode, setGodkjentPeriode] = useState<string | undefined>();
    const lagretVedtakBegrunnelseTekst =
        period.vedtakBegrunnelser[0] != undefined ? (period.vedtakBegrunnelser[0].begrunnelse as string) : '';
    const [vedtakBegrunnelseTekst, setVedtakBegrunnelseTekst] = useAtom(vedtaksbegrunnelseAtom, {
        store: usePersonStore(),
    });

    const rensetVedtakBegrunnelseTekst =
        vedtakBegrunnelseTekst !== 'initalValue' ? vedtakBegrunnelseTekst : lagretVedtakBegrunnelseTekst;
    const lokaleInntektoverstyringer = useInntektOgRefusjon();
    const ventEllerHopp = useOnGodkjenn(period, person);
    const router = useRouter();
    const erBeslutteroppgaveOgHarTilgang = useErBeslutteroppgaveOgHarTilgang(person);
    const harUvurderteVarslerPåUtbetaling = harUvurderteVarslerPåEllerFør(period, finnAlleInntektsforhold(person));
    const grunnlagForLøpendeVilkår = useGrunnlagForLøpendeVilkår(period);
    const visningenOppdateres = useVisningenOppdateresValue();

    const onGodkjennUtbetaling = () => {
        setGodkjentPeriode(period.vedtaksperiodeId);
        ventEllerHopp();
    };
    const onSendTilGodkjenning = () => {
        setGodkjentPeriode(period.vedtaksperiodeId);
        router.push('/');
    };
    const onAvvisUtbetaling = useOnAvvis();
    const erReadOnly = useIsReadOnlyOppgave(person);

    const prevPeriodRef = React.useRef(period.vedtaksperiodeId);
    const oppgave = useAktivOppgaveForPeriode(period);
    const totrinnsvurdering = useTotrinnsvurderingForPeriode(period);
    const kreverIndividuellBegrunnelse = useKreverIndividuellBegrunnelse(period, person);
    const manglerIndividuellBegrunnelse = kreverIndividuellBegrunnelse && rensetVedtakBegrunnelseTekst.trim() === '';

    if (!oppgave || !['tilGodkjenning', 'revurderes'].includes(getPeriodState(period))) return null;

    if (prevPeriodRef.current !== period.vedtaksperiodeId) {
        prevPeriodRef.current = period.vedtaksperiodeId;
        if (godkjentPeriode !== undefined) {
            setGodkjentPeriode(undefined);
        }
    }

    const periodeEndret =
        godkjentPeriode !== undefined &&
        (godkjentPeriode !== period.vedtaksperiodeId || period.periodetilstand !== ApiPeriodetilstand.TilGodkjenning);

    const periodenErSendt = godkjentPeriode === period.vedtaksperiodeId && !periodeEndret;

    const isRevurdering = period.utbetaling.type === 'REVURDERING';
    const harArbeidsgiverutbetaling = period.utbetaling.arbeidsgiverNettoBelop !== 0;
    const harBrukerutbetaling = period.utbetaling.personNettoBelop !== 0;
    const skalSendesTilTotrinnsvurdering = totrinnsvurdering !== null && !totrinnsvurdering.erBeslutteroppgave;
    const manglerVurderingAvOppholdskrav = harDagerTilVurderingTilOgMed(grunnlagForLøpendeVilkår.grunnlag, period.tom);
    // Spesialist nekter godkjenning når grunnlaget ikke kan hentes, så Speil sperrer til det er hentet
    const oppholdskravErUkjent = grunnlagForLøpendeVilkår.henter || grunnlagForLøpendeVilkår.feilet;
    const godkjenningErSperret =
        visningenOppdateres ||
        periodenErSendt ||
        harUvurderteVarslerPåUtbetaling ||
        manglerVurderingAvOppholdskrav ||
        oppholdskravErUkjent ||
        lokaleInntektoverstyringer.aktørId !== null ||
        manglerIndividuellBegrunnelse;

    return (
        <Box>
            <IndividuellBegrunnelse
                defaultÅpen={rensetVedtakBegrunnelseTekst !== ''}
                påkrevd={kreverIndividuellBegrunnelse}
                vedtakBegrunnelseTekst={rensetVedtakBegrunnelseTekst}
                setVedtakBegrunnelseTekst={setVedtakBegrunnelseTekst}
                periode={period}
                person={person}
            />
            {!erReadOnly && (
                <HStack gap="space-16">
                    {skalSendesTilTotrinnsvurdering && (
                        <SendTilGodkjenningButton
                            size="small"
                            utbetaling={period.utbetaling}
                            inntektsforholdReferanse={inntektsforholdReferanse}
                            oppgavereferanse={oppgave.id}
                            disabled={godkjenningErSperret}
                            onSuccess={onSendTilGodkjenning}
                            vedtakBegrunnelseTekst={rensetVedtakBegrunnelseTekst}
                        >
                            Send til godkjenning
                        </SendTilGodkjenningButton>
                    )}
                    {!skalSendesTilTotrinnsvurdering && (
                        <>
                            {erBeslutteroppgaveOgHarTilgang && (
                                <GodkjenningButton
                                    size="small"
                                    behandlingId={period.behandlingId}
                                    utbetaling={period.utbetaling}
                                    inntektsforholdReferanse={inntektsforholdReferanse}
                                    disabled={godkjenningErSperret}
                                    onSuccess={onGodkjennUtbetaling}
                                    vedtakBegrunnelseTekst={rensetVedtakBegrunnelseTekst}
                                    erBeslutter
                                >
                                    Godkjenn og fatt vedtak
                                </GodkjenningButton>
                            )}
                            {!erBeslutteroppgaveOgHarTilgang && (
                                <GodkjenningButton
                                    size="small"
                                    behandlingId={period.behandlingId}
                                    utbetaling={period.utbetaling}
                                    inntektsforholdReferanse={inntektsforholdReferanse}
                                    disabled={godkjenningErSperret}
                                    onSuccess={onGodkjennUtbetaling}
                                    vedtakBegrunnelseTekst={rensetVedtakBegrunnelseTekst}
                                    erBeslutter={false}
                                >
                                    {harArbeidsgiverutbetaling || harBrukerutbetaling ? 'Fatt vedtak' : 'Godkjenn'}
                                </GodkjenningButton>
                            )}
                        </>
                    )}
                    {!isRevurdering &&
                        !totrinnsvurdering?.erBeslutteroppgave &&
                        !harNyereUtbetaltPeriodePåPerson(period, person) && (
                            <AvvisningButton disabled={periodenErSendt} activePeriod={period} />
                        )}
                    {erBeslutteroppgaveOgHarTilgang && (
                        <ReturButton
                            size="small"
                            disabled={periodenErSendt}
                            activePeriod={period}
                            onSuccess={onAvvisUtbetaling}
                            person={person}
                        />
                    )}
                </HStack>
            )}
            {grunnlagForLøpendeVilkår.feilet && (
                <BodyShort className={styles.infotekst}>{grunnlagForLøpendeVilkårFeiletTekst}</BodyShort>
            )}
            {periodenErSendt && (
                <BodyShort className={styles.infotekst}>
                    <Loader className={styles.spinner} />
                    <span>
                        {skalSendesTilTotrinnsvurdering
                            ? 'Perioden sendes til godkjenning'
                            : 'Neste periode klargjøres'}
                    </span>
                </BodyShort>
            )}
        </Box>
    );
};

const skalVentePåNestePeriode = (person: ApiSaksbildePerson) =>
    finnAlleInntektsforhold(person)
        .flatMap((inntektskilde) => inntektskilde.behandlinger[0]?.perioder ?? [])
        .some((periode) =>
            (
                [
                    ApiPeriodetilstand.VenterPaEnAnnenPeriode,
                    ApiPeriodetilstand.ForberederGodkjenning,
                    ApiPeriodetilstand.UtbetaltVenterPaEnAnnenPeriode,
                ] as ApiPeriodetilstand[]
            ).includes(periode.periodetilstand),
        );

const useOnGodkjenn = (period: ApiBeregnetPeriode, person: ApiSaksbildePerson): (() => void) => {
    const router = useRouter();

    return () => {
        if (skalVentePåNestePeriode(person) || (isBeregnetPeriode(period) && isRevurdering(period.utbetaling))) {
        } else {
            router.push('/');
        }
    };
};

const useOnAvvis = (): (() => void) => {
    const router = useRouter();
    return () => router.push('/');
};

const harNyereUtbetaltPeriodePåPerson = (period: ApiBeregnetPeriode, person: ApiSaksbildePerson): boolean => {
    const nyesteUtbetaltPeriodePåPerson = finnAlleInntektsforhold(person)
        .flatMap((inntektsforhold) => inntektsforhold.behandlinger[0]?.perioder)
        .filter((periode) => isBeregnetPeriode(periode) && isGodkjent(periode.utbetaling))
        .pop();

    return dayjs(nyesteUtbetaltPeriodePåPerson?.fom, ISO_DATOFORMAT).isAfter(dayjs(period.tom, ISO_DATOFORMAT));
};
