import { ReactElement } from 'react';

import { LocalAlert } from '@navikt/ds-react';

import { ErrorBoundary } from '@components/ErrorBoundary';
import { ApiBeregnetPeriode, ApiGhostPeriode, ApiSaksbildePerson } from '@io/rest/generated/spesialist.schemas';
import { SykepengegrunnlagSkeleton } from '@saksbilde/sykepengegrunnlag/SykepengegrunnlagSkeleton';
import { SykepengegrunnlagSelvstendig } from '@saksbilde/sykepengegrunnlag/sykepengegrunnlagvisninger/spleis/selvstendig/SykepengegrunnlagSelvstendig';
import { useVilkårsgrunnlagISykefraværstilfellet } from '@saksbilde/sykepengegrunnlag/useVilkårsgrunnlagISykefraværstilfellet';
import { useAktivtInntektsforhold } from '@state/inntektsforhold/inntektsforhold';
import { isArbeidsgiver, isBeregnetPeriode, isSelvstendigNaering } from '@utils/typeguards';

import { SykepengegrunnlagFraInfogtrygd } from './sykepengegrunnlagvisninger/infotrygd/SykepengegrunnlagFraInfotrygd';
import { SykepengegrunnlagFraSpleis } from './sykepengegrunnlagvisninger/spleis/SykepengegrunnlagFraSpleis';

type SykepengegrunnlagProps = {
    person: ApiSaksbildePerson;
    periode: ApiBeregnetPeriode | ApiGhostPeriode;
};

const SykepengegrunnlagContainer = ({ person, periode }: SykepengegrunnlagProps): ReactElement | null => {
    const { vilkårsgrunnlag, isLoading, isError } = useVilkårsgrunnlagISykefraværstilfellet(
        person,
        periode.vilkarsgrunnlagId,
        periode.skjaeringstidspunkt,
    );
    const inntektsforhold = useAktivtInntektsforhold(person);

    if (!inntektsforhold) return null;
    if (isLoading) return <SykepengegrunnlagSkeleton />;
    if (isError) return <SykepengegrunnlagError />;

    switch (vilkårsgrunnlag?.type) {
        case 'ApiVilkårsgrunnlagSpleisV2':
            if (isArbeidsgiver(inntektsforhold)) {
                return (
                    <SykepengegrunnlagFraSpleis
                        key={`${vilkårsgrunnlag.id}-${inntektsforhold.organisasjonsnummer}`}
                        vilkårsgrunnlag={vilkårsgrunnlag}
                        organisasjonsnummer={inntektsforhold.organisasjonsnummer}
                        data-testid="ubehandlet-sykepengegrunnlag"
                        person={person}
                        periode={periode}
                    />
                );
            } else if (isSelvstendigNaering(inntektsforhold) && isBeregnetPeriode(periode)) {
                return (
                    <SykepengegrunnlagSelvstendig
                        vilkårsgrunnlag={vilkårsgrunnlag}
                        beregnetPeriode={periode}
                        person={person}
                    />
                );
            }
            return null;
        case 'ApiVilkårsgrunnlagInfotrygdV2':
            if (isArbeidsgiver(inntektsforhold)) {
                return (
                    <SykepengegrunnlagFraInfogtrygd
                        person={person}
                        vilkårsgrunnlag={vilkårsgrunnlag}
                        organisasjonsnummer={inntektsforhold.organisasjonsnummer}
                        navn={inntektsforhold.navn}
                    />
                );
            }
            return null;
        case undefined:
            return null;
    }
};

const SykepengegrunnlagError = (): ReactElement => (
    <LocalAlert status="error" size="small">
        Noe gikk galt. Kan ikke vise sykepengegrunnlag for denne perioden.
    </LocalAlert>
);

export const Sykepengegrunnlag = ({ person, periode }: SykepengegrunnlagProps): ReactElement => (
    <ErrorBoundary fallback={<SykepengegrunnlagError />}>
        <SykepengegrunnlagContainer person={person} periode={periode} />
    </ErrorBoundary>
);
