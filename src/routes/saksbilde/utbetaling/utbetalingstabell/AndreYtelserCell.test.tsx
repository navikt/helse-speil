import { ApiGraderteAndreYtelserDag } from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { render, screen } from '@test-utils';

import { AndreYtelserCell } from './AndreYtelserCell';

describe('AndreYtelserCell', () => {
    it('viser en fjernet fordeling som endret og uten ytelser', () => {
        render(
            <table>
                <tbody>
                    <tr>
                        <AndreYtelserCell dagtype="Syk" graderteAndreYtelserDag={lagretDag} endretFordeling={null} />
                    </tr>
                </tbody>
            </table>,
        );

        expect(screen.getByRole('cell')).toHaveTextContent('-');
        expect(screen.getByTestId('infotrekant')).toBeInTheDocument();
    });
});

const lagretDag: ApiGraderteAndreYtelserDag = {
    dato: '2020-01-01',
    andreYtelserGrader: { FORELDREPENGER: 20 },
    sykdomsgrad: 30,
    arbeidsgrad: 50,
    sykdomsgradFørFordeling: 50,
    begrunnelse: 'Lagret begrunnelse',
};
