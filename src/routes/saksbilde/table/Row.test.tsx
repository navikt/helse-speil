import { getUtbetalingstabellDag } from '@test-data/utbetalingstabell';
import { render, screen } from '@test-utils';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';

import { Row } from './Row';

describe('Row', () => {
    it('viser avslått dag i arbeidsgiverperioden som avslått', () => {
        renderRow(getUtbetalingstabellDag({ erAGP: true, erAvvist: true }));

        expect(screen.getByRole('row')).toHaveClass('avvist');
        expect(screen.getByRole('row')).not.toHaveClass('agpEllerVentetid');
    });

    it('viser foreldet dag i ventetiden som avslått', () => {
        renderRow(getUtbetalingstabellDag({ erVentetid: true, erForeldet: true }));

        expect(screen.getByRole('row')).toHaveClass('avvist');
        expect(screen.getByRole('row')).not.toHaveClass('agpEllerVentetid');
    });

    it('viser dag i arbeidsgiverperioden som AGP', () => {
        renderRow(getUtbetalingstabellDag({ erAGP: true }));

        expect(screen.getByRole('row')).toHaveClass('agpEllerVentetid');
        expect(screen.getByRole('row')).not.toHaveClass('avvist');
    });

    it('viser overstyrt avslått dag i arbeidsgiverperioden som AGP', () => {
        renderRow(getUtbetalingstabellDag({ erAGP: true, erAvvist: true }), true);

        expect(screen.getByRole('row')).toHaveClass('agpEllerVentetid');
        expect(screen.getByRole('row')).not.toHaveClass('avvist');
    });
});

function renderRow(dag: Utbetalingstabelldag, erOverstyrt = false) {
    render(
        <table>
            <tbody>
                <Row dag={dag} erMarkert={false} erOverstyrt={erOverstyrt} overstyrer={false}>
                    <td />
                </Row>
            </tbody>
        </table>,
    );
}
