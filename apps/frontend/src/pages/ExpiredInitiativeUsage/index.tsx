import { Icon } from '@io-cdc/ui';
import { Button, Stack, Typography } from '@mui/material';
import { useEffect } from 'react';
import { trackWebviewEvent } from '../../utils/trackEvent';

const ExpiredInitiativeUsage = () => {
  useEffect(() => {
    trackWebviewEvent('CDC_INITIATIVE_EXPIRED', {
      already_requested: 'yes',
      event_category: 'KO',
    });
  }, []);

  return (
    <Stack justifyContent="center" alignItems="center" height="100%" gap={4} padding={2}>
      <Icon name="umbrella" sx={{ width: 60, height: 60 }} />
      <Stack gap={1} justifyContent="center" alignItems="center">
        <Typography variant="h4" textAlign="center">
          L’iniziativa non è più disponibile
        </Typography>
      </Stack>
      <Button
        onClick={() => window.location.replace(import.meta.env.VITE_CLOSE_DEEPLINK)}
        size="small"
        variant="contained"
      >
        Chiudi
      </Button>
    </Stack>
  );
};

export default ExpiredInitiativeUsage;
