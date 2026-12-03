import { Router, type RequestHandler } from 'express';
import { validateLocationQuery } from '@matcha/shared/validation.ts';
import { businessFailure, invalidRequest, type ApiHandler } from './api.ts';
import { GEOCODING_UNAVAILABLE_MESSAGE, type Geocoder } from './geocoder.ts';
import { requireAuth } from './session-middleware.ts';

type LocationsDeps = {
  geocoder: Geocoder;
  limitGeocoding: RequestHandler;
};

export function createLocationsRouter({ geocoder, limitGeocoding }: LocationsDeps): Router {
  const router = Router();

  const search: ApiHandler<'GET /api/locations/search'> = async (req, res) => {
    const parsed = validateLocationQuery(req.query);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    const found = await geocoder.search(parsed.value.q);
    res.json(found.ok ? found : businessFailure('geocoding_unavailable', GEOCODING_UNAVAILABLE_MESSAGE));
  };

  router.get('/search', requireAuth, limitGeocoding, search);
  return router;
}
