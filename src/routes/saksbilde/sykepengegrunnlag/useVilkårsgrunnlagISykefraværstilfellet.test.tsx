import mockRouter from 'next-router-mock';
import { Mock, vi } from 'vitest';

import { ApiAvviksvurderingForVilkarsgrunnlag } from '@io/rest/generated/spesialist.schemas';
import { ApiArbeidsgiverrefusjon, ApiVilkarsgrunnlag } from '@io/rest/generated/spleis/spleis.schemas';
import { useVilkårsgrunnlagISykefraværstilfellet } from '@saksbilde/sykepengegrunnlag/useVilkårsgrunnlagISykefraværstilfellet';
import { useNyttSaksbildeoppsett } from '@state/toggles';
import { enPerson } from '@test-data/person';
import { etSpleisgrunnlag } from '@test-data/spleisVilkarsgrunnlag';
import { etVilkårsgrunnlagFraSpleis } from '@test-data/vilkårsgrunnlag';
import { renderHook, waitFor } from '@test-utils';

import { fetchMock, jsonResponse } from '../../../../vitest.setup';

vi.mock('@state/toggles', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@state/toggles')>()),
    useNyttSaksbildeoppsett: vi.fn(),
}));

const personPseudoId = 'f4fa2a9d-c41f-4ec0-85ca-4550dcab0321';
const skjæringstidspunkt = '2026-01-01';
const grunnlag = etSpleisgrunnlag();
const refusjoner: ApiArbeidsgiverrefusjon[] = [
    {
        arbeidsgiver: '987654321',
        refusjonsopplysninger: [
            { fom: '2026-01-01', tom: null, belop: 40000, meldingsreferanseId: 'a1b2c3d4-0000-0000-0000-000000000000' },
        ],
    },
];
const avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag = {
    avviksvurdering: {
        avviksprosent: '4.0',
        beregningsgrunnlag: '480000',
        sammenligningsgrunnlag: '500000',
        sammenligningsgrunnlagPerArbeidsgiver: [
            { arbeidsgiver: '987654321', belop: '500000', inntektFraAOrdningen: [] },
        ],
    },
};

describe('useVilkårsgrunnlagISykefraværstilfellet', () => {
    beforeEach(() => mockRouter.setCurrentUrl(`/person/${personPseudoId}`));
    afterEach(() => vi.clearAllMocks());

    describe('med toggelen på', () => {
        beforeEach(() => (useNyttSaksbildeoppsett as Mock).mockReturnValue(true));

        it('henter grunnlaget, refusjonene og avviksvurderingen og setter dem sammen', async () => {
            svarMed({ grunnlag, refusjoner, avviksvurdering });

            const { result } = renderHook(() =>
                useVilkårsgrunnlagISykefraværstilfellet(enPerson(), grunnlag.id, skjæringstidspunkt),
            );

            await waitFor(() => expect(result.current.vilkårsgrunnlag).not.toBeNull());
            expect(result.current.vilkårsgrunnlag).toMatchObject({
                type: 'ApiVilkårsgrunnlagSpleisV2',
                id: grunnlag.id,
                arbeidsgiverrefusjoner: refusjoner,
                avviksvurdering: { avviksprosent: '4.0' },
            });
            expect(hentedeUrler()).toEqual(
                expect.arrayContaining([
                    `/api/spleis/personer/${personPseudoId}/vilkarsgrunnlag/${grunnlag.id}`,
                    `/api/spleis/personer/${personPseudoId}/sykefravaerstilfeller/${skjæringstidspunkt}/refusjoner`,
                    `/api/spesialist/personer/${personPseudoId}/vilkarsgrunnlag/${grunnlag.id}/avviksvurdering`,
                ]),
            );
        });

        it('henter det nye grunnlaget når perioden får en ny vilkarsgrunnlagId', async () => {
            const nyttGrunnlag = etSpleisgrunnlag({
                id: 'e8b2d3c4-5f6a-4b7c-9d0e-1f2a3b4c5d6e',
                sykepengegrunnlag: 600000,
            });
            fetchMock.mockImplementation((input) => {
                const url = String(input);
                if (url.endsWith('/avviksvurdering')) return Promise.resolve(jsonResponse(avviksvurdering));
                if (url.endsWith('/refusjoner')) return Promise.resolve(jsonResponse(refusjoner));
                if (url.endsWith(nyttGrunnlag.id)) return Promise.resolve(jsonResponse(nyttGrunnlag));
                return Promise.resolve(jsonResponse(grunnlag));
            });

            const { result, rerender } = renderHook(
                ({ id }) => useVilkårsgrunnlagISykefraværstilfellet(enPerson(), id, skjæringstidspunkt),
                { initialProps: { id: grunnlag.id } },
            );
            await waitFor(() => expect(result.current.vilkårsgrunnlag?.id).toBe(grunnlag.id));

            rerender({ id: nyttGrunnlag.id });

            await waitFor(() => expect(result.current.vilkårsgrunnlag?.id).toBe(nyttGrunnlag.id));
            expect(result.current.vilkårsgrunnlag?.sykepengegrunnlag).toBe(600000);
        });

        it('gir grunnlaget uten refusjoner når spleis ikke finner sykefraværstilfellet, slik som når det er annullert', async () => {
            svarMed({ grunnlag, refusjoner: null, avviksvurdering });

            const { result } = renderHook(() =>
                useVilkårsgrunnlagISykefraværstilfellet(enPerson(), grunnlag.id, skjæringstidspunkt),
            );

            await waitFor(() => expect(result.current.isLoading).toBe(false));
            expect(result.current.isError).toBe(false);
            expect(result.current.vilkårsgrunnlag).toMatchObject({ id: grunnlag.id, arbeidsgiverrefusjoner: [] });
        });

        it('viser ingenting når spleis ikke finner grunnlaget', async () => {
            fetchMock.mockImplementation((input) => {
                const url = String(input);
                if (url.endsWith('/avviksvurdering')) return Promise.resolve(jsonResponse(avviksvurdering));
                if (url.endsWith('/refusjoner')) return Promise.resolve(jsonResponse(refusjoner));
                return Promise.resolve(jsonResponse({ status: 404, title: 'Not Found' }, 404));
            });

            const { result } = renderHook(() =>
                useVilkårsgrunnlagISykefraværstilfellet(enPerson(), grunnlag.id, skjæringstidspunkt),
            );

            await waitFor(() => expect(result.current.isLoading).toBe(false));
            expect(result.current).toEqual({ vilkårsgrunnlag: null, isLoading: false, isError: false });
        });
    });

    describe('med toggelen av', () => {
        beforeEach(() => (useNyttSaksbildeoppsett as Mock).mockReturnValue(false));

        it('leser grunnlaget fra saksbildet uten å hente noe', () => {
            const fraSaksbildet = etVilkårsgrunnlagFraSpleis();
            const person = enPerson({ vilkarsgrunnlagV2: [fraSaksbildet] });

            const { result } = renderHook(() =>
                useVilkårsgrunnlagISykefraværstilfellet(person, fraSaksbildet.id, skjæringstidspunkt),
            );

            expect(result.current).toEqual({ vilkårsgrunnlag: fraSaksbildet, isLoading: false, isError: false });
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });
});

function svarMed({
    grunnlag,
    refusjoner,
    avviksvurdering,
}: {
    grunnlag: ApiVilkarsgrunnlag;
    refusjoner: ApiArbeidsgiverrefusjon[] | null;
    avviksvurdering: ApiAvviksvurderingForVilkarsgrunnlag;
}) {
    fetchMock.mockImplementation((input) => {
        const url = String(input);
        if (url.endsWith('/avviksvurdering')) return Promise.resolve(jsonResponse(avviksvurdering));
        if (url.endsWith('/refusjoner')) {
            return Promise.resolve(refusjoner ? jsonResponse(refusjoner) : jsonResponse({ status: 404 }, 404));
        }
        if (url.includes('/vilkarsgrunnlag/')) return Promise.resolve(jsonResponse(grunnlag));
        return Promise.resolve(jsonResponse(undefined, 404));
    });
}

function hentedeUrler(): string[] {
    return fetchMock.mock.calls.map(([input]) => String(input));
}
