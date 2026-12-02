import { useParams } from 'next/navigation';

import { ApiGrunnlagForLøpendeVilkårResponse } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { useGetGrunnlagForLøpendeVilkårBehandler } from '@io/rest/generated/avslagsdager/avslagsdager/avslagsdager';
import { ActivePeriod } from '@typer/shared';
import { isBeregnetPeriode } from '@utils/typeguards';

interface GrunnlagForLøpendeVilkår {
    grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined;
    henter: boolean;
    feilet: boolean;
}

export function useGrunnlagForLøpendeVilkår(periode: ActivePeriod | null | undefined): GrunnlagForLøpendeVilkår {
    const { personPseudoId } = useParams<{ personPseudoId?: string }>();
    const grunnlagForLøpendeVilkårId =
        periode && isBeregnetPeriode(periode) ? (periode.grunnlagForLøpendeVilkårId ?? null) : null;
    const { data, isError } = useGetGrunnlagForLøpendeVilkårBehandler(personPseudoId!, grunnlagForLøpendeVilkårId!, {
        query: { enabled: !!personPseudoId && !!grunnlagForLøpendeVilkårId },
    });
    if (!grunnlagForLøpendeVilkårId) return { grunnlag: undefined, henter: false, feilet: false };
    return { grunnlag: data, henter: data === undefined && !isError, feilet: isError };
}
