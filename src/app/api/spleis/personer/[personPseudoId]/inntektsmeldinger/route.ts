import { NextRequest } from 'next/server';

import { stubEllerVideresendTilSpleis } from '@app/api/spleis/common';

type Params = { personPseudoId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const stubEllerVideresend = stubEllerVideresendTilSpleis<Params>(() => import('./stub').then((m) => m.stub));

export async function GET(request: NextRequest, context: { params: Promise<Params> }) {
    const { personPseudoId } = await context.params;
    if (!UUID.test(personPseudoId)) return new Response(null, { status: 400 });
    return stubEllerVideresend(request, context);
}
