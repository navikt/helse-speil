import { nullstillGraderteAndreYtelser } from '@app/api/andre-ytelser/andreYtelserMock';
import {
    ApiEndreGraderteAndreYtelserRequest,
    ApiGraderteAndreYtelser,
    ApiGraderteAndreYtelserEndring,
    ApiYtelsesfordeling,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { ApiHandlingType } from '@io/rest/generated/spesialist.schemas';
import { PersonMock } from '@spesialist-mock/storage/person';
import { SaksbehandlerhandlingMock } from '@spesialist-mock/storage/saksbehandlerhandling';

import { getStub, postStub } from './stub';

const personPseudoId = PersonMock.findPersonPseudoId('19886497256')!;
const vedtaksperiodeId = '77b462eb-0d6a-4ce1-a30f-107adccccaf4';
const behandlingId = '94926180-4e95-4879-8975-0a63b5659831';

const lagFordeling = (overstyringer: Partial<ApiYtelsesfordeling> = {}): ApiYtelsesfordeling => ({
    andreYtelserGrader: { FORELDREPENGER: 40 },
    sykdomsgrad: 30,
    arbeidsgrad: 30,
    sykdomsgradFørFordeling: 70,
    ...overstyringer,
});

const lagEndring = (overstyringer: Partial<ApiGraderteAndreYtelserEndring> = {}): ApiGraderteAndreYtelserEndring => ({
    datoer: ['2024-07-01'],
    ytelsesfordeling: lagFordeling(),
    begrunnelse: 'En begrunnelse',
    ...overstyringer,
});

const lagRequest = (
    overstyringer: Partial<ApiEndreGraderteAndreYtelserRequest> = {},
): ApiEndreGraderteAndreYtelserRequest => ({
    yrkesaktivitet: 'ARBEIDSTAKER',
    organisasjonsnummer: '967170232',
    versjon: null,
    vedtaksperiodeId,
    endringer: [lagEndring()],
    ...overstyringer,
});

const post = (body: ApiEndreGraderteAndreYtelserRequest, id = personPseudoId) =>
    postStub(
        new Request('http://localhost/api/andre-ytelser', { method: 'POST', body: JSON.stringify(body) }),
        Promise.resolve({ personPseudoId: id }),
    );

const get = (id = personPseudoId) => getStub(new Request('http://localhost'), Promise.resolve({ personPseudoId: id }));

const hent = async (): Promise<ApiGraderteAndreYtelser[]> => (await get()).json();

const lagre = async (body: ApiEndreGraderteAndreYtelserRequest): Promise<ApiGraderteAndreYtelser> => {
    expect((await post(body)).status).toBe(204);
    return (await hent()).find((it) => it.yrkesaktivitet === body.yrkesaktivitet)!;
};

describe('graderte andre ytelser-stub', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        nullstillGraderteAndreYtelser();
        SaksbehandlerhandlingMock.nullstill();
    });

    afterEach(() => vi.useRealTimers());

    it('lagrer en ny fordeling med versjonsnummer 1 og en hendelse uten fra-verdier', async () => {
        const graderteAndreYtelser = await lagre(lagRequest());

        expect(graderteAndreYtelser).toMatchObject({
            yrkesaktivitet: 'ARBEIDSTAKER',
            organisasjonsnummer: '967170232',
            versjonsnummer: 1,
            versjon: graderteAndreYtelser.versjonId,
            dager: [{ dato: '2024-07-01', ...lagFordeling(), begrunnelse: 'En begrunnelse' }],
        });
        expect(graderteAndreYtelser.events).toHaveLength(1);
        expect(graderteAndreYtelser.events[0]).toMatchObject({
            versjonsnummer: 1,
            versjonId: graderteAndreYtelser.versjonId,
            utfortAvSaksbehandlerIdent: 'S123456',
        });
        expect(graderteAndreYtelser.events[0]!.dager[0]).toMatchObject({
            fraAndreYtelserGrader: null,
            fraSykdomsgrad: null,
            fraArbeidsgrad: null,
            fraSykdomsgradFørFordeling: null,
        });
    });

    it('lagrer fordelinger per yrkesaktivitet', async () => {
        await lagre(lagRequest());
        await lagre(lagRequest({ yrkesaktivitet: 'SELVSTENDIG', organisasjonsnummer: null }));

        expect((await hent()).map((it) => it.yrkesaktivitet)).toEqual(['ARBEIDSTAKER', 'SELVSTENDIG']);
    });

    it('endrer bare dagene der endringen har virkning, og fyller inn fra-verdiene', async () => {
        await lagre(lagRequest({ endringer: [lagEndring({ datoer: ['2024-07-01', '2024-07-02'] })] }));

        const graderteAndreYtelser = await lagre(
            lagRequest({
                versjon: 1,
                endringer: [
                    lagEndring(),
                    lagEndring({
                        datoer: ['2024-07-02'],
                        ytelsesfordeling: lagFordeling({
                            andreYtelserGrader: { PLEIEPENGER: 20 },
                            sykdomsgrad: 40,
                            arbeidsgrad: 40,
                            sykdomsgradFørFordeling: 60,
                        }),
                    }),
                ],
            }),
        );

        expect(graderteAndreYtelser.versjonsnummer).toBe(2);
        expect(graderteAndreYtelser.dager).toHaveLength(2);
        expect(graderteAndreYtelser.events[1]!.dager).toEqual([
            {
                dato: '2024-07-02',
                andreYtelserGrader: { PLEIEPENGER: 20 },
                sykdomsgrad: 40,
                arbeidsgrad: 40,
                sykdomsgradFørFordeling: 60,
                begrunnelse: 'En begrunnelse',
                fraAndreYtelserGrader: { FORELDREPENGER: 40 },
                fraSykdomsgrad: 30,
                fraArbeidsgrad: 30,
                fraSykdomsgradFørFordeling: 70,
            },
        ]);
    });

    it('fjerner fordelingen fra en dag og viser dagen uten fordeling i hendelsen', async () => {
        await lagre(lagRequest({ endringer: [lagEndring({ datoer: ['2024-07-01', '2024-07-02'] })] }));

        const graderteAndreYtelser = await lagre(
            lagRequest({
                versjon: 1,
                endringer: [lagEndring({ datoer: ['2024-07-02'], ytelsesfordeling: null, begrunnelse: 'Fjernet' })],
            }),
        );

        expect(graderteAndreYtelser.dager.map((it) => it.dato)).toEqual(['2024-07-01']);
        expect(graderteAndreYtelser.events[1]!.dager).toEqual([
            {
                dato: '2024-07-02',
                andreYtelserGrader: {},
                sykdomsgrad: 70,
                arbeidsgrad: 30,
                sykdomsgradFørFordeling: 70,
                begrunnelse: 'Fjernet',
                fraAndreYtelserGrader: { FORELDREPENGER: 40 },
                fraSykdomsgrad: 30,
                fraArbeidsgrad: 30,
                fraSykdomsgradFørFordeling: 70,
            },
        ]);
    });

    it('svarer 204 uten ny versjon når forespørselen ikke endrer noe', async () => {
        await lagre(lagRequest());

        const response = await post(
            lagRequest({
                versjon: 1,
                endringer: [lagEndring(), lagEndring({ datoer: ['2024-07-02'], ytelsesfordeling: null })],
            }),
        );

        expect(response.status).toBe(204);
        expect((await hent())[0]).toMatchObject({ versjonsnummer: 1, events: [expect.anything()] });
        expect(
            SaksbehandlerhandlingMock.hentHandlinger(personPseudoId).filter(
                (it) => it.handlingType === ApiHandlingType.GRADERTE_ANDRE_YTELSER_ENDRET,
            ),
        ).toHaveLength(1);
    });

    it('svarer 204 uten å lagre noe når første forespørsel bare fjerner fordelinger', async () => {
        const response = await post(lagRequest({ endringer: [lagEndring({ ytelsesfordeling: null })] }));

        expect(response.status).toBe(204);
        expect(await hent()).toEqual([]);
    });

    it('registrerer en saksbehandlerhandling på behandlingen til vedtaksperioden, som krever totrinnsvurdering', async () => {
        const { versjonId } = await lagre(lagRequest());

        expect(
            SaksbehandlerhandlingMock.hentHandlinger(personPseudoId).find((it) => it.handlingId === versjonId),
        ).toMatchObject({
            handlingType: ApiHandlingType.GRADERTE_ANDRE_YTELSER_ENDRET,
            behandlingId,
            erDelAvAktivTotrinnsvurdering: true,
        });
    });

    it('svarer 409 UTDATERT_TILSTAND når versjonsnummeret ikke er det nyeste', async () => {
        await lagre(lagRequest());

        const response = await post(lagRequest({ versjon: 2 }));

        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({ status: 409, code: 'UTDATERT_TILSTAND' });
    });

    it('svarer 409 UTDATERT_TILSTAND når forespørselen mangler versjon og fordelingen finnes', async () => {
        await lagre(lagRequest());

        expect((await post(lagRequest())).status).toBe(409);
    });

    it.each([
        ['MANGLER_ENDRINGER', []],
        ['MANGLER_ENDRINGER', [lagEndring({ datoer: [] })]],
        ['OVERLAPPENDE_DATOER', [lagEndring(), lagEndring({ begrunnelse: 'Annen begrunnelse' })]],
        ['MANGLER_BEGRUNNELSE', [lagEndring({ begrunnelse: ' ' })]],
        ['MANGLER_BEGRUNNELSE', [lagEndring({ ytelsesfordeling: null, begrunnelse: '' })]],
        ['MANGLER_YTELSER', [lagEndring({ ytelsesfordeling: lagFordeling({ andreYtelserGrader: {} }) })]],
        [
            'GRAD_UTENFOR_GRENSER',
            [
                lagEndring({
                    ytelsesfordeling: lagFordeling({ sykdomsgradFørFordeling: 0, sykdomsgrad: 0, arbeidsgrad: 60 }),
                }),
            ],
        ],
        [
            'GRAD_UTENFOR_GRENSER',
            [
                lagEndring({
                    ytelsesfordeling: lagFordeling({
                        andreYtelserGrader: { FORELDREPENGER: 100 },
                        sykdomsgrad: 0,
                        arbeidsgrad: 0,
                    }),
                }),
            ],
        ],
        [
            'GRAD_UTENFOR_GRENSER',
            [lagEndring({ ytelsesfordeling: lagFordeling({ sykdomsgrad: 80, arbeidsgrad: -20 }) })],
        ],
        ['SUM_ER_IKKE_100', [lagEndring({ ytelsesfordeling: lagFordeling({ arbeidsgrad: 20 }) })]],
        ['ARBEIDSGRAD_OKER', [lagEndring({ ytelsesfordeling: lagFordeling({ sykdomsgrad: 20, arbeidsgrad: 40 }) })]],
    ] as const)('svarer 400 %s når endringene bryter reglene', async (code, endringer) => {
        const response = await post(lagRequest({ endringer: [...endringer] }));

        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ status: 400, code });
        expect(await hent()).toEqual([]);
    });

    it('svarer 404 når personen ikke finnes', async () => {
        expect((await post(lagRequest(), 'finnes-ikke')).status).toBe(404);
        expect((await get('finnes-ikke')).status).toBe(404);
    });
});
