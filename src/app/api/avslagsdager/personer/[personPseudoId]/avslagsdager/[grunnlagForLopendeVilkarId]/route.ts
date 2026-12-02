import { stubEllerVideresendTilAvslagsdager } from '@app/api/avslagsdager/common';

export const GET = stubEllerVideresendTilAvslagsdager<{ personPseudoId: string; grunnlagForLopendeVilkarId: string }>(
    () => import('./stub').then((m) => m.stub),
);
