import { ReactElement } from 'react';

import { PersonPencilIcon } from '@navikt/aksel-icons';
import { BodyShort, Box, Button, Detail, HStack, Label, Skeleton, Table, VStack } from '@navikt/ds-react';

import { Kilde } from '@components/Kilde';
import { Arbeidsgiverikon } from '@components/ikoner/Arbeidsgiverikon';
import inntektStyles from '@saksbilde/sykepengegrunnlag/inntekt/Inntekt.module.css';
import readOnlyInntektStyles from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/ReadOnlyInntekt.module.css';
import { SisteTolvMånederTableHeader } from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/SisteTolvMånederTabell';
import sisteTolvMånederStyles from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/SisteTolvMånederTabell.module.css';
import { RapportertSisteMånederTittel } from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/SisteTolvMånedersInntekt';
import { InntektsgrunnlagTableHeader } from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/InntektsgrunnlagTable';
import { InntektsgrunnlagoppsummeringLayout } from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/InntektsgrunnlagoppsummeringTable';
import { InntektssammenligningLayout } from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/Inntektssammenligning';
import panelStyles from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/SykepengegrunnlagPanel.module.css';
import { TableCell } from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/TableCell';
import grenseStyles from '@saksbilde/sykepengegrunnlag/inntektsgrunnlagTable/sykepengegrunnlagsgrenseView/SykepengegrunnlagsgrenseView.module.css';
import { RefusjonTableHeader } from '@saksbilde/sykepengegrunnlag/refusjon/Refusjonsoversikt';
import refusjonStyles from '@saksbilde/sykepengegrunnlag/refusjon/Refusjonsoversikt.module.css';
import skjønnsfastsettingHeaderStyles from '@saksbilde/sykepengegrunnlag/skjonnsfastsetting/SkjønnsfastsettingHeader.module.css';
import skjønnsfastsettingStyles from '@saksbilde/sykepengegrunnlag/skjonnsfastsetting/SkjønnsfastsettingSykepengegrunnlag.module.css';
import spleisStyles from '@saksbilde/sykepengegrunnlag/sykepengegrunnlagvisninger/spleis/SykepengegrunnlagFraSpleis.module.css';

const BELØP = '600 000,00 kr';
const MÅNEDSBELØP = '50 000,00 kr';

export function SykepengegrunnlagSkeleton(): ReactElement {
    return (
        <HStack justify="start" wrap={false}>
            <div className={panelStyles.wrapper}>
                <Table className={panelStyles.Table}>
                    <InntektsgrunnlagTableHeader />
                    <Table.Body className={panelStyles.InntektsgrunnlagTableBody}>
                        <InntektssammenligningLayout
                            erGjeldende
                            navn={<Plassholder tekst="Arbeidsgiver AS" />}
                            omregnetÅrsinntekt={<Plassholder tekst={BELØP} />}
                            sammenligningsgrunnlag={<Plassholder tekst={BELØP} />}
                            skjønnsfastsatt={<BodyShort>-</BodyShort>}
                        />
                    </Table.Body>
                    <tfoot>
                        <Table.Row>
                            <Table.DataCell>
                                <BodyShort weight="semibold">Total</BodyShort>
                            </Table.DataCell>
                            <BeløpCell semibold />
                            <BeløpCell semibold />
                            <TableCell content={<BodyShort weight="semibold">-</BodyShort>} />
                        </Table.Row>
                    </tfoot>
                </Table>
                <InntektsgrunnlagoppsummeringLayout
                    omregnetÅrsinntekt={<Plassholder tekst={BELØP} />}
                    sammenligningsgrunnlag={<Plassholder tekst={BELØP} />}
                    avvik={<Plassholder tekst="0,0 %" semibold />}
                />
                <VStack gap="space-8">
                    <div className={skjønnsfastsettingStyles.formWrapper}>
                        <div className={skjønnsfastsettingHeaderStyles.header}>
                            <BodyShort weight="semibold" className={skjønnsfastsettingHeaderStyles.label}>
                                Sykepengegrunnlag
                            </BodyShort>
                            <div className={skjønnsfastsettingHeaderStyles.beløp}>
                                <Plassholder tekst={BELØP} />
                            </div>
                        </div>
                    </div>
                    <Detail className={grenseStyles.Detail}>
                        Grunnbeløp (G) ved skjæringstidspunkt:&nbsp;
                        <Skeleton as="span">130 160 kr</Skeleton>
                    </Detail>
                </VStack>
            </div>
            <span className={spleisStyles.strek} />
            <Box background="accent-soft" className={inntektStyles.inntekt}>
                <HStack>
                    <Skeleton variant="rounded">
                        <Button size="xsmall" variant="secondary" icon={<PersonPencilIcon aria-hidden />}>
                            Endre
                        </Button>
                    </Skeleton>
                </HStack>
                <HStack marginBlock="space-20 space-24" gap="space-12" align="center">
                    <Arbeidsgiverikon />
                    <Plassholder tekst="Arbeidsgiver AS" />
                    <Plassholder tekst="(123456789)" />
                    <Kilde type="AINNTEKT">AA</Kilde>
                </HStack>
                <Label size="small">Beregnet månedsinntekt</Label>
                <div className={readOnlyInntektStyles.BeregnetGrid}>
                    <Plassholder tekst="Månedsbeløp" />
                    <div className={readOnlyInntektStyles.månedsbeløp}>
                        <Plassholder tekst={MÅNEDSBELØP} />
                    </div>
                </div>
                <HStack gap="space-96">
                    <BodyShort>Omregnet årsinntekt</BodyShort>
                    <Box paddingInline="space-16 space-0">
                        <Plassholder tekst={BELØP} semibold />
                    </Box>
                </HStack>
                <Box marginBlock="space-24">
                    <Label size="small">Refusjon</Label>
                    <Table className={refusjonStyles.Table} size="small">
                        <RefusjonTableHeader />
                        <Table.Body>
                            <Table.Row>
                                <Table.DataCell>
                                    <Plassholder tekst="01.01.2026" />
                                </Table.DataCell>
                                <Table.DataCell>
                                    <Plassholder tekst="31.01.2026" />
                                </Table.DataCell>
                                <Table.DataCell align="right">
                                    <Plassholder tekst={MÅNEDSBELØP} />
                                </Table.DataCell>
                                <Table.DataCell />
                            </Table.Row>
                        </Table.Body>
                    </Table>
                </Box>
                <RapportertSisteMånederTittel antallMåneder={3} />
                <Table size="small" className={sisteTolvMånederStyles.table}>
                    <SisteTolvMånederTableHeader harInntekterForSammenligningsgrunnlag={false} />
                    <Table.Body>
                        <Table.Row className={sisteTolvMånederStyles.gjennomsnittRow}>
                            <Table.DataCell className={sisteTolvMånederStyles.bold}>
                                Gjennomsnitt siste 3 mnd
                            </Table.DataCell>
                            <Table.DataCell className={sisteTolvMånederStyles.textRight}>
                                <Skeleton as="span">{MÅNEDSBELØP}</Skeleton>
                            </Table.DataCell>
                            <Table.DataCell />
                        </Table.Row>
                        <MånedRow />
                        <MånedRow />
                        <MånedRow />
                    </Table.Body>
                </Table>
            </Box>
        </HStack>
    );
}

function Plassholder({ tekst, semibold = false }: { tekst: string; semibold?: boolean }): ReactElement {
    return (
        <Skeleton as="span">
            <BodyShort as="span" weight={semibold ? 'semibold' : 'regular'}>
                {tekst}
            </BodyShort>
        </Skeleton>
    );
}

function BeløpCell({ semibold = false }: { semibold?: boolean }): ReactElement {
    return <TableCell content={<Plassholder tekst={BELØP} semibold={semibold} />} />;
}

function MånedRow(): ReactElement {
    return (
        <Table.Row>
            <Table.DataCell className={sisteTolvMånederStyles.bold}>
                <Skeleton as="span">september 2026</Skeleton>
            </Table.DataCell>
            <Table.DataCell className={sisteTolvMånederStyles.textRight}>
                <Skeleton as="span">{MÅNEDSBELØP}</Skeleton>
            </Table.DataCell>
            <Table.DataCell />
        </Table.Row>
    );
}
