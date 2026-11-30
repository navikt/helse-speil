import { ApiGrunnlagForLøpendeVilkårResponse, ApiUtfall } from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { ApiDag, ApiLøpendeVilkår, ApiSykdomsdagtype } from '@io/rest/generated/spesialist.schemas';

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

export function harDagerTilVurdering(grunnlag: ApiGrunnlagForLøpendeVilkårResponse | undefined): boolean {
    return (grunnlag?.dagerTilVurdering.length ?? 0) > 0;
}

const sykedagtyper: ApiSykdomsdagtype[] = [
    ApiSykdomsdagtype.SYKEDAG,
    ApiSykdomsdagtype.SYK_HELGEDAG,
    ApiSykdomsdagtype.SYKEDAG_NAV,
    ApiSykdomsdagtype.ARBEIDSGIVERDAG,
    ApiSykdomsdagtype.FORELDET_SYKEDAG,
    // Fjernes i navikt/sas-issues#348
    ApiSykdomsdagtype.SYK_UTENFOR_EOS,
];

function erSyk(dag: ApiDag): boolean {
    return sykedagtyper.includes(dag.sykdomsdagtype);
}
