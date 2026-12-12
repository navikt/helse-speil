import { vi } from 'vitest';

import {
    ApiGraderteAndreYtelser,
    ApiGraderteAndreYtelserDag,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { render, screen } from '@test-utils';
import userEvent from '@testing-library/user-event';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';

import { Sykedag } from '../utbetalingstabelldager';
import { GraderteAndreYtelserForm } from './GraderteAndreYtelserForm';

vi.mock('@hooks/brukerrolleHooks', () => ({
    useHarSkrivetilgang: () => true,
}));

describe('GraderteAndreYtelserForm', () => {
    it('viser gradfeltet igjen når en ytelse velges, velges bort og velges på nytt', async () => {
        const markerteDager = new Map([['2020-01-01', { dag: Sykedag, grad: 100 } as Utbetalingstabelldag]]);
        render(
            <GraderteAndreYtelserForm
                markerteDager={markerteDager}
                overstyrteDager={new Map()}
                graderteAndreYtelser={undefined}
                onSubmitEndring={() => null}
            />,
        );

        const velger = screen.getByRole('combobox', { name: 'Velg annen ytelse' });
        await userEvent.click(velger);
        await userEvent.click(screen.getByRole('option', { name: 'Pleiepenger' }));
        await userEvent.click(screen.getByRole('option', { name: 'Pleiepenger' }));
        await userEvent.click(screen.getByRole('option', { name: 'Pleiepenger' }));

        expect(screen.getByRole('textbox', { name: 'Pleiepenger' })).toBeInTheDocument();
    });

    it('fyller ut skjemaet med fordelingen de valgte dagene har, men ikke begrunnelsen', () => {
        render(
            <GraderteAndreYtelserForm
                markerteDager={new Map([['2020-01-01', lagSykedag('2020-01-01')]])}
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={() => null}
            />,
        );

        expect(screen.getByRole('textbox', { name: 'Sykepenger' })).toHaveValue('30');
        expect(screen.getByRole('textbox', { name: 'Foreldrepenger' })).toHaveValue('20');
        expect(screen.getByRole('textbox', { name: 'Arbeid' })).toHaveValue('50');
        expect(screen.getByTestId('graderte-andre-ytelser-begrunnelse')).toHaveValue('');
    });

    it('står tomt med en forklaring når de valgte dagene har ulike fordelinger', () => {
        render(
            <GraderteAndreYtelserForm
                markerteDager={
                    new Map([
                        ['2020-01-01', lagSykedag('2020-01-01')],
                        ['2020-01-02', lagSykedag('2020-01-02')],
                    ])
                }
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={() => null}
            />,
        );

        expect(
            screen.getByText('De valgte dagene har ulike graderte andre ytelser. Endringen din erstatter dem.'),
        ).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Sykepenger' })).toHaveValue('');
        expect(screen.queryByRole('textbox', { name: 'Foreldrepenger' })).not.toBeInTheDocument();
    });

    it('tømmer fordelingen, men ikke begrunnelsen, når saksbehandler velger andre dager', async () => {
        const graderteAndreYtelser = undefined;
        const overstyrteDager = new Map<string, Utbetalingstabelldag>();
        const { rerender } = render(
            <GraderteAndreYtelserForm
                markerteDager={new Map([['2020-01-01', lagSykedag('2020-01-01')]])}
                overstyrteDager={overstyrteDager}
                graderteAndreYtelser={graderteAndreYtelser}
                onSubmitEndring={() => null}
            />,
        );
        await userEvent.type(screen.getByRole('textbox', { name: 'Sykepenger' }), '30');
        await userEvent.type(screen.getByTestId('graderte-andre-ytelser-begrunnelse'), 'Begrunnelse');

        rerender(
            <GraderteAndreYtelserForm
                markerteDager={new Map([['2020-01-02', lagSykedag('2020-01-02')]])}
                overstyrteDager={overstyrteDager}
                graderteAndreYtelser={graderteAndreYtelser}
                onSubmitEndring={() => null}
            />,
        );

        expect(screen.getByRole('textbox', { name: 'Sykepenger' })).toHaveValue('');
        expect(screen.getByTestId('graderte-andre-ytelser-begrunnelse')).toHaveValue('Begrunnelse');
    });

    it('kan bare fjerne graderte ytelser når minst én valgt dag har en fordeling', () => {
        const { rerender } = render(
            <GraderteAndreYtelserForm
                markerteDager={new Map([['2020-01-02', lagSykedag('2020-01-02')]])}
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={() => null}
            />,
        );
        expect(screen.getByRole('button', { name: 'Fjern graderte ytelser' })).toBeDisabled();

        rerender(
            <GraderteAndreYtelserForm
                markerteDager={
                    new Map([
                        ['2020-01-01', lagSykedag('2020-01-01')],
                        ['2020-01-02', lagSykedag('2020-01-02')],
                    ])
                }
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={() => null}
            />,
        );
        expect(screen.getByRole('button', { name: 'Fjern graderte ytelser' })).toBeEnabled();
    });

    it('krever begrunnelse for å fjerne graderte ytelser', async () => {
        const onSubmitEndring = vi.fn();
        render(
            <GraderteAndreYtelserForm
                markerteDager={new Map([['2020-01-01', lagSykedag('2020-01-01')]])}
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={onSubmitEndring}
            />,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Fjern graderte ytelser' }));

        expect(await screen.findByText('Begrunnelse må fylles ut')).toBeInTheDocument();
        expect(onSubmitEndring).not.toHaveBeenCalled();
    });

    it('fjerner graderte ytelser med begrunnelse uten å sjekke reglene for ytelser og grader', async () => {
        const onSubmitEndring = vi.fn();
        render(
            <GraderteAndreYtelserForm
                markerteDager={
                    new Map([
                        ['2020-01-01', lagSykedag('2020-01-01')],
                        ['2020-01-02', { ...lagSykedag('2020-01-02'), grad: 80 }],
                    ])
                }
                overstyrteDager={new Map()}
                graderteAndreYtelser={lagGraderteAndreYtelser([lagLagretDag('2020-01-01')])}
                onSubmitEndring={onSubmitEndring}
            />,
        );

        await userEvent.type(screen.getByTestId('graderte-andre-ytelser-begrunnelse'), 'Ytelsen er opphørt');
        await userEvent.click(screen.getByRole('button', { name: 'Fjern graderte ytelser' }));

        expect(onSubmitEndring).toHaveBeenCalledExactlyOnceWith({
            gradertAnnenYtelse: null,
            begrunnelseForFjernetFordeling: 'Ytelsen er opphørt',
        });
    });
});

function lagSykedag(dato: string): Utbetalingstabelldag {
    return { dato, dag: Sykedag, grad: 50 } as Utbetalingstabelldag;
}

function lagGraderteAndreYtelser(dager: ApiGraderteAndreYtelserDag[]): ApiGraderteAndreYtelser {
    return {
        yrkesaktivitet: 'ARBEIDSTAKER',
        organisasjonsnummer: '987654321',
        versjonsnummer: 1,
        versjonId: 'versjon',
        dager,
        events: [],
    };
}

function lagLagretDag(dato: string): ApiGraderteAndreYtelserDag {
    return {
        dato,
        andreYtelserGrader: { FORELDREPENGER: 20 },
        sykdomsgrad: 30,
        arbeidsgrad: 50,
        sykdomsgradFørFordeling: 50,
        begrunnelse: 'Lagret begrunnelse',
    };
}
