import {
    avslåtteDager,
    gjeldendeGrunnlagForLøpendeVilkårId,
    sørgForGrunnlag,
} from '@app/api/avslagsdager/avslagsdagerMock';
import {
    ApiBegrunnelse,
    ApiBeregnetPeriode,
    ApiEgenskap,
    ApiHistorikkinnslag,
    ApiPeriodetilstand,
    ApiSaksbildePerson,
    ApiUtbetalingsdagtype,
} from '@io/rest/generated/spesialist.schemas';
import { leggPåDagoverstyringer } from '@spesialist-mock/dagoverstyring';
import { finnAktivOppgave, finnOppgaveFraTestperson } from '@spesialist-mock/storage/aktivOppgave';
import { DialogMock } from '@spesialist-mock/storage/dialog';
import { HistorikkinnslagMedKommentarer, HistorikkinnslagMock } from '@spesialist-mock/storage/historikkinnslag';
import { MedlemskapsvurderingMock } from '@spesialist-mock/storage/medlemskapsvurdering';
import { OverstyringMock } from '@spesialist-mock/storage/overstyring';
import { PersonMock, SELVSTENDIG_NÆRING, alleBehandlinger, lesTestpersonfiler } from '@spesialist-mock/storage/person';
import { UUID } from '@typer/spesialist-mock';
import '@utils/dayjs.setup';

import { BehandlingMock } from './storage/behandling';
import { PaVentMock } from './storage/påvent';
import { VarselMock } from './storage/varsel';

const leggTilLagretData = (person: ApiSaksbildePerson): void => {
    // Også en ferdigstilt oppgave kan ha påVent i mocken
    const oppgave = finnOppgaveFraTestperson(person.fodselsnummer);

    for (const behandling of alleBehandlinger(person)) {
        for (const periode of behandling.perioder as ApiBeregnetPeriode[]) {
            BehandlingMock.leggPåEndringer(periode);

            const oppgaveId =
                periode.type === 'ApiBeregnetPeriode' && oppgave?.vedtaksperiodeId === periode.vedtaksperiodeId
                    ? oppgave.id
                    : undefined;
            if (oppgaveId && PaVentMock.finnesIMock(oppgaveId) && !PaVentMock.erPåVent(oppgaveId)) {
                periode.egenskaper = periode.egenskaper.filter((e) => e.egenskap !== ApiEgenskap.PA_VENT);
            }

            periode.historikkinnslag = HistorikkinnslagMock.getHistorikkinnslag(periode.vedtaksperiodeId);
            periode.varsler = VarselMock.getVarslerForPeriode(periode.varsler);
            leggPåGjeldendeGrunnlagForLøpendeVilkår(periode, person.fodselsnummer);
        }
    }
    oppdaterKanAnnulleres(person);

    for (const arbeidsgiver of person.arbeidsgivere) {
        // Seedede overstyringer er allerede med i tidslinja i testdataene
        leggPåDagoverstyringer(
            arbeidsgiver,
            OverstyringMock.hentFor(person.fodselsnummer, arbeidsgiver.organisasjonsnummer),
        );
    }
    for (const vilkårsgrunnlag of person.vilkarsgrunnlagV2) {
        vilkårsgrunnlag.medlemskapsvurderingId =
            MedlemskapsvurderingMock.hentGjeldende(person.fodselsnummer, vilkårsgrunnlag.skjaeringstidspunkt) ??
            vilkårsgrunnlag.medlemskapsvurderingId;
    }
    const selvstendigErArbeidsgiver = person.arbeidsgivere.some((it) => it.organisasjonsnummer === SELVSTENDIG_NÆRING);
    if (person.selvstendigNaering && !selvstendigErArbeidsgiver) {
        leggPåDagoverstyringer(
            person.selvstendigNaering,
            OverstyringMock.hentFor(person.fodselsnummer, SELVSTENDIG_NÆRING),
        );
    }
};

const lesTestpersoner = (): ApiSaksbildePerson[] => lesTestpersonfiler().map((fil) => fil.saksbilde);

export const fetchPersondata = (): Record<string, ApiSaksbildePerson> => {
    const personer = lesTestpersoner();

    return personer.reduce((data: Record<string, ApiSaksbildePerson>, person) => {
        leggTilLagretData(person);
        data[person.aktorId] = person;
        data[person.fodselsnummer] = person;
        return data;
    }, {});
};

let valgtPerson: ApiSaksbildePerson | undefined;
let historikkinnslagErLastet = false;

export function hentSaksbilde(personPseudoId: string): ApiSaksbildePerson | undefined {
    if (!historikkinnslagErLastet) {
        puttHistorikkinnslagFraTestpersonerIMock();
        historikkinnslagErLastet = true;
    }
    const fødselsnummer = PersonMock.findFødselsnummerForPersonPseudoId(personPseudoId);
    if (!fødselsnummer) return undefined;
    const person = fetchPersondata()[fødselsnummer];
    valgtPerson = person;
    return person;
}

export const finnOppgaveId = (): string | null =>
    valgtPerson ? (finnAktivOppgave(valgtPerson.fodselsnummer)?.id ?? null) : null;

const puttHistorikkinnslagFraTestpersonerIMock = (): void => {
    const personer = lesTestpersoner();

    personer.forEach((person) => {
        const vedtaksperiodeHistorikkinnslag = new Map<UUID, ApiHistorikkinnslag[]>();

        alleBehandlinger(person).forEach((g) => {
            g.perioder.forEach((p) => {
                if ((p as ApiBeregnetPeriode).historikkinnslag) {
                    vedtaksperiodeHistorikkinnslag.set(p.vedtaksperiodeId, (p as ApiBeregnetPeriode).historikkinnslag);
                }
            });
        });

        vedtaksperiodeHistorikkinnslag.forEach((historikkinnslagArray, vedtaksperiodeId) => {
            historikkinnslagArray.forEach((historikkinnslag) => {
                const dialogId = DialogMock.addDialog(
                    historikkinnslag.dialogRef !== undefined ? historikkinnslag.dialogRef : null,
                );
                HistorikkinnslagMock.addHistorikkinnslag(vedtaksperiodeId, {
                    ...historikkinnslag,
                    dialogRef: dialogId,
                });
                if (dialogId !== null) {
                    DialogMock.addKommentarer(
                        dialogId,
                        (historikkinnslag as HistorikkinnslagMedKommentarer).kommentarer,
                    );
                }
            });
        });
    });
};

// Spleis revurderer etter vurderingen og avslår dagene som ikke oppfyller oppholdskravet
function leggPåGjeldendeGrunnlagForLøpendeVilkår(periode: ApiBeregnetPeriode, fødselsnummer: string): void {
    if (periode.type !== 'ApiBeregnetPeriode') return;
    if (!periode.grunnlagForLøpendeVilkårId) {
        const personPseudoId = PersonMock.findPersonPseudoId(fødselsnummer);
        if (!personPseudoId) return;
        periode.grunnlagForLøpendeVilkårId = sørgForGrunnlag(personPseudoId, periode.behandlingId, {
            fom: periode.fom,
            tom: periode.tom,
        });
    }
    periode.grunnlagForLøpendeVilkårId = gjeldendeGrunnlagForLøpendeVilkårId(periode.grunnlagForLøpendeVilkårId);
    const avslåtte = avslåtteDager(periode.grunnlagForLøpendeVilkårId);
    for (const dag of periode.tidslinje.filter(({ dato }) => avslåtte.includes(dato))) {
        dag.utbetalingsdagtype = ApiUtbetalingsdagtype.AVVIST_DAG;
        dag.begrunnelser = [ApiBegrunnelse.OPPHOLDSKRAV];
    }
}

// Spleis sender kanAnnulleres per vedtaksperiode, så når mocken endrer tilstanden, gjelder det alle behandlingene
function oppdaterKanAnnulleres(person: ApiSaksbildePerson): void {
    const perioder = alleBehandlinger(person)
        .flatMap((behandling) => behandling.perioder)
        .filter((periode): periode is ApiBeregnetPeriode => periode.type === 'ApiBeregnetPeriode');
    const nyestePerioder = new Map<string, ApiBeregnetPeriode>();
    for (const periode of perioder) {
        if (!nyestePerioder.has(periode.vedtaksperiodeId)) nyestePerioder.set(periode.vedtaksperiodeId, periode);
    }
    for (const periode of perioder) {
        const nyeste = nyestePerioder.get(periode.vedtaksperiodeId) ?? periode;
        if (!BehandlingMock.getEndring(nyeste.behandlingId)?.periodetilstand) continue;
        periode.kanAnnulleres =
            nyeste.periodetilstand === ApiPeriodetilstand.Utbetalt ||
            nyeste.periodetilstand === ApiPeriodetilstand.IngenUtbetaling;
    }
}
