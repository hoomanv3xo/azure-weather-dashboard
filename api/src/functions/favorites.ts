import { app } from '@azure/functions';
import { handleDeleteFavorite, handleFavorites } from '../lib/handlers';
import { getStore } from '../lib/storeFactory';

// Azure Functions Node.js v4 programming model: functions are registered in code.
// authLevel must be 'anonymous' for Azure Static Web Apps managed functions.

app.http('favorites', {
  methods: ['GET', 'POST'],
  route: 'favorites',
  authLevel: 'anonymous',
  handler: (request, context) => handleFavorites(request, getStore, context),
});

app.http('deleteFavorite', {
  methods: ['DELETE'],
  route: 'favorites/{id}',
  authLevel: 'anonymous',
  handler: (request, context) => handleDeleteFavorite(request, getStore, context),
});
