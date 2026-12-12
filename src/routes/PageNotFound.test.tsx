import { axe } from '@/test/axe';
import { render } from '@test-utils';

import { PageNotFound } from './PageNotFound';

describe('PageNotFound', () => {
    it('rendrer uten violations', async () => {
        const { container } = render(<PageNotFound />);

        const result = await axe(container);

        expect(result.violations).toEqual([]);
    });
});
