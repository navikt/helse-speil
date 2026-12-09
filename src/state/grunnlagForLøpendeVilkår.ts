import { useParams } from 'next/navigation';

import { ApiGrunnlagForLøpendeVilkårResponse } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { useGetGrunnlagForLøpendeVilkårBehandler } from '@io/rest/generated/avslagsdager/avslagsdager/avslagsdager';
import { ApiBeregnetPeriode, ApiSaksbildePerson, ApiUberegnetPeriode } from '@io/rest/generated/spesialist.schemas';
import { finnAlleInntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { erAnnullertPeriode } from '@state/sykefraværstilfelle';
import { ActivePeriod } from '@typer/shared';
import { isBeregnetPeriode, isUberegnetPeriode } from '@utils/typeguards';

interface GrunnlagForLøpendeVilkår {
    grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined;
    henter: boolean;
    feilet: boolean;
}

export function useGrunnlagForLøpendeVilkår(periode: ActivePeriod | null | undefined): GrunnlagForLøpendeVilkår {
    return useGrunnlagForLøpendeVilkårMedId(egenGrunnlagForLøpendeVilkårId(periode));
}

export function useGrunnlagForLøpendeVilkårITilfellet(
    person: ApiSaksbildePerson | null,
    periode: ActivePeriod | null | undefined,
): GrunnlagForLøpendeVilkår {
    const id =
        person && periode && (isBeregnetPeriode(periode) || isUberegnetPeriode(periode))
            ? finnGrunnlagForLøpendeVilkårIdITilfellet(person, periode)
            : null;
    return useGrunnlagForLøpendeVilkårMedId(id);
}

/**
 * Dagoversikten og RV_SØ_8 viser dagene i perioden de hører til. Det nyeste grunnlaget i sykefraværstilfellet dekker også
 * AUU-er og tidligere perioder, som ellers ikke har noe grunnlag eller har et eldre et (ADR 0027).
 */
export function finnGrunnlagForLøpendeVilkårIdITilfellet(
    person: ApiSaksbildePerson,
    periode: ApiBeregnetPeriode | ApiUberegnetPeriode,
): string | null {
    const sisteBehandlinger = finnAlleInntektsforhold(person).map((inntektsforhold) => inntektsforhold.behandlinger[0]);
    const iSisteBehandling = sisteBehandlinger.some((behandling) =>
        behandling?.perioder.some((p) => p.id === periode.id),
    );
    if (!iSisteBehandling) return egenGrunnlagForLøpendeVilkårId(periode);

    const nyeste = sisteBehandlinger
        .flatMap((behandling) => behandling?.perioder ?? [])
        .filter(isBeregnetPeriode)
        .filter(
            (p) =>
                p.skjaeringstidspunkt === periode.skjaeringstidspunkt &&
                !p.erForkastet &&
                !erAnnullertPeriode(p) &&
                !!p.grunnlagForLøpendeVilkårId,
        )
        .sort((a, b) => b.tom.localeCompare(a.tom))[0];
    return nyeste?.grunnlagForLøpendeVilkårId ?? null;
}

function useGrunnlagForLøpendeVilkårMedId(grunnlagForLøpendeVilkårId: string | null): GrunnlagForLøpendeVilkår {
    const { personPseudoId } = useParams<{ personPseudoId?: string }>();
    const { data, isError } = useGetGrunnlagForLøpendeVilkårBehandler(personPseudoId!, grunnlagForLøpendeVilkårId!, {
        query: { enabled: !!personPseudoId && !!grunnlagForLøpendeVilkårId },
    });
    if (!grunnlagForLøpendeVilkårId) return { grunnlag: undefined, henter: false, feilet: false };
    return { grunnlag: data, henter: data === undefined && !isError, feilet: isError };
}

function egenGrunnlagForLøpendeVilkårId(periode: ActivePeriod | null | undefined): string | null {
    return periode && isBeregnetPeriode(periode) ? (periode.grunnlagForLøpendeVilkårId ?? null) : null;
}
