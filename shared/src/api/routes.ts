import type {
  EmailChangeConfirmBody,
  EmailChangeConfirmResponse,
  LoginBody,
  LoginResponse,
  LogoutResponse,
  PasswordResetBody,
  PasswordResetRequestBody,
  PasswordResetRequestResponse,
  PasswordResetResponse,
  RegisterBody,
  RegisterResponse,
  VerifyBody,
  VerifyResendBody,
  VerifyResendResponse,
  VerifyResponse,
} from './auth.ts';
import type {
  DeleteAccountBody,
  DeleteAccountResponse,
  EmailChangeBody,
  EmailChangeResponse,
  LocationBody,
  LocationResponse,
  LocationSearchQuery,
  LocationSearchResponse,
  Me,
  PasswordChangeBody,
  PasswordChangeResponse,
  PhotoUploadResponse,
  ProfilePictureBody,
  ProfilePatchBody,
  ProfilePatchResponse,
  TagsBody,
  TagsResponse,
  TagSuggestionsQuery,
  TagSuggestionsResponse,
} from './me.ts';
import type { ProfileResponse } from './profiles.ts';
import type { SessionResponse } from './session.ts';

type Route = { params?: Record<string, string>; query?: Record<string, string>; body?: unknown; response: unknown };

type RouteMap<Routes extends Record<string, Route>> = Routes;

export type ApiRoutes = RouteMap<{
  'GET /api/session': { response: SessionResponse };
  'POST /api/auth/register': { body: RegisterBody; response: RegisterResponse };
  'POST /api/auth/verify': { body: VerifyBody; response: VerifyResponse };
  'POST /api/auth/verify/resend': { body: VerifyResendBody; response: VerifyResendResponse };
  'POST /api/auth/login': { body: LoginBody; response: LoginResponse };
  'POST /api/auth/logout': { response: LogoutResponse };
  'POST /api/auth/password-reset/request': { body: PasswordResetRequestBody; response: PasswordResetRequestResponse };
  'POST /api/auth/password-reset': { body: PasswordResetBody; response: PasswordResetResponse };
  'POST /api/auth/email-change/confirm': { body: EmailChangeConfirmBody; response: EmailChangeConfirmResponse };
  'GET /api/me': { response: Me };
  'PATCH /api/me': { body: ProfilePatchBody; response: ProfilePatchResponse };
  'PUT /api/me/tags': { body: TagsBody; response: TagsResponse };
  'GET /api/tags': { query: TagSuggestionsQuery; response: TagSuggestionsResponse };
  'POST /api/me/photos': { body: FormData; response: PhotoUploadResponse };
  'DELETE /api/me/photos/:id': { params: { id: string }; response: Me };
  'PUT /api/me/profile-picture': { body: ProfilePictureBody; response: Me };
  'GET /api/locations/search': { query: LocationSearchQuery; response: LocationSearchResponse };
  'PUT /api/me/location': { body: LocationBody; response: LocationResponse };
  'PUT /api/me/password': { body: PasswordChangeBody; response: PasswordChangeResponse };
  'PUT /api/me/email': { body: EmailChangeBody; response: EmailChangeResponse };
  'DELETE /api/me/email/pending': { response: Me };
  'DELETE /api/me': { body: DeleteAccountBody; response: DeleteAccountResponse };
  'GET /api/profiles/:id': { params: { id: string }; response: ProfileResponse };
}>;
