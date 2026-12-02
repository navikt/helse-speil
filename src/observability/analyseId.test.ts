// @vitest-environment node
import { lagAnalyseId } from '@observability/analyseId';

const nøkkel = 'hemmelig-nøkkel';
const tirsdag = new Date('2026-12-01T12:00:00+01:00');

describe('lagAnalyseId', () => {
    it('er de første 128 bitene av HMAC-SHA256 av NAV-identen og datoen, kodet med bokstavene a–p', () => {
        expect(lagAnalyseId('A123456', tirsdag, nøkkel)).toBe('kkgfophbjfjaddncjgmopopphmecplbl');
    });

    it('gir samme id for samme saksbehandler samme dag', () => {
        const morgen = new Date('2026-12-01T07:00:00+01:00');
        const kveld = new Date('2026-12-01T23:59:00+01:00');

        expect(lagAnalyseId('A123456', morgen, nøkkel)).toBe(lagAnalyseId('A123456', kveld, nøkkel));
    });

    it('gir ny id når det blir en ny dag i norsk tid', () => {
        const førMidnatt = new Date('2026-12-01T23:30:00+01:00');
        const etterMidnatt = new Date('2026-12-02T00:30:00+01:00');

        expect(lagAnalyseId('A123456', førMidnatt, nøkkel)).not.toBe(lagAnalyseId('A123456', etterMidnatt, nøkkel));
    });

    it('bruker norsk dato også når UTC-datoen er en annen', () => {
        const tidligNorskTid = new Date('2026-12-02T00:30:00+01:00');
        const sammeNorskeDag = new Date('2026-12-02T12:00:00+01:00');

        expect(lagAnalyseId('A123456', tidligNorskTid, nøkkel)).toBe(lagAnalyseId('A123456', sammeNorskeDag, nøkkel));
    });

    it('gir ulike id-er for ulike saksbehandlere og ulike nøkler', () => {
        const id = lagAnalyseId('A123456', tirsdag, nøkkel);

        expect(lagAnalyseId('B654321', tirsdag, nøkkel)).not.toBe(id);
        expect(lagAnalyseId('A123456', tirsdag, 'en-annen-nøkkel')).not.toBe(id);
    });
});
