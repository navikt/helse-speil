import { Mock } from 'vitest';

import {
    ApiDagTilVurdering,
    ApiGrunnlagForLøpendeVilkårResponse,
    ApiYrkesaktivitet,
} from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { useGetGrunnlagForLøpendeVilkårBehandler } from '@io/rest/generated/avslagsdager/avslagsdager/avslagsdager';
import { useActivePeriod } from '@state/periode';
import { useFetchPersonQuery } from '@state/person';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';
import { renderHook } from '@test-utils';

import { useSkalViseOppholdskravvarselSomFeil } from './useSkalViseOppholdskravvarselSomFeil';

vi.mock('next/navigation', () => ({ useParams: () => ({ personPseudoId: 'en-person' }) }));
vi.mock('@state/person', () => ({ useFetchPersonQuery: vi.fn() }));
vi.mock('@state/periode', () => ({ useActivePeriod: vi.fn() }));
vi.mock('@io/rest/generated/avslagsdager/avslagsdager/avslagsdager', () => ({
    useGetGrunnlagForLøpendeVilkårBehandler: vi.fn(),
}));

const A1 = '111111111';
const A2 = '222222222';

describe('useSkalViseOppholdskravvarselSomFeil', () => {
    const auu = enUberegnetPeriode({ fom: '2020-01-01', tom: '2020-01-16' });
    const forlengelse = enBeregnetPeriode({
        fom: '2020-01-17',
        tom: '2020-01-31',
        grunnlagForLøpendeVilkårId: 'grunnlag',
    });
    const a2Periode = enBeregnetPeriode({
        fom: '2020-01-01',
        tom: '2020-01-31',
        grunnlagForLøpendeVilkårId: 'grunnlag',
    });

    beforeEach(() => {
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [forlengelse, auu] })] }).medOrganisasjonsnummer(
                A1,
            ),
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [a2Periode] })] }).medOrganisasjonsnummer(A2),
        ]);
        (useFetchPersonQuery as Mock).mockReturnValue({ data: person });
    });

    it('viser varselet som feil i en AUU når tilfellets grunnlag har en dag til vurdering i AUU-en', () => {
        aktivPeriode(auu);
        dagerTilVurdering(dag('2020-01-10', arbeidstaker(A1)));

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(true);
        expect(useGetGrunnlagForLøpendeVilkårBehandler).toHaveBeenCalledWith('en-person', 'grunnlag', {
            query: { enabled: true },
        });
    });

    it('viser ikke varselet som feil når dagen til vurdering er utenfor perioden', () => {
        aktivPeriode(forlengelse);
        dagerTilVurdering(dag('2020-01-10', arbeidstaker(A1)));

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(false);
    });

    it('viser ikke varselet som feil når dagen bare er til vurdering for en annen arbeidsgiver', () => {
        aktivPeriode(auu);
        dagerTilVurdering(dag('2020-01-10', arbeidstaker(A2)));

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(false);
    });

    it('viser varselet som feil hos arbeidsgiveren dagen er til vurdering for', () => {
        aktivPeriode(a2Periode);
        dagerTilVurdering(dag('2020-01-10', arbeidstaker(A2)));

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(true);
    });

    it('viser varselet som feil for selvstendig når dagen er til vurdering for selvstendig', () => {
        const selvstendigPeriode = enBeregnetPeriode({
            fom: '2020-01-01',
            tom: '2020-01-31',
            grunnlagForLøpendeVilkårId: 'grunnlag',
        });
        (useFetchPersonQuery as Mock).mockReturnValue({
            data: enPerson({
                selvstendigNaering: { behandlinger: [enBehandling({ perioder: [selvstendigPeriode] })] },
            }),
        });
        aktivPeriode(selvstendigPeriode);
        dagerTilVurdering(dag('2020-01-10', { yrkesaktivitetstype: 'SELVSTENDIG', organisasjonsnummer: null }));

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(true);
    });

    it('viser ikke varselet som feil når grunnlaget ikke har dager til vurdering', () => {
        aktivPeriode(auu);
        dagerTilVurdering();

        const { result } = renderHook(() => useSkalViseOppholdskravvarselSomFeil());

        expect(result.current).toBe(false);
    });
});

function aktivPeriode(periode: ReturnType<typeof enUberegnetPeriode> | ReturnType<typeof enBeregnetPeriode>) {
    (useActivePeriod as Mock).mockReturnValue(periode);
}

function arbeidstaker(organisasjonsnummer: string): ApiYrkesaktivitet {
    return { yrkesaktivitetstype: 'ARBEIDSTAKER', organisasjonsnummer };
}

function dag(dato: string, ...yrkesaktiviteterTilVurdering: ApiYrkesaktivitet[]): ApiDagTilVurdering {
    return { dato, kilder: [], yrkesaktiviteterTilVurdering };
}

function dagerTilVurdering(...dager: ApiDagTilVurdering[]) {
    const grunnlag = { dagerTilVurdering: dager } as unknown as ApiGrunnlagForLøpendeVilkårResponse;
    (useGetGrunnlagForLøpendeVilkårBehandler as Mock).mockReturnValue({ data: grunnlag, isError: false });
}
