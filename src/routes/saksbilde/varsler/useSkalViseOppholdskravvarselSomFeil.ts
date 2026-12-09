import { useGrunnlagForLøpendeVilkårITilfellet } from '@state/grunnlagForLøpendeVilkår';
import { useAktivtInntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { useActivePeriod } from '@state/periode';
import { useFetchPersonQuery } from '@state/person';
import { harDagerTilVurderingIPerioden } from '@utils/oppholdskrav';

/** RV_SØ_8 er rødt på periodene som har dager til vurdering, også i en AUU som ikke har noe eget grunnlag. */
export function useSkalViseOppholdskravvarselSomFeil(): boolean {
    const { data: person = null } = useFetchPersonQuery();
    const aktivPeriode = useActivePeriod(person);
    const inntektsforhold = useAktivtInntektsforhold(person);
    const { grunnlag } = useGrunnlagForLøpendeVilkårITilfellet(person, aktivPeriode);
    return (
        !!aktivPeriode && !!inntektsforhold && harDagerTilVurderingIPerioden(grunnlag, aktivPeriode, inntektsforhold)
    );
}
