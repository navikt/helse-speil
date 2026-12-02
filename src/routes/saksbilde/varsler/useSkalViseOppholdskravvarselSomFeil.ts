import { useGrunnlagForLøpendeVilkår } from '@state/grunnlagForLøpendeVilkår';
import { useActivePeriod } from '@state/periode';
import { useFetchPersonQuery } from '@state/person';
import { harDagerTilVurdering } from '@utils/oppholdskrav';

export function useSkalViseOppholdskravvarselSomFeil(): boolean {
    const { data: person = null } = useFetchPersonQuery();
    const aktivPeriode = useActivePeriod(person);
    return harDagerTilVurdering(useGrunnlagForLøpendeVilkår(aktivPeriode).grunnlag);
}
