import dayjs from 'dayjs';

import {
    ApiEndreGraderteAndreYtelserRequest,
    ApiGraderteAndreYtelser,
    ApiGraderteAndreYtelserDag,
    ApiGraderteAndreYtelserEndring,
    ApiYtelsesfordeling,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { finnGraderteAndreYtelser, tilYrkesaktivitet } from '@state/graderteAndreYtelser';
import { Inntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { GradertAnnenYtelse, Utbetalingstabelldag } from '@typer/utbetalingstabell';

import { samletGrad } from './graderteAndreYtelserUtils';

export function tilGraderteAndreYtelserRequest({
    overstyrteDager,
    inntektsforhold,
    graderteAndreYtelser,
    vedtaksperiodeId,
    begrunnelse,
}: {
    overstyrteDager: Utbetalingstabelldag[];
    inntektsforhold: Inntektsforhold;
    graderteAndreYtelser: ApiGraderteAndreYtelser[];
    vedtaksperiodeId: string;
    begrunnelse: string;
}): ApiEndreGraderteAndreYtelserRequest {
    const lagrede = finnGraderteAndreYtelser(graderteAndreYtelser, inntektsforhold);
    const endringer = new Map<string, ApiGraderteAndreYtelserEndring>();
    overstyrteDager.forEach((dag) => {
        const dato = dayjs(dag.dato).format('YYYY-MM-DD');
        if (dag.gradertAnnenYtelse) {
            leggTil(endringer, dato, tilYtelsesfordeling(dag.gradertAnnenYtelse), dag.gradertAnnenYtelse.begrunnelse);
        } else if (harFordeling(lagrede?.dager.find((it) => it.dato === dato))) {
            leggTil(endringer, dato, null, dag.begrunnelseForFjernetFordeling ?? begrunnelse);
        }
    });
    return {
        ...tilYrkesaktivitet(inntektsforhold),
        versjonsnummer: lagrede?.versjonsnummer ?? null,
        vedtaksperiodeId,
        endringer: [...endringer.values()],
    };
}

export function harFordeling(
    lagretDag: ApiGraderteAndreYtelserDag | undefined,
): lagretDag is ApiGraderteAndreYtelserDag {
    return lagretDag !== undefined && Object.keys(lagretDag.andreYtelserGrader).length > 0;
}

// Speiler sp-andre-ytelser: en endring har virkning når den gir en dag ny fordeling eller ny begrunnelse
export function harVirkning(
    request: ApiEndreGraderteAndreYtelserRequest,
    lagrede: ApiGraderteAndreYtelser | undefined,
): boolean {
    return request.endringer.some(({ datoer, ytelsesfordeling, begrunnelse }) =>
        datoer.some((dato) => {
            const lagretDag = lagrede?.dager.find((it) => it.dato === dato);
            if (!ytelsesfordeling) return harFordeling(lagretDag);
            return !lagretDag || !erLikFordeling(lagretDag, { ...ytelsesfordeling, begrunnelse });
        }),
    );
}

// Arbeidsgraden følger av de andre gradene, så den sammenlignes ikke
export function erLikFordeling(
    lagretDag: ApiGraderteAndreYtelserDag,
    fordeling: Pick<GradertAnnenYtelse, 'sykdomsgrad' | 'sykdomsgradFørFordeling' | 'begrunnelse'> & {
        andreYtelserGrader: Record<string, number | undefined>;
    },
): boolean {
    return (
        lagretDag.sykdomsgrad === fordeling.sykdomsgrad &&
        lagretDag.sykdomsgradFørFordeling === fordeling.sykdomsgradFørFordeling &&
        lagretDag.begrunnelse === fordeling.begrunnelse &&
        likeGrader(lagretDag.andreYtelserGrader, fordeling.andreYtelserGrader)
    );
}

function likeGrader(a: Record<string, number | undefined>, b: Record<string, number | undefined>): boolean {
    const typer = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...typer].every((type) => a[type] === b[type]);
}

// Dager med samme fordeling og begrunnelse blir én endring
function leggTil(
    endringer: Map<string, ApiGraderteAndreYtelserEndring>,
    dato: string,
    ytelsesfordeling: ApiYtelsesfordeling | null,
    begrunnelse: string,
) {
    const nøkkel = JSON.stringify([ytelsesfordeling, begrunnelse]);
    const endring = endringer.get(nøkkel);
    if (endring) endring.datoer.push(dato);
    else endringer.set(nøkkel, { datoer: [dato], ytelsesfordeling, begrunnelse });
}

function tilYtelsesfordeling({
    sykdomsgrad,
    andreYtelserGrader,
    sykdomsgradFørFordeling,
}: GradertAnnenYtelse): ApiYtelsesfordeling {
    return {
        andreYtelserGrader,
        sykdomsgrad,
        arbeidsgrad: 100 - sykdomsgrad - samletGrad(andreYtelserGrader),
        sykdomsgradFørFordeling,
    };
}
