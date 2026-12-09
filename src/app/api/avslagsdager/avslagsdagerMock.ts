import dayjs from 'dayjs';

import { unntakAndreLeddLabels } from '@form-schemas/oppholdskravSkjema';
import {
    ApiDagTilVurdering,
    ApiGrunnlagForLøpendeVilkårResponse,
    ApiLøpendeVilkår,
    ApiOppholdskravvurderingRequest,
    ApiPeriode,
    ApiUtfall,
} from '@io/rest/generated/avslagsdager/avslagsdager.schemas';
import { Handlingsvisning } from '@io/rest/handlingsvisning';
import { PersonMock } from '@spesialist-mock/storage/person';
import { MANUELT_VURDERT_OPPHOLDSKRAV_HANDLING_ID } from '@spesialist-mock/storage/saksbehandlerhandling';
import { uuidV5 } from '@spesialist-mock/uuidV5';
import { NORSK_DATOFORMAT } from '@utils/date';

const GRUNNLAG_NAMESPACE = '6f1c2d4e-8a3b-4c5d-9e7f-1a2b3c4d5e6f';

type Lagringsresultat = { type: 'OK'; vurderingId: string } | { type: 'FEIL'; tittel: string };

export function lagreOppholdskravvurdering(
    personPseudoId: string,
    request: ApiOppholdskravvurderingRequest,
): Lagringsresultat {
    const feil = valider(request);
    if (feil) return { type: 'FEIL', tittel: feil };

    const vurderingId = crypto.randomUUID();
    visninger.set(vurderingId, tilVisning(request));
    vurderDager(personPseudoId, request, vurderingId);
    return { type: 'OK', vurderingId };
}

// Spleis har et grunnlag for hver beregnede periode. Testpersoner uten grunnlag får et tomt, med stabil ID.
export function sørgForGrunnlag(personPseudoId: string, behandlingId: string, periode: ApiPeriode): string {
    const id = uuidV5(behandlingId, GRUNNLAG_NAMESPACE);
    if (!grunnlag.has(id)) {
        grunnlag.set(id, {
            personPseudoId,
            grunnlag: {
                grunnlagForLøpendeVilkårId: id,
                periode,
                dagerMedOppgittUtlandsopphold: [],
                dagerTilVurdering: [],
                vurderteDager: [],
            },
        });
    }
    return id;
}

export function hentGrunnlag(
    personPseudoId: string,
    grunnlagForLøpendeVilkårId: string,
): ApiGrunnlagForLøpendeVilkårResponse | undefined {
    const lagret = grunnlag.get(grunnlagForLøpendeVilkårId);
    return lagret?.personPseudoId === personPseudoId ? lagret.grunnlag : undefined;
}

// Spleis beregner på nytt etter en vurdering og får et nytt grunnlag med ny ID. Saksbildet viser den nyeste.
export function gjeldendeGrunnlagForLøpendeVilkårId(grunnlagForLøpendeVilkårId: string): string {
    const nyere = erstattetAv.get(grunnlagForLøpendeVilkårId);
    return nyere ? gjeldendeGrunnlagForLøpendeVilkårId(nyere) : grunnlagForLøpendeVilkårId;
}

export function avslåtteDager(grunnlagForLøpendeVilkårId: string): string[] {
    return (grunnlag.get(grunnlagForLøpendeVilkårId)?.grunnlag.vurderteDager ?? [])
        .filter(({ utfall }) => utfall === ApiUtfall.IkkeOppfylt)
        .map(({ dato }) => dato);
}

export function nullstillGrunnlag() {
    grunnlag.clear();
    erstattetAv.clear();
    grunnlag.set(MINIMALISTISK_AROMA_GRUNNLAG_ID, minimalistiskAromaGrunnlag());
}

export function hentVisning(handlingId: string): Handlingsvisning | undefined {
    return visninger.get(handlingId);
}

// Samme felter og format som sp-avslagsdager svarer med
const visninger = new Map<string, Handlingsvisning>([
    [
        MANUELT_VURDERT_OPPHOLDSKRAV_HANDLING_ID,
        {
            felter: [
                { type: 'TEKST', tittel: 'Oppholdskrav', tekst: 'Ikke oppfylt' },
                { type: 'TEKST', tittel: 'EØS-borger', tekst: 'Ja' },
                { type: 'TEKST', tittel: 'Opphold i Norge, EØS eller avtaleland', tekst: 'Nei' },
                { type: 'TEKST', tittel: 'Unntak i andre ledd', tekst: 'Nei' },
                { type: 'TEKST', tittel: 'Godkjent opphold utenfor Norge i inntil fire uker', tekst: 'Nei' },
                { type: 'LISTE', tittel: 'Dager', elementer: ['15.07.2024–19.07.2024', '22.07.2024'] },
                { type: 'LISTE', tittel: 'Journalposter', elementer: ['453912345'] },
                {
                    type: 'TEKST',
                    tittel: 'Begrunnelse',
                    tekst: 'Personen oppholdt seg utenfor EØS i perioden, og ingen av unntakene gjelder.',
                },
            ],
        },
    ],
]);

// Samme regler og titler som sp-avslagsdager
function valider(request: ApiOppholdskravvurderingRequest): string | undefined {
    if (request.dager.length === 0) return 'Dager må oppgis';
    if (request.fritekstbegrunnelse.trim() === '') return 'Fritekstbegrunnelse må oppgis';
    if (request.oppholdIGodkjentOmråde) return undefined;
    if (request.unntakAndreLedd == null) return 'Må svare på om et av unntakene i andre ledd gjelder';
    if (request.unntakAndreLedd === 'INGEN' && request.godkjentOppholdInntilFireUker == null)
        return 'Må svare på om oppholdet er godkjent for inntil fire uker';
    return undefined;
}

// Svar på spørsmål som ikke ble stilt, er utelatt, slik sp-avslagsdager gjør ved lagring
function tilVisning(request: ApiOppholdskravvurderingRequest): Handlingsvisning {
    const { eøsBorger, oppholdIGodkjentOmråde, unntakAndreLedd, godkjentOppholdInntilFireUker } = request;
    const felter: Handlingsvisning['felter'] = [
        { type: 'TEKST', tittel: 'Oppholdskrav', tekst: erOppfylt(request) ? 'Oppfylt' : 'Ikke oppfylt' },
        { type: 'TEKST', tittel: 'EØS-borger', tekst: jaNei(eøsBorger) },
        {
            type: 'TEKST',
            tittel: eøsBorger ? 'Opphold i Norge, EØS eller avtaleland' : 'Opphold i Norge',
            tekst: jaNei(oppholdIGodkjentOmråde),
        },
    ];
    if (!oppholdIGodkjentOmråde && unntakAndreLedd) {
        felter.push({ type: 'TEKST', tittel: 'Unntak i andre ledd', tekst: unntakAndreLeddLabels[unntakAndreLedd] });
        if (unntakAndreLedd === 'INGEN' && godkjentOppholdInntilFireUker != null) {
            felter.push({
                type: 'TEKST',
                tittel: 'Godkjent opphold utenfor Norge i inntil fire uker',
                tekst: jaNei(godkjentOppholdInntilFireUker),
            });
        }
    }
    felter.push({ type: 'LISTE', tittel: 'Dager', elementer: sammenhengendePerioder(request.dager) });
    if (request.journalpostId.length > 0) {
        felter.push({ type: 'LISTE', tittel: 'Journalposter', elementer: request.journalpostId });
    }
    felter.push({ type: 'TEKST', tittel: 'Begrunnelse', tekst: request.fritekstbegrunnelse });
    return { felter };
}

function erOppfylt(request: ApiOppholdskravvurderingRequest): boolean {
    return (
        request.oppholdIGodkjentOmråde ||
        request.unntakAndreLedd === 'MEDLEM_ETTER_2_5_2_6_2_8' ||
        request.unntakAndreLedd === 'INNLAGT_I_HELSEINSTITUSJON' ||
        request.godkjentOppholdInntilFireUker === true
    );
}

function sammenhengendePerioder(dager: string[]): string[] {
    const sorterte = [...dager].sort().map((dag) => dayjs(dag));
    const perioder: { fom: dayjs.Dayjs; tom: dayjs.Dayjs }[] = [];
    for (const dag of sorterte) {
        const forrige = perioder.at(-1);
        if (forrige && forrige.tom.add(1, 'day').isSame(dag, 'day')) forrige.tom = dag;
        else perioder.push({ fom: dag, tom: dag });
    }
    return perioder.map(({ fom, tom }) =>
        fom.isSame(tom, 'day')
            ? fom.format(NORSK_DATOFORMAT)
            : `${fom.format(NORSK_DATOFORMAT)}–${tom.format(NORSK_DATOFORMAT)}`,
    );
}

function jaNei(svar: boolean): string {
    return svar ? 'Ja' : 'Nei';
}

// Testpersonen minimalistisk_aroma har perioden 01.04.2023–30.04.2023 med dager utenfor EØS
export const MINIMALISTISK_AROMA_GRUNNLAG_ID = 'a5b7f3d2-4c1e-4f6a-9b8d-2e3f4a5b6c7d';

const grunnlag = new Map<string, { personPseudoId: string | null; grunnlag: ApiGrunnlagForLøpendeVilkårResponse }>([
    [MINIMALISTISK_AROMA_GRUNNLAG_ID, minimalistiskAromaGrunnlag()],
]);

const erstattetAv = new Map<string, string>();

function minimalistiskAromaGrunnlag() {
    const dager: ApiDagTilVurdering[] = ['20', '21', '22', '23', '24', '25'].map((dag) => ({
        dato: `2023-04-${dag}`,
        kilder: [
            {
                søknadMeldingsreferanseId: '296160d4-ced3-44b2-a253-5c5b8979ccac',
                yrkesaktivitetstype: 'ARBEIDSTAKER',
                organisasjonsnummer: '972674818',
            },
        ],
        yrkesaktiviteterTilVurdering: [{ yrkesaktivitetstype: 'ARBEIDSTAKER', organisasjonsnummer: '972674818' }],
    }));
    return {
        personPseudoId: PersonMock.findPersonPseudoId('2407074650987'),
        grunnlag: {
            grunnlagForLøpendeVilkårId: MINIMALISTISK_AROMA_GRUNNLAG_ID,
            periode: { fom: '2023-04-01', tom: '2023-04-30' },
            dagerMedOppgittUtlandsopphold: dager,
            dagerTilVurdering: dager,
            vurderteDager: [],
        },
    };
}

// Grunnlagene er uforanderlige. En vurdering gir et nytt grunnlag for hvert gjeldende grunnlag for personen med de
// vurderte dagene. Som i sp-avslagsdager gjelder vurderingen alle dagene i perioden, ikke bare dager med oppgitt opphold.
function vurderDager(personPseudoId: string, request: ApiOppholdskravvurderingRequest, vurderingId: string) {
    const utfall = erOppfylt(request) ? ApiUtfall.Oppfylt : ApiUtfall.IkkeOppfylt;
    const gjeldende = [...grunnlag.entries()].filter(
        ([id, lagret]) => !erstattetAv.has(id) && lagret.personPseudoId === personPseudoId,
    );
    for (const [id, { grunnlag: forrige }] of gjeldende) {
        const { fom, tom } = forrige.periode;
        const vurderte = request.dager.filter((dato) => dato >= fom && dato <= tom);
        if (vurderte.length === 0) continue;
        const nyId = crypto.randomUUID();
        grunnlag.set(nyId, {
            personPseudoId,
            grunnlag: {
                ...forrige,
                grunnlagForLøpendeVilkårId: nyId,
                dagerTilVurdering: forrige.dagerTilVurdering.filter(({ dato }) => !request.dager.includes(dato)),
                vurderteDager: [
                    ...forrige.vurderteDager.filter(({ dato }) => !request.dager.includes(dato)),
                    ...vurderte.map((dato) => ({
                        dato,
                        vilkår: ApiLøpendeVilkår.OPPHOLDSKRAV,
                        vurderingId,
                        utfall,
                    })),
                ].sort((a, b) => a.dato.localeCompare(b.dato)),
            },
        });
        erstattetAv.set(id, nyId);
    }
}
