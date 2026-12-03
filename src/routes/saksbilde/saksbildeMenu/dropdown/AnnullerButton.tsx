import { ReactElement } from 'react';

import { ActionMenu } from '@navikt/ds-react';

import { ApiBeregnetPeriode } from '@io/rest/generated/spesialist.schemas';
import { useHarBeslutteroppgaveForSkjæringstidspunkt } from '@state/totrinnsvurdering';

interface AnnullerButtonProps {
    periode: ApiBeregnetPeriode;
    showModal: () => void;
}

export const AnnullerButton = ({ periode, showModal }: AnnullerButtonProps): ReactElement | null => {
    const harBeslutteroppgavePåSykefraværet = useHarBeslutteroppgaveForSkjæringstidspunkt(periode.skjaeringstidspunkt);

    if (harBeslutteroppgavePåSykefraværet) {
        return null;
    }

    return (
        <ActionMenu.Item onSelect={showModal} className="text-ax-large">
            Annuller
        </ActionMenu.Item>
    );
};
