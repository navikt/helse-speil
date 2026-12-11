import dayjs from 'dayjs';

import {
    ApiEndreGraderteAndreYtelserRequest,
    ApiEndringsgruppe,
    ApiEndringsrad,
    ApiGraderteAndreYtelser,
    ApiGraderteAndreYtelserDag,
    ApiGraderteAndreYtelserEndretDag,
    ApiGraderteAndreYtelserEndring,
    ApiGraderteAndreYtelserEvent,
    ApiSaksbehandlerhandlingVisningResponse,
    ApiVisningsfelttype,
    ApiYtelsesfordeling,
} from '@io/rest/generated/andre-ytelser/andre-ytelser.schemas';
import { PersonMock } from '@spesialist-mock/storage/person';

// Speiler GraderteAndreYtelserApi, GraderteAndreYtelser og GraderteAndreYtelserValidator i sp-andre-ytelser

export type GraderteAndreYtelserFeilkode =
    | 'MANGLER_ENDRINGER'
    | 'GRAD_UTENFOR_GRENSER'
    | 'SUM_ER_IKKE_100'
    | 'ARBEIDSGRAD_OKER'
    | 'MANGLER_YTELSER'
    | 'MANGLER_BEGRUNNELSE'
    | 'OVERLAPPENDE_DATOER'
    | 'UTDATERT_TILSTAND';

export const feiltitler: Record<GraderteAndreYtelserFeilkode, string> = {
    MANGLER_ENDRINGER: 'Mangler endringer',
    GRAD_UTENFOR_GRENSER: 'En grad er utenfor tillatte grenser',
    SUM_ER_IKKE_100: 'Sykdomsgrad, arbeidsgrad og andre ytelser må til sammen bli 100',
    ARBEIDSGRAD_OKER: 'Arbeidsgraden kan ikke øke ved fordeling av andre ytelser',
    MANGLER_YTELSER: 'En ytelsesfordeling må ha minst én annen ytelse',
    MANGLER_BEGRUNNELSE: 'Hver endring må ha en begrunnelse',
    OVERLAPPENDE_DATOER: 'Samme dato kan bare være med i én endring',
    UTDATERT_TILSTAND: 'Graderte andre ytelser er endret siden de ble hentet',
};

type Resultat =
    | { type: 'LAGRET'; event: ApiGraderteAndreYtelserEvent | null }
    | { type: 'FEIL'; code: GraderteAndreYtelserFeilkode };

type Yrkesaktivitet = Pick<ApiGraderteAndreYtelser, 'yrkesaktivitet' | 'organisasjonsnummer'>;

// Rekkefølgen og navnene til GraderteAndreYtelserType i sp-andre-ytelser
const ytelsesnavn: Record<string, string> = {
    FORELDREPENGER: 'Foreldrepenger',
    SVANGERSKAPSPENGER: 'Svangerskapspenger',
    OMSORGSPENGER: 'Omsorgspenger',
    PLEIEPENGER: 'Pleiepenger',
    OPPLARINGSPENGER: 'Opplæringspenger',
};
const ytelsesrekkefølge = Object.keys(ytelsesnavn);

const graderteAndreYtelserPerPerson = new Map<string, ApiGraderteAndreYtelser[]>();

export function personFinnes(personPseudoId: string): boolean {
    return PersonMock.findFødselsnummerForPersonPseudoId(personPseudoId) !== null;
}

export function nullstillGraderteAndreYtelser(): void {
    graderteAndreYtelserPerPerson.clear();
}

export function hentGraderteAndreYtelser(personPseudoId: string): ApiGraderteAndreYtelser[] {
    return [...(graderteAndreYtelserPerPerson.get(personPseudoId) ?? [])].sort((a, b) =>
        førsteDato(a).localeCompare(førsteDato(b)),
    );
}

export function endreGraderteAndreYtelser(
    personPseudoId: string,
    request: ApiEndreGraderteAndreYtelserRequest,
): Resultat {
    const valideringsfeil = validerEndringer(request.endringer);
    if (valideringsfeil) return { type: 'FEIL', code: valideringsfeil };

    const alle = graderteAndreYtelserPerPerson.get(personPseudoId) ?? [];
    const eksisterende = alle.find((it) => gjelderSammeYrkesaktivitet(it, request));
    if ((request.versjon ?? null) !== (eksisterende?.versjonsnummer ?? null))
        return { type: 'FEIL', code: 'UTDATERT_TILSTAND' };

    const nåværendeDager = new Map(eksisterende?.dager.map((dag) => [dag.dato, dag]));
    const endredeDager = request.endringer.flatMap((endring) =>
        endring.datoer.flatMap((dato) => {
            const fra = nåværendeDager.get(dato);
            return harVirkning(endring, fra) ? [endretDag(dato, endring, fra)] : [];
        }),
    );
    if (endredeDager.length === 0) return { type: 'LAGRET', event: null };

    const versjonId = crypto.randomUUID();
    const event: ApiGraderteAndreYtelserEvent = {
        versjon: versjonId,
        versjonsnummer: (eksisterende?.versjonsnummer ?? 0) + 1,
        versjonId,
        tidspunkt: dayjs().format('YYYY-MM-DDTHH:mm:ss.SSS'),
        utfortAvSaksbehandlerIdent: 'S123456',
        dager: endredeDager.sort((a, b) => a.dato.localeCompare(b.dato)),
    };
    const oppdatert: ApiGraderteAndreYtelser = {
        yrkesaktivitet: request.yrkesaktivitet,
        organisasjonsnummer: request.organisasjonsnummer ?? null,
        versjon: versjonId,
        versjonsnummer: event.versjonsnummer,
        versjonId,
        dager: medEndredeDager(eksisterende?.dager ?? [], event.dager),
        events: [...(eksisterende?.events ?? []), event],
    };
    graderteAndreYtelserPerPerson.set(personPseudoId, [...alle.filter((it) => it !== eksisterende), oppdatert]);

    return { type: 'LAGRET', event };
}

export function hentGraderteAndreYtelserVedVersjon(
    personPseudoId: string,
    versjonId: string,
): ApiGraderteAndreYtelser | undefined {
    const graderteAndreYtelser = (graderteAndreYtelserPerPerson.get(personPseudoId) ?? []).find((it) =>
        it.events.some((event) => event.versjonId === versjonId),
    );
    if (!graderteAndreYtelser) return undefined;

    const events = graderteAndreYtelser.events.slice(
        0,
        graderteAndreYtelser.events.findIndex((event) => event.versjonId === versjonId) + 1,
    );
    return {
        ...graderteAndreYtelser,
        versjon: versjonId,
        versjonsnummer: events.at(-1)!.versjonsnummer,
        versjonId,
        dager: events.reduce<ApiGraderteAndreYtelserDag[]>((dager, event) => medEndredeDager(dager, event.dager), []),
        events,
    };
}

export function hentVisning(
    personPseudoId: string,
    handlingId: string,
): ApiSaksbehandlerhandlingVisningResponse | undefined {
    // handlingId i saksbehandlerhandlingen er versjonen til hendelsen
    const event = (graderteAndreYtelserPerPerson.get(personPseudoId) ?? [])
        .flatMap((it) => it.events)
        .find((it) => it.versjon === handlingId);
    if (!event) return undefined;

    return {
        felter: [
            {
                type: ApiVisningsfelttype.ENDRINGER,
                tittel: 'Dager endret',
                grupper: grupperLikeDager(event.dager).map(tilEndringsgruppe),
            },
        ],
    };
}

function validerEndringer(endringer: ApiGraderteAndreYtelserEndring[]): GraderteAndreYtelserFeilkode | null {
    if (endringer.length === 0 || endringer.some((endring) => endring.datoer.length === 0)) return 'MANGLER_ENDRINGER';
    const datoer = endringer.flatMap((endring) => endring.datoer);
    if (new Set(datoer).size !== datoer.length) return 'OVERLAPPENDE_DATOER';
    for (const endring of endringer) {
        if (endring.begrunnelse.trim() === '') return 'MANGLER_BEGRUNNELSE';
        const feil = endring.ytelsesfordeling ? validerFordeling(endring.ytelsesfordeling) : null;
        if (feil) return feil;
    }
    return null;
}

function validerFordeling(fordeling: ApiYtelsesfordeling): GraderteAndreYtelserFeilkode | null {
    const førFordeling = fordeling.sykdomsgradFørFordeling;
    const ytelser = Object.values(fordeling.andreYtelserGrader);
    const sumYtelser = ytelser.reduce((sum, grad) => sum + grad, 0);
    if (ytelser.length === 0) return 'MANGLER_YTELSER';
    if (
        !erMellom(førFordeling, 1, 100) ||
        ytelser.some((grad) => !erMellom(grad, 1, 99)) ||
        !erMellom(fordeling.sykdomsgrad, 1, førFordeling) ||
        fordeling.arbeidsgrad < 0
    ) {
        return 'GRAD_UTENFOR_GRENSER';
    }
    if (fordeling.sykdomsgrad + fordeling.arbeidsgrad + sumYtelser !== 100) return 'SUM_ER_IKKE_100';
    if (fordeling.arbeidsgrad > 100 - førFordeling) return 'ARBEIDSGRAD_OKER';
    return null;
}

// En fjerning har virkning når dagen har fordeling. En fordeling har virkning når den eller begrunnelsen er ny.
function harVirkning(endring: ApiGraderteAndreYtelserEndring, fra: ApiGraderteAndreYtelserDag | undefined): boolean {
    if (!endring.ytelsesfordeling) return fra !== undefined;
    return (
        fra === undefined || fra.begrunnelse !== endring.begrunnelse || !erLikFordeling(fra, endring.ytelsesfordeling)
    );
}

function medEndredeDager(
    dager: ApiGraderteAndreYtelserDag[],
    endredeDager: ApiGraderteAndreYtelserEndretDag[],
): ApiGraderteAndreYtelserDag[] {
    const etterEndring = new Map(dager.map((dag) => [dag.dato, dag]));
    endredeDager.forEach((dag) => {
        if (Object.keys(dag.andreYtelserGrader).length === 0) etterEndring.delete(dag.dato);
        else etterEndring.set(dag.dato, tilDag(dag));
    });
    return [...etterEndring.values()].sort((a, b) => a.dato.localeCompare(b.dato));
}

function erMellom(grad: number, min: number, maks: number): boolean {
    return Number.isInteger(grad) && grad >= min && grad <= maks;
}

function førsteDato(graderteAndreYtelser: ApiGraderteAndreYtelser): string {
    return graderteAndreYtelser.dager.map((dag) => dag.dato).sort()[0] ?? '';
}

function gjelderSammeYrkesaktivitet(a: Yrkesaktivitet, b: Yrkesaktivitet): boolean {
    return a.yrkesaktivitet === b.yrkesaktivitet && (a.organisasjonsnummer ?? null) === (b.organisasjonsnummer ?? null);
}

function erLikeGrader(a: Record<string, number> | null | undefined, b: Record<string, number> | null | undefined) {
    if (a == null || b == null) return a == b;
    const ytelser = Object.keys(a);
    return ytelser.length === Object.keys(b).length && ytelser.every((ytelse) => a[ytelse] === b[ytelse]);
}

function erLikFordeling(fordeling: ApiYtelsesfordeling, annen: ApiYtelsesfordeling): boolean {
    return (
        fordeling.sykdomsgrad === annen.sykdomsgrad &&
        fordeling.arbeidsgrad === annen.arbeidsgrad &&
        fordeling.sykdomsgradFørFordeling === annen.sykdomsgradFørFordeling &&
        erLikeGrader(fordeling.andreYtelserGrader, annen.andreYtelserGrader)
    );
}

function erLike(dag: ApiGraderteAndreYtelserEndretDag, annen: ApiGraderteAndreYtelserEndretDag): boolean {
    return dag.begrunnelse === annen.begrunnelse && erLikFordeling(dag, annen);
}

// Uten ny fordeling viser hendelsen dagen slik den var før fordeling, som utenFordeling() i sp-andre-ytelser
function endretDag(
    dato: string,
    endring: ApiGraderteAndreYtelserEndring,
    fra: ApiGraderteAndreYtelserDag | undefined,
): ApiGraderteAndreYtelserEndretDag {
    const førFordeling = endring.ytelsesfordeling?.sykdomsgradFørFordeling ?? fra!.sykdomsgradFørFordeling;
    const til: ApiYtelsesfordeling = endring.ytelsesfordeling ?? {
        andreYtelserGrader: {},
        sykdomsgrad: førFordeling,
        arbeidsgrad: 100 - førFordeling,
        sykdomsgradFørFordeling: førFordeling,
    };
    return {
        dato,
        andreYtelserGrader: til.andreYtelserGrader,
        sykdomsgrad: til.sykdomsgrad,
        arbeidsgrad: til.arbeidsgrad,
        sykdomsgradFørFordeling: til.sykdomsgradFørFordeling,
        begrunnelse: endring.begrunnelse,
        fraAndreYtelserGrader: fra?.andreYtelserGrader ?? null,
        fraSykdomsgrad: fra?.sykdomsgrad ?? null,
        fraArbeidsgrad: fra?.arbeidsgrad ?? null,
        fraSykdomsgradFørFordeling: fra?.sykdomsgradFørFordeling ?? null,
    };
}

function tilDag(dag: ApiGraderteAndreYtelserEndretDag): ApiGraderteAndreYtelserDag {
    return {
        dato: dag.dato,
        andreYtelserGrader: dag.andreYtelserGrader,
        sykdomsgrad: dag.sykdomsgrad,
        arbeidsgrad: dag.arbeidsgrad,
        sykdomsgradFørFordeling: dag.sykdomsgradFørFordeling,
        begrunnelse: dag.begrunnelse,
    };
}

type Periode = { fom: string; tom: string };
type SammenhengendeDager = Periode & { endring: ApiGraderteAndreYtelserEndretDag };
type Daggruppe = { perioder: Periode[]; endring: ApiGraderteAndreYtelserEndretDag };

function erLikEndring(a: ApiGraderteAndreYtelserEndretDag, b: ApiGraderteAndreYtelserEndretDag): boolean {
    return (
        erLike(a, b) &&
        a.fraSykdomsgrad === b.fraSykdomsgrad &&
        a.fraArbeidsgrad === b.fraArbeidsgrad &&
        a.fraSykdomsgradFørFordeling === b.fraSykdomsgradFørFordeling &&
        erLikeGrader(a.fraAndreYtelserGrader, b.fraAndreYtelserGrader)
    );
}

function grupperLikeDager(dager: ApiGraderteAndreYtelserEndretDag[]): Daggruppe[] {
    return grupperSammenhengendeLikeDager(dager).reduce<Daggruppe[]>((grupper, { fom, tom, endring }) => {
        const lik = grupper.find((gruppe) => erLikEndring(gruppe.endring, endring));
        if (lik) {
            lik.perioder.push({ fom, tom });
            return grupper;
        }
        return [...grupper, { perioder: [{ fom, tom }], endring }];
    }, []);
}

function grupperSammenhengendeLikeDager(dager: ApiGraderteAndreYtelserEndretDag[]): SammenhengendeDager[] {
    return [...dager]
        .sort((a, b) => a.dato.localeCompare(b.dato))
        .reduce<SammenhengendeDager[]>((grupper, dag) => {
            const forrige = grupper.at(-1);
            if (
                forrige &&
                dayjs(forrige.tom).add(1, 'day').format('YYYY-MM-DD') === dag.dato &&
                erLikEndring(forrige.endring, dag)
            ) {
                return [...grupper.slice(0, -1), { ...forrige, tom: dag.dato }];
            }
            return [...grupper, { fom: dag.dato, tom: dag.dato, endring: dag }];
        }, []);
}

function tilEndringsgruppe({ perioder, endring }: Daggruppe): ApiEndringsgruppe {
    const datotekst = perioder
        .map(({ fom, tom }) => (fom === tom ? tilDatotekst(fom) : `${tilDatotekst(fom)} - ${tilDatotekst(tom)}`))
        .join(', ');
    // Uten tidligere fordeling vises dagen slik den var før fordeling, som for andre tidslinjeoverstyringer
    const fraYtelser = endring.fraAndreYtelserGrader ?? {};
    const fraSykdomsgrad = endring.fraSykdomsgrad ?? endring.sykdomsgradFørFordeling;
    const fraArbeidsgrad = endring.fraArbeidsgrad ?? 100 - endring.sykdomsgradFørFordeling;
    const ytelsestyper = [...new Set([...Object.keys(endring.andreYtelserGrader), ...Object.keys(fraYtelser)])].sort(
        (a, b) => ytelsesrekkefølge.indexOf(a) - ytelsesrekkefølge.indexOf(b),
    );
    return {
        rader: [
            { navn: 'Dato', fra: null, til: datotekst },
            ...ytelsestyper.map((type) =>
                endringsrad(ytelsesnavn[type] ?? type, fraYtelser[type] ?? 0, endring.andreYtelserGrader[type] ?? 0),
            ),
            endringsrad('Sykdomsgrad', fraSykdomsgrad, endring.sykdomsgrad),
            endringsrad('Arbeidsgrad', fraArbeidsgrad, endring.arbeidsgrad),
            { navn: 'Begrunnelse', fra: null, til: endring.begrunnelse },
        ],
    };
}

function endringsrad(navn: string, fra: number, til: number): ApiEndringsrad {
    return { navn, fra: fra !== til ? prosent(fra) : null, til: prosent(til) };
}

function tilDatotekst(dato: string): string {
    return dayjs(dato).format('DD.MM.YYYY');
}

function prosent(grad: number): string {
    return `${grad} %`;
}
