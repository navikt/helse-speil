import { useEndringerForPeriode } from '@hooks/useEndringerForPeriode';
import {
    ApiArbeidsgiver,
    ApiInntektFraAOrdningen,
    ApiInntektskilde,
    ApiOmregnetArsinntekt,
    ApiSaksbildePerson,
} from '@io/rest/generated/spesialist.schemas';
import { OmregnetÅrsinntekt } from '@saksbilde/sykepengegrunnlag/inntekt/inntektOgRefusjon/OmregetÅrsinntekt';
import { OverstyrArbeidsforholdUtenSykdom } from '@saksbilde/sykepengegrunnlag/overstyring/OverstyrArbeidsforholdUtenSykdom';
import { Refusjonsoversikt } from '@saksbilde/sykepengegrunnlag/refusjon/Refusjonsoversikt';
import { useVilkårsgrunnlagISykefraværstilfellet } from '@saksbilde/sykepengegrunnlag/useVilkårsgrunnlagISykefraværstilfellet';
import {
    harSykefraværMedSkjæringstidspunkt,
    useLokaleRefusjonsopplysninger,
    useLokaltMånedsbeløp,
} from '@state/inntektsforhold/arbeidsgiver';
import { useOverstyringerForInntektsforhold } from '@state/overstyringer';
import { Refusjonsopplysning } from '@typer/overstyring';
import { DateString } from '@typer/shared';

import { ReadOnlyInntekt } from './ReadOnlyInntekt';
import { SisteTolvMånedersInntekt } from './SisteTolvMånedersInntekt';
import { useArbeidsforholdKanOverstyres } from './inntektOgRefusjonUtils';

interface InntektOgRefusjonVisningProps {
    person: ApiSaksbildePerson;
    skjæringstidspunkt: DateString;
    omregnetÅrsinntekt: ApiOmregnetArsinntekt | null;
    endret: boolean;
    refusjon?: Refusjonsopplysning[] | null;
    vilkårsgrunnlagId?: string | null;
    inntektFraAOrdningen?: ApiInntektFraAOrdningen[];
    erDeaktivert: boolean;
    inntekterForSammenligningsgrunnlag?: ApiInntektFraAOrdningen[];
    arbeidsgiver: ApiArbeidsgiver;
}

export const InntektOgRefusjonVisning = ({
    person,
    skjæringstidspunkt,
    omregnetÅrsinntekt,
    endret,
    refusjon,
    vilkårsgrunnlagId,
    inntektFraAOrdningen,
    erDeaktivert,
    inntekterForSammenligningsgrunnlag,
    arbeidsgiver,
}: InntektOgRefusjonVisningProps) => {
    const organisasjonsnummer = arbeidsgiver.organisasjonsnummer;

    const arbeidsforholdKanOverstyres = useArbeidsforholdKanOverstyres(
        person,
        skjæringstidspunkt,
        organisasjonsnummer,
        vilkårsgrunnlagId,
    );
    const overstyringer = useOverstyringerForInntektsforhold(arbeidsgiver);
    const { inntektsendringer } = useEndringerForPeriode(overstyringer, person);
    const lokaleRefusjonsopplysninger = useLokaleRefusjonsopplysninger(organisasjonsnummer, skjæringstidspunkt);
    const lokaltMånedsbeløp = useLokaltMånedsbeløp(organisasjonsnummer, skjæringstidspunkt);
    const utenSykefravær = !harSykefraværMedSkjæringstidspunkt(arbeidsgiver, skjæringstidspunkt);
    const erInntektskildeAordningen = omregnetÅrsinntekt?.kilde === ApiInntektskilde.AORDNINGEN;
    const { vilkårsgrunnlag } = useVilkårsgrunnlagISykefraværstilfellet(person, vilkårsgrunnlagId, skjæringstidspunkt);
    const skalVise12mnd828 =
        vilkårsgrunnlag?.type === 'ApiVilkårsgrunnlagSpleisV2' &&
        Number(vilkårsgrunnlag.avviksvurdering?.avviksprosent ?? 0) > 25;

    function finnInntektFraAOrdningen(): ApiInntektFraAOrdningen[] | undefined {
        if (
            erInntektskildeAordningen &&
            !skalVise12mnd828 &&
            omregnetÅrsinntekt?.inntektFraAOrdningen &&
            omregnetÅrsinntekt.inntektFraAOrdningen.length > 0
        ) {
            return omregnetÅrsinntekt.inntektFraAOrdningen;
        } else {
            return inntektFraAOrdningen;
        }
    }

    return (
        <>
            <ReadOnlyInntekt
                omregnetÅrsinntekt={omregnetÅrsinntekt}
                lokaltMånedsbeløp={lokaltMånedsbeløp}
                endret={endret}
                inntektsendringer={inntektsendringer}
            />
            <OmregnetÅrsinntekt
                omregnetÅrsintekt={omregnetÅrsinntekt?.belop}
                gap="space-96"
                harLokaltMånedsbeløp={lokaltMånedsbeløp != null}
            />
            {refusjon && refusjon.length !== 0 && (
                <Refusjonsoversikt refusjon={refusjon} lokaleRefusjonsopplysninger={lokaleRefusjonsopplysninger} />
            )}
            <SisteTolvMånedersInntekt
                skjæringstidspunkt={skjæringstidspunkt}
                inntektFraAOrdningen={finnInntektFraAOrdningen()}
                erAktivGhost={utenSykefravær && !erDeaktivert}
                inntekterForSammenligningsgrunnlag={inntekterForSammenligningsgrunnlag}
            />
            {(arbeidsforholdKanOverstyres || erDeaktivert) && (
                <OverstyrArbeidsforholdUtenSykdom
                    organisasjonsnummerAktivPeriode={organisasjonsnummer}
                    skjæringstidspunkt={skjæringstidspunkt}
                    arbeidsforholdErDeaktivert={erDeaktivert}
                    person={person}
                />
            )}
        </>
    );
};
