import dayjs, { Dayjs } from 'dayjs';
import Image from 'next/image';
import { ReactElement } from 'react';

import { HStack } from '@navikt/ds-react';

import fotballgurk from '@assets/topplinjebilder/fotballgurk.svg';
import halloweenpynt from '@assets/topplinjebilder/halloweenpynt.svg';
import julegurken from '@assets/topplinjebilder/julegurken.svg';
import nyttårsgurken from '@assets/topplinjebilder/nyttårsgurken.svg';
import påskegurken from '@assets/topplinjebilder/påskegurken.svg';
import sommergurken from '@assets/topplinjebilder/sommergurken.svg';
import { HeaderTooltip } from '@components/header/HeaderTooltip';
import { ISO_DATOFORMAT } from '@utils/date';

export const EasterEgg = (): ReactElement => (
    <HStack wrap={false} className="ml-4 grow self-center">
        <Julepynt />
        <Nyttårspynt />
        <Påskepynt />
        <Sommergurken />
        <Fotballgurk />
        <Halloweenpynt />
    </HStack>
);

const Påskepynt = (): ReactElement | null => {
    const now = dayjs();
    const start = dayjs('2026-03-25', ISO_DATOFORMAT);
    const end = dayjs('2026-04-06', ISO_DATOFORMAT);
    return now >= start && now <= end ? (
        <Image style={{ margin: '-4px 0 -5px 1.5rem' }} priority={true} alt="Påskepynt" src={påskegurken} />
    ) : null;
};

function Julepynt(): ReactElement | null {
    const iDag = dayjs();
    if (!erJulepyntTid(iDag)) return null;
    return (
        <HeaderTooltip content={tekstTilJul(iDag)}>
            <span role="img" className="ml-6 inline-flex">
                <Image aria-hidden alt="" priority={true} src={julegurken} />
            </span>
        </HeaderTooltip>
    );
}

function erJulepyntTid(dato: Dayjs): boolean {
    return dato.month() === 11 && dato.date() <= 30;
}

function tekstTilJul(dato: Dayjs): string {
    const dagerIgjen = 24 - dato.date();
    if (dagerIgjen > 1) return `${dagerIgjen} dager til jul 🎄`;
    if (dagerIgjen === 1) return '1 dag til jul 🎄';
    if (dagerIgjen === 0) return 'God jul! 🎅';
    return 'God romjul! ⛄';
}

const Nyttårspynt = (): ReactElement | null =>
    (dayjs().get('month') === 11 && dayjs().get('date') === 31) ||
    (dayjs().get('month') === 0 && dayjs().isoWeek() <= 2) ? (
        <Image style={{ marginLeft: '1.5rem' }} priority={true} alt="Nyttårspynt" src={nyttårsgurken} />
    ) : null;

const VM_START = dayjs('2026-06-11', ISO_DATOFORMAT);
const VM_SLUTT = dayjs('2026-07-19', ISO_DATOFORMAT);
const erUnderFotballVM = (dato: dayjs.Dayjs): boolean => dato >= VM_START && dato <= VM_SLUTT;

const Sommergurken = (): ReactElement | null => {
    const now = dayjs();
    return now.get('month') == 6 && !erUnderFotballVM(now) ? (
        <Image style={{ marginLeft: '1.5rem' }} priority={true} alt="Sommerpynt" src={sommergurken} />
    ) : null;
};

const Fotballgurk = (): ReactElement | null => {
    return erUnderFotballVM(dayjs()) ? <Image priority={true} alt="Fotball-VM-pynt" src={fotballgurk} /> : null;
};

const Halloweenpynt = (): ReactElement | null =>
    dayjs().get('month') === 9 && dayjs().get('date') >= 24 ? (
        <Image style={{ marginLeft: '1.5rem' }} priority={true} alt="Halloweenpynt" src={halloweenpynt} />
    ) : null;
