import { vi } from 'vitest';

import { getGetAvviksvurderingForVilkarsgrunnlagQueryKey } from '@io/rest/generated/personer/personer';
import { getHentRefusjonerQueryKey } from '@io/rest/generated/spleis/refusjon/refusjon';
import { getHentVilkarsgrunnlagQueryKey } from '@io/rest/generated/spleis/vilkarsgrunnlag/vilkarsgrunnlag';
import { refetchPersondata } from '@state/person';
import { QueryClient, QueryKey } from '@tanstack/react-query';

const personPseudoId = 'f4fa2a9d-c41f-4ec0-85ca-4550dcab0321';

describe('refetchPersondata', () => {
    it('henter refusjonene og manglende avviksvurderinger på nytt, men ikke vilkårsgrunnlaget fra spleis', async () => {
        const queryClient = new QueryClient();
        const refusjoner = await iCachen(queryClient, getHentRefusjonerQueryKey(personPseudoId, '2026-01-01'), []);
        const manglendeAvviksvurdering = await iCachen(
            queryClient,
            getGetAvviksvurderingForVilkarsgrunnlagQueryKey(personPseudoId, 'c5f6e9a4-0000-0000-0000-000000000001'),
            { avviksvurdering: null },
        );
        const avviksvurdering = await iCachen(
            queryClient,
            getGetAvviksvurderingForVilkarsgrunnlagQueryKey(personPseudoId, 'c5f6e9a4-0000-0000-0000-000000000002'),
            { avviksvurdering: { avviksprosent: '4.0' } },
        );
        const vilkårsgrunnlag = await iCachen(
            queryClient,
            getHentVilkarsgrunnlagQueryKey(personPseudoId, 'c5f6e9a4-0000-0000-0000-000000000001'),
            {},
        );

        await refetchPersondata(queryClient, personPseudoId);

        expect(refusjoner).toHaveBeenCalledTimes(2);
        expect(manglendeAvviksvurdering).toHaveBeenCalledTimes(2);
        expect(avviksvurdering).toHaveBeenCalledTimes(1);
        expect(vilkårsgrunnlag).toHaveBeenCalledTimes(1);
    });
});

async function iCachen(queryClient: QueryClient, queryKey: QueryKey, data: unknown) {
    const queryFn = vi.fn().mockResolvedValue(data);
    await queryClient.fetchQuery({ queryKey, queryFn });
    return queryFn;
}
