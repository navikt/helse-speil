import dayjs from 'dayjs';
import { ReactElement } from 'react';

import { Detail, HStack } from '@navikt/ds-react';

import { Kilde } from '@components/Kilde';
import { ApiInntektFraAOrdningen, ApiInntektskilde } from '@io/rest/generated/spesialist.schemas';
import { SisteTolvMånederTabell } from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/SisteTolvMånederTabell';
import { DateString } from '@typer/shared';
import { ISO_DATOFORMAT } from '@utils/date';
import { kildeForkortelse } from '@utils/inntektskilde';

import styles from './SisteTolvMånedersInntekt.module.css';

const getSorterteInntekter = (inntekterFraAOrdningen: ApiInntektFraAOrdningen[]): ApiInntektFraAOrdningen[] => {
    return [...inntekterFraAOrdningen].sort((a, b) =>
        dayjs(a.maned, 'YYYY-MM').isAfter(dayjs(b.maned, 'YYYY-MM')) ? -1 : 1,
    );
};

const leggInnIkkeRapporterteMåneder = (
    skjæringstidspunkt: DateString,
    inntekterFraAordningen: ApiInntektFraAOrdningen[],
    antallMåneder: number = 12,
) =>
    [...Array(antallMåneder)].map((_, i) => {
        const aktuellMnd = dayjs(skjæringstidspunkt, ISO_DATOFORMAT)
            .subtract(i + 1, 'month')
            .format('YYYY-MM');
        return (
            inntekterFraAordningen.find((d) => dayjs(d.maned, 'YYYY-MM').isSame(aktuellMnd)) || {
                maned: aktuellMnd,
                sum: null,
            }
        );
    });

type InntektFraAOrdningenProps = {
    skjæringstidspunkt: string;
    inntektFraAOrdningen?: ApiInntektFraAOrdningen[];
    erAktivGhost?: boolean | null;
    inntekterForSammenligningsgrunnlag?: ApiInntektFraAOrdningen[];
};

export const SisteTolvMånedersInntekt = ({
    skjæringstidspunkt,
    inntektFraAOrdningen,
    erAktivGhost = false,
    inntekterForSammenligningsgrunnlag = [],
}: InntektFraAOrdningenProps) => {
    if (!inntektFraAOrdningen) {
        return;
    }
    const harInntekterForSammenligningsgrunnlag = inntekterForSammenligningsgrunnlag.length !== 0;
    const antallMåneder = !harInntekterForSammenligningsgrunnlag ? 3 : 12;
    const sisteXmåneder = leggInnIkkeRapporterteMåneder(
        skjæringstidspunkt,
        getSorterteInntekter(inntektFraAOrdningen),
        antallMåneder,
    );

    return (
        <>
            <RapportertSisteMånederTittel antallMåneder={antallMåneder} />
            <SisteTolvMånederTabell
                sisteXmåneder={sisteXmåneder}
                harInntekterForSammenligningsgrunnlag={harInntekterForSammenligningsgrunnlag}
                inntekterForSammenligningsgrunnlag={inntekterForSammenligningsgrunnlag}
            />
            {erAktivGhost && (
                <div className={styles.arbeidsforholdInfoText}>
                    <p>
                        Arbeidsforholdet er tatt med i beregningsgrunnlaget fordi det er <br />
                        innrapportert inntekt og/eller fordi arbeidsforholdet har startdato i <br />
                        løpet av de to siste månedene før skjæringstidspunktet.
                    </p>
                </div>
            )}
        </>
    );
};

export function RapportertSisteMånederTittel({ antallMåneder }: { antallMåneder: number }): ReactElement {
    return (
        <HStack gap="space-8" align="center">
            <Detail as="h2" uppercase weight="semibold" textColor="subtle">
                RAPPORTERT SISTE {antallMåneder} MÅNEDER
            </Detail>
            <Kilde type={ApiInntektskilde.AORDNINGEN}>{kildeForkortelse(ApiInntektskilde.AORDNINGEN)}</Kilde>
        </HStack>
    );
}
