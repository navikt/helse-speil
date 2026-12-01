import { PropsWithChildren, ReactElement } from 'react';

import { Table } from '@navikt/ds-react';

import { Utbetalingstabelldag } from '@typer/utbetalingstabell';
import { erHelg } from '@utils/date';
import { cn } from '@utils/tw';

import styles from './Row.module.scss';

interface RowProps extends PropsWithChildren {
    dag: Utbetalingstabelldag;
    erMarkert: boolean;
    erOverstyrt: boolean;
    overstyrer: boolean;
}

export const Row = ({ children, dag, erMarkert, erOverstyrt, overstyrer }: RowProps): ReactElement => {
    const visSomAvvist = !erOverstyrt && (dag.erAvvist || dag.erForeldet);
    return (
        <Table.Row
            className={cn(
                styles.row,
                erMarkert && styles.markert,
                erHelg(dag.dato) && styles.helg,
                visSomAvvist && styles.avvist,
                !visSomAvvist && (dag.erAGP || dag.erVentetid) && styles.agpEllerVentetid,
                (dag.erNyDag ?? false) && styles.nydag,
                overstyrer && styles.overstyrer,
            )}
        >
            {children}
        </Table.Row>
    );
};
