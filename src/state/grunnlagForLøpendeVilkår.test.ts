import { ApiPeriodetilstand } from '@io/rest/generated/spesialist.schemas';
import { enArbeidsgiver } from '@test-data/arbeidsgiver';
import { enBehandling } from '@test-data/behandling';
import { enBeregnetPeriode, enUberegnetPeriode } from '@test-data/periode';
import { enPerson } from '@test-data/person';

import { finnGrunnlagForLøpendeVilkårIdForDagoversikt } from './grunnlagForLøpendeVilkår';

describe('finnGrunnlagForLøpendeVilkårIdForDagoversikt', () => {
    it('gir en AUU grunnlaget til forlengelsen hos samme yrkesaktivitet', () => {
        const auu = enUberegnetPeriode({ fom: '2020-01-01', tom: '2020-01-16' });
        const forlengelse = beregnet('2020-01-17', '2020-01-31', 'grunnlag-forlengelse');
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [forlengelse, auu] })] }),
        ]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, auu)).toBe('grunnlag-forlengelse');
    });

    it('gir en AUU hos en annen yrkesaktivitet grunnlaget til forlengelsen', () => {
        const auu = enUberegnetPeriode({ fom: '2020-01-01', tom: '2020-01-16' });
        const forlengelse = beregnet('2020-01-17', '2020-01-31', 'grunnlag-a1');
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver().medPerioder([forlengelse]),
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [auu] })] }),
        ]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, auu)).toBe('grunnlag-a1');
    });

    it('gir en tidligere beregnet periode grunnlaget til perioden med senest tom', () => {
        const først = beregnet('2020-01-01', '2020-01-31', 'grunnlag-januar');
        const sist = beregnet('2020-02-01', '2020-02-29', 'grunnlag-februar');
        const person = enPerson().medArbeidsgivere([enArbeidsgiver().medPerioder([sist, først])]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, først)).toBe('grunnlag-februar');
    });

    it('ser bort fra perioder med et annet skjæringstidspunkt', () => {
        const auu = enUberegnetPeriode({ fom: '2020-01-01', tom: '2020-01-16' });
        const senereTilfelle = beregnet('2020-03-01', '2020-03-31', 'grunnlag-mars').medSkjæringstidspunkt(
            '2020-03-01',
        );
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [senereTilfelle, auu] })] }),
        ]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, auu)).toBeNull();
    });

    it('ser bort fra forkastede og annullerte perioder', () => {
        const januar = beregnet('2020-01-01', '2020-01-31', 'grunnlag-januar');
        const forkastet = beregnet('2020-02-01', '2020-02-29', 'grunnlag-forkastet').somErForkastet();
        const annullert = beregnet('2020-03-01', '2020-03-31', 'grunnlag-annullert');
        annullert.periodetilstand = ApiPeriodetilstand.Annullert;
        const person = enPerson().medArbeidsgivere([enArbeidsgiver().medPerioder([annullert, forkastet, januar])]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, januar)).toBe('grunnlag-januar');
    });

    it('gir en periode i en eldre behandling sitt eget grunnlag', () => {
        const gammel = beregnet('2020-01-01', '2020-01-31', 'grunnlag-gammel');
        const ny = beregnet('2020-01-01', '2020-01-31', 'grunnlag-ny');
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({
                behandlinger: [enBehandling({ perioder: [ny] }), enBehandling({ perioder: [gammel] })],
            }),
        ]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, gammel)).toBe('grunnlag-gammel');
    });

    it('gir ingen ID når ingen periode i tilfellet er beregnet', () => {
        const auu = enUberegnetPeriode({ fom: '2020-01-01', tom: '2020-01-16' });
        const person = enPerson().medArbeidsgivere([
            enArbeidsgiver({ behandlinger: [enBehandling({ perioder: [auu] })] }),
        ]);

        expect(finnGrunnlagForLøpendeVilkårIdForDagoversikt(person, auu)).toBeNull();
    });
});

function beregnet(fom: string, tom: string, grunnlagForLøpendeVilkårId: string) {
    return enBeregnetPeriode({ fom, tom, grunnlagForLøpendeVilkårId });
}
