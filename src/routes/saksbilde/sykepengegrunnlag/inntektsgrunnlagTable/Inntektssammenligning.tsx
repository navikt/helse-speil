import { ReactElement, ReactNode } from 'react';

import { BodyShort, HStack, Table, Tooltip } from '@navikt/ds-react';

import { Inntektsforholdnavn } from '@components/Inntektsforholdnavn';
import { Kilde } from '@components/Kilde';
import { Arbeidsgiverikon } from '@components/ikoner/Arbeidsgiverikon';
import { Errorikon } from '@components/ikoner/Errorikon';
import { useEndringerForPeriode } from '@hooks/useEndringerForPeriode';
import {
    ApiInntektskilde,
    ApiOmregnetArsinntekt,
    ApiOverstyring,
    ApiSaksbildePerson,
    ApiSammenligningsgrunnlag,
} from '@io/rest/generated/spesialist.schemas';
import { finnArbeidsgiverMedOrganisasjonsnummer } from '@state/inntektsforhold/arbeidsgiver';
import { lagArbeidsgiverReferanse } from '@state/inntektsforhold/inntektsforhold';
import { useOverstyringerForInntektsforhold } from '@state/overstyringer';
import { kildeForkortelse } from '@utils/inntektskilde';
import { somPenger } from '@utils/locale';
import { cn } from '@utils/tw';

import { EndringsloggButton } from '../inntekt/EndringsloggButton';
import { TableCell } from './TableCell';

import styles from './Inntektssammenligning.module.css';

interface InntektssammenligningProps {
    person: ApiSaksbildePerson;
    organisasjonsnummer: string;
    omregnetÅrsinntekt?: ApiOmregnetArsinntekt | null;
    skjønnsmessigFastsatt?: ApiOmregnetArsinntekt | null;
    sammenligningsgrunnlag?: ApiSammenligningsgrunnlag | null;
    arbeidsforholdErDeaktivert?: boolean | null;
    erGjeldende: boolean;
    onSetAktivInntektskilde: () => void;
}

export const Inntektssammenligning = ({
    person,
    organisasjonsnummer,
    omregnetÅrsinntekt,
    skjønnsmessigFastsatt,
    sammenligningsgrunnlag,
    arbeidsforholdErDeaktivert,
    erGjeldende,
    onSetAktivInntektskilde,
}: InntektssammenligningProps) => {
    const arbeidsgivernavn = person.tilleggsinfoForInntektskilder.find(
        (it) => it.orgnummer === organisasjonsnummer,
    )?.navn;
    const endringer = useOverstyringerForInntektsforhold(
        finnArbeidsgiverMedOrganisasjonsnummer(person, organisasjonsnummer),
    );
    const { inntektsendringer, arbeidsforholdendringer } = useEndringerForPeriode(endringer, person);

    return (
        <InntektssammenligningLayout
            erGjeldende={erGjeldende}
            arbeidsforholdErDeaktivert={arbeidsforholdErDeaktivert === true}
            onClick={onSetAktivInntektskilde}
            navn={
                <Inntektsforholdnavn
                    inntektsforholdReferanse={lagArbeidsgiverReferanse(organisasjonsnummer, arbeidsgivernavn)}
                    visOrganisasjonsnummerITooltip={true}
                    maxWidth="130px"
                />
            }
            omregnetÅrsinntekt={
                <OmregnetÅrsinntektContent
                    arbeidsforholdErDeaktivert={arbeidsforholdErDeaktivert}
                    beløp={omregnetÅrsinntekt?.belop}
                />
            }
            omregnetÅrsinntektIkon={
                <OmregnetÅrsinntektIkon
                    endringer={[...inntektsendringer, ...arbeidsforholdendringer]}
                    arbeidsforholdErDeaktivert={arbeidsforholdErDeaktivert}
                    kilde={omregnetÅrsinntekt?.kilde}
                />
            }
            sammenligningsgrunnlag={<BodyShort>{somPenger(sammenligningsgrunnlag?.belop)}</BodyShort>}
            skjønnsfastsatt={
                <SkjønnsfastsettingContent
                    arbeidsforholdErDeaktivert={arbeidsforholdErDeaktivert}
                    kilde={skjønnsmessigFastsatt?.kilde}
                    beløp={skjønnsmessigFastsatt?.belop}
                />
            }
        />
    );
};

interface InntektssammenligningLayoutProps {
    erGjeldende: boolean;
    arbeidsforholdErDeaktivert?: boolean;
    onClick?: () => void;
    navn: ReactNode;
    omregnetÅrsinntekt: ReactNode;
    omregnetÅrsinntektIkon?: ReactNode;
    sammenligningsgrunnlag: ReactNode;
    skjønnsfastsatt: ReactNode;
}

export function InntektssammenligningLayout({
    erGjeldende,
    arbeidsforholdErDeaktivert = false,
    onClick,
    navn,
    omregnetÅrsinntekt,
    omregnetÅrsinntektIkon,
    sammenligningsgrunnlag,
    skjønnsfastsatt,
}: InntektssammenligningLayoutProps): ReactElement {
    return (
        <Table.Row
            className={cn(styles.arbeidsgiverRow, erGjeldende && styles.erGjeldende)}
            shadeOnHover={false}
            onClick={onClick}
        >
            <Table.DataCell>
                <HStack
                    gap="space-12"
                    align="center"
                    maxWidth="228px"
                    className={cn(arbeidsforholdErDeaktivert && styles.arbeidsgivernavnDeaktivert)}
                >
                    {arbeidsforholdErDeaktivert ? (
                        <Tooltip content="Arbeidsforhold er deaktivert">
                            <HStack role="img" align="center">
                                <Errorikon />
                            </HStack>
                        </Tooltip>
                    ) : (
                        <Arbeidsgiverikon />
                    )}
                    {navn}
                </HStack>
            </Table.DataCell>
            <TableCell content={omregnetÅrsinntekt} ikon={omregnetÅrsinntektIkon} />
            <TableCell content={sammenligningsgrunnlag} ikon={<Kilde type={ApiInntektskilde.AORDNINGEN}>AO</Kilde>} />
            <TableCell content={skjønnsfastsatt} />
        </Table.Row>
    );
}

interface OmregnetÅrsinntektContentProps {
    arbeidsforholdErDeaktivert?: boolean | null;
    beløp?: number;
}

const OmregnetÅrsinntektContent = ({ arbeidsforholdErDeaktivert, beløp }: OmregnetÅrsinntektContentProps) => (
    <BodyShort>{!arbeidsforholdErDeaktivert ? somPenger(beløp) : '-'}</BodyShort>
);

interface OmregnetÅrsinntektIkonProps {
    arbeidsforholdErDeaktivert?: boolean | null;
    endringer: ApiOverstyring[];
    kilde?: ApiInntektskilde;
}

const OmregnetÅrsinntektIkon = ({ arbeidsforholdErDeaktivert, endringer, kilde }: OmregnetÅrsinntektIkonProps) =>
    kilde === ApiInntektskilde.SAKSBEHANDLER || arbeidsforholdErDeaktivert ? (
        <EndringsloggButton endringer={endringer} />
    ) : (
        kilde && kilde !== ApiInntektskilde.IKKE_RAPPORTERT && <Kilde type={kilde}>{kildeForkortelse(kilde)}</Kilde>
    );

interface SkjønnsfastsettingContentProps {
    arbeidsforholdErDeaktivert?: boolean | null;
    kilde?: ApiInntektskilde;
    beløp?: number;
}

const SkjønnsfastsettingContent = ({ arbeidsforholdErDeaktivert, kilde, beløp }: SkjønnsfastsettingContentProps) => (
    <BodyShort>
        {!arbeidsforholdErDeaktivert && kilde === ApiInntektskilde.SKJONNSMESSIG_FASTSATT ? somPenger(beløp) : '-'}
    </BodyShort>
);
