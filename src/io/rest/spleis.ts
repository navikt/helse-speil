import { getJson, postJson } from '@app/fetch/fetchClient';
import { useQuery } from '@tanstack/react-query';

import { withDefaultQueryOptions } from './defaultQueryOptions';

export type SpleisPersonRequest = {
    fødselsnummer: string;
};

export type SpleisVedtaksperiodeRequest = SpleisPersonRequest;

// Responsen inneholder flere felter (behandlinger, gjeldende m.m.), men vi typer bare det vi bruker
export type SpleisVedtaksperiode = {
    organisasjonsnummer: string;
    yrkesaktivitetstype: string;
    id: string;
    tilstand: string;
    skjæringstidspunkt: string;
    fom: string;
    tom: string;
    sykmeldingFom: string;
    sykmeldingTom: string;
    opprettet: string;
    oppdatert: string;
    vilkårsgrunnlag: { rettighetskategoriId: string } | null;
};

const postHentVedtaksperiode = (vedtaksperiodeId: string, fødselsnummer: string, signal?: AbortSignal) =>
    postJson<SpleisVedtaksperiode>(
        `/api/spleis/vedtaksperiode/${vedtaksperiodeId}`,
        { fødselsnummer } satisfies SpleisVedtaksperiodeRequest,
        { signal },
    );

export const getSpleisVedtaksperiodeQueryKey = (vedtaksperiodeId?: string, fødselsnummer?: string) =>
    ['/api/spleis/vedtaksperiode/{vedtaksperiodeId}', vedtaksperiodeId, fødselsnummer] as const;

export const useSpleisVedtaksperiodeQuery = (vedtaksperiodeId?: string, fødselsnummer?: string) =>
    useQuery(
        withDefaultQueryOptions({
            queryKey: getSpleisVedtaksperiodeQueryKey(vedtaksperiodeId, fødselsnummer),
            queryFn: ({ signal }) => postHentVedtaksperiode(vedtaksperiodeId!, fødselsnummer!, signal),
            enabled: !!vedtaksperiodeId && !!fødselsnummer,
        }),
    );

export function getSpleisHendelseQueryKey(meldingsreferanse?: string) {
    return ['/api/spleis/hendelse-json/{meldingsreferanse}', meldingsreferanse] as const;
}

export function useSpleisHendelseQuery(meldingsreferanse?: string) {
    return useQuery(
        withDefaultQueryOptions({
            queryKey: getSpleisHendelseQueryKey(meldingsreferanse),
            queryFn: ({ signal }) =>
                getJson<object>(`/api/spleis/hendelse-json/${encodeURIComponent(meldingsreferanse!)}`, { signal }),
            enabled: !!meldingsreferanse,
        }),
    );
}

export type SpleisInntektsmelding = {
    meldingsreferanseId: string;
    mottattDato: string;
    førsteFraværsdag: string | null;
    arbeidsgiverperioder: { fom: string; tom: string }[];
    inntektsdato: string | null;
    beregnetInntekt: number;
};

export function useSpleisInntektsmeldingerQuery(
    personPseudoId: string,
    fom: string,
    tom: string,
    organisasjonsnummer: string,
) {
    return useQuery(
        withDefaultQueryOptions({
            queryKey: [
                '/api/spleis/personer/{personPseudoId}/inntektsmeldinger',
                personPseudoId,
                fom,
                tom,
                organisasjonsnummer,
            ] as const,
            queryFn: ({ signal }) =>
                getJson<SpleisInntektsmelding[]>(
                    `/api/spleis/personer/${encodeURIComponent(personPseudoId)}/inntektsmeldinger?${new URLSearchParams({ fom, tom, organisasjonsnummer })}`,
                    { signal },
                ),
        }),
    );
}

export function useSpleisSerialisertPersonQuery(fødselsnummer?: string) {
    return useQuery(
        withDefaultQueryOptions({
            queryKey: ['/api/spleis/serialisert-person', fødselsnummer] as const,
            queryFn: ({ signal }) =>
                postJson<object>(
                    '/api/spleis/serialisert-person',
                    { fødselsnummer: fødselsnummer! } satisfies SpleisPersonRequest,
                    { signal },
                ),
            enabled: !!fødselsnummer,
        }),
    );
}
