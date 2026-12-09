import {
    ApiGrunnlagForLøpendeVilkårResponse,
    ApiLøpendeVilkår,
    ApiUtfall,
    ApiYrkesaktivitet,
} from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { ApiDag, ApiSykdomsdagtype } from '@io/rest/generated/spesialist.schemas';
import { Inntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { isArbeidsgiver } from '@utils/typeguards';

export const manglerVurderingAvOppholdskravTekst =
    'Du må vurdere oppholdskravet for dagene med utlandsopphold før du kan godkjenne.';

export const grunnlagForLøpendeVilkårFeiletTekst = 'Kunne ikke hente dagene med utlandsopphold. Prøv igjen senere.';

export type Oppholdskravstatus =
    | { type: 'TIL_VURDERING' }
    | { type: 'OPPGITT_OPPHOLD' }
    | { type: 'VURDERT'; utfall: ApiUtfall };

// Grunnlaget gjelder personen. En dato til vurdering må vurderes hos yrkesaktiviteter der dagen er syk, samme regel som i sp-avslagsdager.
export function oppholdskravstatus(
    grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined,
    dag: ApiDag,
): Oppholdskravstatus | undefined {
    if (!grunnlag) return undefined;
    if (erSyk(dag) && grunnlag.dagerTilVurdering.some(({ dato }) => dato === dag.dato))
        return { type: 'TIL_VURDERING' };
    const vurdering = grunnlag.vurderteDager.find(
        ({ dato, vilkår }) => dato === dag.dato && vilkår === ApiLøpendeVilkår.OPPHOLDSKRAV,
    );
    if (vurdering) return { type: 'VURDERT', utfall: vurdering.utfall };
    if (grunnlag.dagerMedOppgittUtlandsopphold.some(({ dato }) => dato === dag.dato))
        return { type: 'OPPGITT_OPPHOLD' };
    return undefined;
}

// Samme regel som sperren i Spesialist: senere dager sperrer perioden de hører til
export function harDagerTilVurderingTilOgMed(
    grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined,
    tom: string,
): boolean {
    return grunnlag?.dagerTilVurdering.some(({ dato }) => dato <= tom) ?? false;
}

// Samme regel som Spesialist bruker for å legge RV_SØ_8 på en periode
export function harDagerTilVurderingIPerioden(
    grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined,
    periode: { fom: string; tom: string },
    inntektsforhold: Inntektsforhold,
): boolean {
    return (
        grunnlag?.dagerTilVurdering.some(
            ({ dato, yrkesaktiviteterTilVurdering }) =>
                periode.fom <= dato &&
                dato <= periode.tom &&
                yrkesaktiviteterTilVurdering.some((yrkesaktivitet) => gjelder(yrkesaktivitet, inntektsforhold)),
        ) ?? false
    );
}

function gjelder(yrkesaktivitet: ApiYrkesaktivitet, inntektsforhold: Inntektsforhold): boolean {
    return isArbeidsgiver(inntektsforhold)
        ? yrkesaktivitet.organisasjonsnummer === inntektsforhold.organisasjonsnummer
        : yrkesaktivitet.yrkesaktivitetstype === 'SELVSTENDIG';
}

const sykedagtyper: ApiSykdomsdagtype[] = [
    ApiSykdomsdagtype.SYKEDAG,
    ApiSykdomsdagtype.SYK_HELGEDAG,
    ApiSykdomsdagtype.SYKEDAG_NAV,
    ApiSykdomsdagtype.ARBEIDSGIVERDAG,
    ApiSykdomsdagtype.FORELDET_SYKEDAG,
];

function erSyk(dag: ApiDag): boolean {
    return sykedagtyper.includes(dag.sykdomsdagtype);
}
