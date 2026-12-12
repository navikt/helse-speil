import { axe } from '@/test/axe';
import { render } from '@test-utils';

import { IkkeLoggetInn } from './IkkeLoggetInn';

describe('IkkeLoggetInn', () => {
    it('rendrer uten violations', async () => {
        const { container } = render(<IkkeLoggetInn />);

        const result = await axe(container);

        expect(result.violations).toEqual([]);
    });
});
