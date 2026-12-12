import { ApiGraderteAndreYtelserDag } from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { Utbetalingstabelldag } from '@typer/utbetalingstabell';

import { erLikFordeling, harFordeling } from './graderteAndreYtelserRequest';

export function erReellEndring(
    tilDag: Partial<Utbetalingstabelldag>,
    fraDag: Utbetalingstabelldag,
    lagretGradertDag?: ApiGraderteAndreYtelserDag,
): boolean {
    if (tilDag.gradertAnnenYtelse) return erEndretGradertAnnenYtelse(tilDag, lagretGradertDag);
    // Fjerningen endrer ikke dagtypen, så den har bare virkning på dager med lagret fordeling
    if (tilDag.begrunnelseForFjernetFordeling !== undefined) return harFordeling(lagretGradertDag);
    return harFordeling(lagretGradertDag) || erEndretITidslinjen(tilDag, fraDag);
}

export function erEndretITidslinjen(tilDag: Partial<Utbetalingstabelldag>, fraDag: Utbetalingstabelldag): boolean {
    return (
        (typeof tilDag.grad === 'number' && tilDag.grad !== fraDag.grad) ||
        tilDag.dag?.speilDagtype !== fraDag.dag.speilDagtype
    );
}

// sammenligner alle detaljene istedenfor hele fraGrad
function erEndretGradertAnnenYtelse(
    { gradertAnnenYtelse }: Partial<Utbetalingstabelldag>,
    lagretGradertDag?: ApiGraderteAndreYtelserDag,
): boolean {
    if (!lagretGradertDag || !gradertAnnenYtelse) return true;
    return !erLikFordeling(lagretGradertDag, gradertAnnenYtelse);
}
