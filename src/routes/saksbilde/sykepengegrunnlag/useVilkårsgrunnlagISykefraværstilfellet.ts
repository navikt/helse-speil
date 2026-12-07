import { useParams } from 'next/navigation';

import { useGetAvviksvurderingForVilkarsgrunnlag } from '@io/rest/generated/personer/personer';
import {
    ApiSaksbildePerson,
    ApiVilkårsgrunnlagInfotrygdV2,
    ApiVilkårsgrunnlagSpleisV2,
} from '@io/rest/generated/spesialist.schemas';
import { useHentRefusjoner } from '@io/rest/generated/spleis/refusjon/refusjon';
import { useHentVilkarsgrunnlag } from '@io/rest/generated/spleis/vilkarsgrunnlag/vilkarsgrunnlag';
import { settSammenVilkårsgrunnlag } from '@saksbilde/sykepengegrunnlag/settSammenVilkårsgrunnlag';
import { useNyttSaksbildeoppsett } from '@state/toggles';
import { getVilkårsgrunnlag } from '@state/utils';

type VilkårsgrunnlagISykefraværstilfellet = {
    vilkårsgrunnlag: ApiVilkårsgrunnlagSpleisV2 | ApiVilkårsgrunnlagInfotrygdV2 | null;
    isLoading: boolean;
    isError: boolean;
};

export function useVilkårsgrunnlagISykefraværstilfellet(
    person: ApiSaksbildePerson,
    vilkårsgrunnlagId: string | null | undefined,
    skjæringstidspunkt: string,
): VilkårsgrunnlagISykefraværstilfellet {
    const nyttSaksbildeoppsett = useNyttSaksbildeoppsett();
    const { personPseudoId } = useParams<{ personPseudoId: string }>();
    const enabled = nyttSaksbildeoppsett && !!vilkårsgrunnlagId;

    const grunnlag = useHentVilkarsgrunnlag(personPseudoId, vilkårsgrunnlagId ?? '', { query: { enabled } });
    const refusjoner = useHentRefusjoner(personPseudoId, skjæringstidspunkt, { query: { enabled } });
    const avviksvurdering = useGetAvviksvurderingForVilkarsgrunnlag(personPseudoId, vilkårsgrunnlagId ?? '', {
        query: { enabled },
    });

    if (!nyttSaksbildeoppsett) {
        return {
            vilkårsgrunnlag: vilkårsgrunnlagId ? getVilkårsgrunnlag(person, vilkårsgrunnlagId) : null,
            isLoading: false,
            isError: false,
        };
    }

    const grunnlagFinnesIkke = grunnlag.error?.status === 404;
    const sykefraværstilfelletFinnesIkke = refusjoner.error?.status === 404;
    const refusjonsdata = sykefraværstilfelletFinnesIkke ? [] : refusjoner.data;

    return {
        vilkårsgrunnlag:
            grunnlag.data && refusjonsdata && avviksvurdering.data
                ? settSammenVilkårsgrunnlag(grunnlag.data, refusjonsdata, avviksvurdering.data)
                : null,
        isLoading: grunnlag.isLoading || refusjoner.isLoading || avviksvurdering.isLoading,
        isError:
            (grunnlag.isError && !grunnlagFinnesIkke) ||
            (refusjoner.isError && !sykefraværstilfelletFinnesIkke) ||
            avviksvurdering.isError,
    };
}
