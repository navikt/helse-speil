import { ApiUtfall } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { ApiBegrunnelse } from '@io/rest/generated/spesialist.schemas';
import { getUtbetalingstabellDag } from '@test-data/utbetalingstabell';
import { TestCellWrapper } from '@test-wrappers';
import { render, screen } from '@testing-library/react';

import { MerknaderCell } from './MerknaderCell';

describe('MerknaderCell', () => {
    test('rendrer merknad om siste utbetalingsdag', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell dag={getUtbetalingstabellDag({ erMaksdato: true })} alderVedSkjæringstidspunkt={30} />
            </TestCellWrapper>,
        );
        expect(screen.getByText('Siste utbetalingsdag for sykepenger')).toBeVisible();
    });

    test('rendrer merknad om foreldet dag', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell dag={getUtbetalingstabellDag({ erForeldet: true })} alderVedSkjæringstidspunkt={30} />
            </TestCellWrapper>,
        );
        expect(screen.queryByTestId('Foreldet')).toBeVisible();
    });

    test('rendrer avvisningsårsaker', () => {
        const begrunnelser: ApiBegrunnelse[] = [
            ApiBegrunnelse.ETTER_DODSDATO,
            ApiBegrunnelse.EGENMELDING_UTENFOR_ARBEIDSGIVERPERIODE,
            ApiBegrunnelse.MINIMUM_SYKDOMSGRAD,
            ApiBegrunnelse.MINIMUM_INNTEKT,
            ApiBegrunnelse.MINIMUM_INNTEKT_OVER_67,
            ApiBegrunnelse.MANGLER_OPPTJENING,
            ApiBegrunnelse.MANGLER_MEDLEMSKAP,
            ApiBegrunnelse.SYKEPENGEDAGER_OPPBRUKT,
            ApiBegrunnelse.SYKEPENGEDAGER_OPPBRUKT_OVER_67,
            ApiBegrunnelse.OVER_70,
            ApiBegrunnelse.OPPHOLDSKRAV,
        ];

        render(
            <TestCellWrapper>
                <MerknaderCell dag={getUtbetalingstabellDag({ begrunnelser })} alderVedSkjæringstidspunkt={30} />
            </TestCellWrapper>,
        );

        expect(screen.getByText('Personen er død')).toBeVisible();
        expect(screen.queryByTestId('Egenmelding utenfor arbeidsgiverperioden')).toBeVisible();
        expect(screen.queryByTestId('Sykdomsgrad under 20 %')).toBeVisible();
        expect(screen.queryByTestId('Krav til 4 ukers opptjening er ikke oppfylt')).toBeVisible();
        expect(screen.queryByTestId('Krav til medlemskap er ikke oppfylt')).toBeVisible();
        expect(screen.queryByTestId('Personen er 70 år eller eldre')).toBeVisible();
        expect(screen.queryByTestId('Krav til opphold er ikke oppfylt')).toBeVisible();

        expect(screen.queryAllByTestId('Inntekt under krav til minste sykepengegrunnlag')).toHaveLength(2);
        expect(screen.queryAllByTestId('Maks antall sykepengedager er nådd')).toHaveLength(2);

        expect(screen.queryByText('§ 8-7, 1. avsnitt')).toBeVisible();
        expect(screen.queryByText('§ 8-9')).toBeVisible();
    });

    test('rendrer merknad for manglende medlemskap uten henvisning til § 8-2', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({ begrunnelser: [ApiBegrunnelse.MANGLER_MEDLEMSKAP] })}
                    alderVedSkjæringstidspunkt={30}
                />
            </TestCellWrapper>,
        );

        expect(screen.getByTestId('Krav til medlemskap er ikke oppfylt')).toHaveTextContent(/^kap\. 2$/);
    });

    test('rendrer merknad når kravet til opphold er oppfylt', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({
                        oppholdskravstatus: { type: 'VURDERT', utfall: ApiUtfall.Oppfylt },
                    })}
                    alderVedSkjæringstidspunkt={30}
                />
            </TestCellWrapper>,
        );

        expect(screen.getByTestId('Krav til opphold er oppfylt')).toBeVisible();
        expect(screen.getByText('§ 8-9')).toBeVisible();
        expect(screen.queryByTestId('Krav til opphold er ikke oppfylt')).not.toBeInTheDocument();
    });

    test('rendrer avslag når kravet til opphold ikke er oppfylt', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({
                        erAvvist: true,
                        begrunnelser: [ApiBegrunnelse.OPPHOLDSKRAV],
                        oppholdskravstatus: { type: 'VURDERT', utfall: ApiUtfall.IkkeOppfylt },
                    })}
                    alderVedSkjæringstidspunkt={30}
                />
            </TestCellWrapper>,
        );

        expect(screen.getByTestId('Krav til opphold er ikke oppfylt')).toBeVisible();
        expect(screen.getAllByText('§ 8-9')).toHaveLength(1);
        expect(screen.queryByTestId('Krav til opphold er oppfylt')).not.toBeInTheDocument();
    });

    test('rendrer oppfylt krav til opphold etter andre merknader', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({
                        erAvvist: true,
                        begrunnelser: [ApiBegrunnelse.MINIMUM_SYKDOMSGRAD],
                        oppholdskravstatus: { type: 'VURDERT', utfall: ApiUtfall.Oppfylt },
                    })}
                    alderVedSkjæringstidspunkt={30}
                />
            </TestCellWrapper>,
        );

        expect(screen.getByTestId('Sykdomsgrad under 20 %')).toBeVisible();
        expect(screen.getByTestId('Krav til opphold er oppfylt')).toBeVisible();
    });

    test('rendrer riktig for forskjellige varianter av minimum inntekt', () => {
        const { rerender } = render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({ begrunnelser: [ApiBegrunnelse.MINIMUM_INNTEKT] })}
                    alderVedSkjæringstidspunkt={69}
                />
            </TestCellWrapper>,
        );

        expect(screen.queryByTestId('Inntekt under krav til minste sykepengegrunnlag')).toBeVisible();
        expect(screen.queryByText('§ 8-51')).toBeVisible();

        rerender(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({ begrunnelser: [ApiBegrunnelse.MINIMUM_INNTEKT] })}
                    alderVedSkjæringstidspunkt={66}
                />
            </TestCellWrapper>,
        );
        expect(screen.queryByTestId('Inntekt under krav til minste sykepengegrunnlag')).toBeVisible();
        expect(screen.queryByText('§ 8-3')).toBeVisible();

        rerender(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({ begrunnelser: [ApiBegrunnelse.MINIMUM_INNTEKT_OVER_67] })}
                    alderVedSkjæringstidspunkt={69}
                />
            </TestCellWrapper>,
        );
        expect(screen.queryByTestId('Inntekt under krav til minste sykepengegrunnlag')).toBeVisible();
        expect(screen.queryByText('§ 8-51')).toBeVisible();
    });

    test('rendrer graderte andre ytelser etter andre merknader', () => {
        render(
            <TestCellWrapper>
                <MerknaderCell
                    dag={getUtbetalingstabellDag({ erMaksdato: true })}
                    graderteAndreYtelserDag={{
                        dato: '2024-01-01',
                        andreYtelserGrader: { OPPLARINGSPENGER: 10, OMSORGSPENGER: 20 },
                        sykdomsgrad: 50,
                        arbeidsgrad: 20,
                        sykdomsgradFørFordeling: 80,
                        begrunnelse: 'En begrunnelse',
                    }}
                />
            </TestCellWrapper>,
        );

        expect(screen.getByText('Siste utbetalingsdag for sykepenger')).toBeVisible();
        expect(screen.getByText(', Opplæringspenger, omsorgspenger')).toBeVisible();
    });
});
