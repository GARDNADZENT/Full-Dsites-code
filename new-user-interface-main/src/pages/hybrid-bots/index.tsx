import Text from '@/components/shared_ui/text';
import { Localize } from '@deriv-com/translations';

// Placeholder pane, as it is in TradersPulse: the tab reserves its slot in the
// registry so adding the feature later does not renumber anything after it.
const HybridBots = () => (
    <div style={{ padding: '40px', textAlign: 'center' }}>
        <Text size='m' color='general'>
            <Localize i18n_default_text='SpeedBots coming soon.' />
        </Text>
    </div>
);

export default HybridBots;
