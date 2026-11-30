import { hentGrunnlag } from '@app/api/avslagsdager/avslagsdagerMock';

export async function stub(
    _request: Request,
    params: Promise<{ personPseudoId: string; grunnlagForLopendeVilkarId: string }>,
) {
    const { personPseudoId, grunnlagForLopendeVilkarId } = await params;
    const grunnlag = hentGrunnlag(personPseudoId, grunnlagForLopendeVilkarId);
    if (!grunnlag) return new Response(null, { status: 404 });
    return Response.json(grunnlag);
}
