import type { GraderteAndreYtelserFormFields } from '@form-schemas/graderteAndreYtelserSkjema';
import type { ApiGraderteAndreYtelserDag } from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { PostGraderteAndreYtelserMutationError } from '@io/rest/generated/andre-ytelser/graderte-andre-ytelser/graderte-andre-ytelser';
import type { Dagendring, Fordeling } from '@saksbilde/utbetaling/utbetalingstabell/endringForm/types';
import { gradertAnnenYtelsetypeValues } from '@typer/overstyring';
import type { GradertAnnenYtelse, Utbetalingstabelldag } from '@typer/utbetalingstabell';

// Fordelingen endrer ikke dagtypen eller graden fra Spleis, så endringen har bare fordelingen
export function tilGraderteAndreYtelserEndring(values: GraderteAndreYtelserFormFields): Dagendring {
    const gradertAnnenYtelse: Fordeling = {
        sykdomsgrad: values.sykepengerGrad ?? 0,
        andreYtelserGrader: Object.fromEntries(
            values.ytelser.map((ytelse) => [ytelse, values.andreYtelserGrader[ytelse] ?? 0]),
        ),
        begrunnelse: values.begrunnelse,
    };
    return { erAvvist: false, erForeldet: false, gradertAnnenYtelse };
}

// Fjerningen endrer heller ikke dagtypen eller graden, så endringen har bare begrunnelsen for settet med datoer
export function tilFjerningAvGraderteAndreYtelser(begrunnelse: string): Dagendring {
    return { gradertAnnenYtelse: null, begrunnelseForFjernetFordeling: begrunnelse.trim() };
}

export type Utfylling = Pick<GraderteAndreYtelserFormFields, 'ytelser' | 'sykepengerGrad' | 'andreYtelserGrader'> & {
    harUlikeFordelinger: boolean;
};

export function finnUtfylling(
    markerteDager: Utbetalingstabelldag[],
    overstyrteDager: Map<string, Utbetalingstabelldag>,
    lagredeGraderteDager: ApiGraderteAndreYtelserDag[],
): Utfylling {
    const [første, ...resten] = markerteDager.map((dag) =>
        gjeldendeFordeling(dag, overstyrteDager, lagredeGraderteDager),
    );
    if (!første && resten.every((fordeling) => !fordeling)) return tomUtfylling(false);
    if (!første || resten.some((fordeling) => !fordeling || !erLikYtelsesfordeling(første, fordeling))) {
        return tomUtfylling(true);
    }
    return {
        ytelser: gradertAnnenYtelsetypeValues.filter((ytelse) => første.andreYtelserGrader[ytelse] !== undefined),
        sykepengerGrad: første.sykdomsgrad,
        andreYtelserGrader: første.andreYtelserGrader,
        harUlikeFordelinger: false,
    };
}

export function harNoenFordeling(
    markerteDager: Utbetalingstabelldag[],
    overstyrteDager: Map<string, Utbetalingstabelldag>,
    lagredeGraderteDager: ApiGraderteAndreYtelserDag[],
): boolean {
    return markerteDager.some((dag) => gjeldendeFordeling(dag, overstyrteDager, lagredeGraderteDager) !== undefined);
}

function tomUtfylling(harUlikeFordelinger: boolean): Utfylling {
    return { ytelser: [], sykepengerGrad: null, andreYtelserGrader: {}, harUlikeFordelinger };
}

function gjeldendeFordeling(
    dag: Utbetalingstabelldag,
    overstyrteDager: Map<string, Utbetalingstabelldag>,
    lagredeGraderteDager: ApiGraderteAndreYtelserDag[],
): GradertAnnenYtelse | undefined {
    const endretDag = overstyrteDager.get(dag.dato);
    if (endretDag) return endretDag.gradertAnnenYtelse ?? undefined;
    const lagretDag = lagredeGraderteDager.find((lagret) => lagret.dato === dag.dato);
    return lagretDag && Object.keys(lagretDag.andreYtelserGrader).length > 0 ? lagretDag : undefined;
}

// Begrunnelsen hører til settet med datoer og fylles ikke ut, så den sammenlignes ikke
function erLikYtelsesfordeling(a: GradertAnnenYtelse, b: GradertAnnenYtelse): boolean {
    const ytelser = new Set([...Object.keys(a.andreYtelserGrader), ...Object.keys(b.andreYtelserGrader)]);
    return (
        a.sykdomsgrad === b.sykdomsgrad &&
        a.sykdomsgradFørFordeling === b.sykdomsgradFørFordeling &&
        [...ytelser].every((ytelse) => a.andreYtelserGrader[ytelse] === b.andreYtelserGrader[ytelse])
    );
}

export function samletGrad(andreYtelserGrader: Record<string, number>): number {
    return Object.values(andreYtelserGrader).reduce((sum, grad) => sum + grad, 0);
}

export function somGraderteAndreYtelserFeilmelding(error: PostGraderteAndreYtelserMutationError): string | undefined {
    // sp-andre-ytelser svarer 403 uten feilkode når saksbehandler mangler skrivetilgang til personen
    if (error.status === 403) return 'Du har ikke tilgang til å endre graderte andre ytelser for denne personen.';

    switch (error.info?.code) {
        case 'GRAD_UTENFOR_GRENSER':
            return 'Sykdomsgrad og andre ytelser kan til sammen ikke være mer enn 100 %. Sykdomsgraden må være minst 1 og ikke høyere enn før fordeling, og hver ytelse må være mellom 1 og 99.';
        case 'SUM_ER_IKKE_100':
            return 'Sykdomsgrad, arbeidsgrad og andre ytelser må til sammen bli 100 %.';
        case 'ARBEIDSGRAD_OKER':
            return 'Arbeidsgraden kan ikke øke. Sykdomsgrad og andre ytelser må til sammen være minst like høye som sykdomsgraden før fordeling.';
        case 'MANGLER_YTELSER':
            return 'Velg minst én annen ytelse for dager med fordeling.';
        case 'OVERLAPPENDE_DATOER':
            return 'Samme dag kan bare ha én fordeling.';
        case 'MANGLER_BEGRUNNELSE':
            return 'Hver dag må ha en begrunnelse.';
        case 'MANGLER_ENDRINGER':
            return 'Det er ingen endringer i fordelingene å lagre.';
        case 'UTDATERT_TILSTAND':
            return 'Graderte andre ytelser er endret siden du åpnet saken. Se over endringene og prøv igjen.';
        default:
            return undefined;
    }
}
