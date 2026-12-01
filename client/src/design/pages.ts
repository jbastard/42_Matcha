import type { ComponentType } from 'react';
import { CompletionPage, GalleryPage, LinkedPage, OAuthLogInPage, OAuthSignUpPage } from './bonus/account.tsx';
import { CallChatPage, IncomingPage, OverlayPage } from './bonus/calls.tsx';
import { MapEntryPage, MapPage } from './bonus/map.tsx';
import {
  MeetupChatPage,
  MeetupNotesPage,
  MeetupProfilePage,
  MeetupTabPage,
  ProposalPage,
} from './bonus/meetups.tsx';
import { BadgePage, ButtonPage, IconButtonPage, TextLinkPage } from './components/actions.tsx';
import {
  ConversationRowPage,
  MessageBubblePage,
  MessageComposerPage,
  NotificationRowPage,
  ProfileListRowPage,
} from './components/activity.tsx';
import { BrandPage } from './components/brand.tsx';
import {
  CheckboxPage,
  DateFieldPage,
  FormErrorBannerPage,
  GenderSetPickerPage,
  PasswordFieldPage,
  RadioGroupPage,
  SelectPage,
  SliderPage,
  SwitchPage,
  TagInputPage,
  TextAreaPage,
  TextFieldPage,
} from './components/forms.tsx';
import {
  ConfirmDialogPage,
  DialogPage,
  DropdownMenuPage,
  PopoverPage,
  TabsPage,
  ToastPage,
  TooltipPage,
} from './components/overlays.tsx';
import {
  ProfilePicturePage,
  PhotoCarouselPage,
  PhotoManagerPage,
  PopularityScorePage,
  PresencePage,
  ProfileCardPage,
  TagChipPage,
} from './components/profile.tsx';
import { ConnectionBannerPage, CrushButtonPage, SafetyActionsPage } from './components/relations.tsx';
import { EmptyStatePage, ErrorStatePage, InlineAlertPage, SkeletonPage } from './components/states.tsx';
import {
  ConfirmPage,
  ForgotPage,
  LandingPage,
  LogInPage,
  MissingPage,
  ResetPage,
  SignUpPage,
  VerifyPage,
} from './screens/account.tsx';
import {
  ActivityPage,
  ConversationPage,
  ConversationsPage,
  DiscoverPage,
  NotificationsPage,
  ProfilePage,
  SearchPage,
} from './screens/browse.tsx';
import { MyProfilePage, OnboardingPage, SettingsPage } from './screens/profile.tsx';

export const COMPONENT_PAGES: Record<string, ComponentType> = {
  button: ButtonPage,
  'icon-button': IconButtonPage,
  link: TextLinkPage,
  badge: BadgePage,
  textfield: TextFieldPage,
  textarea: TextAreaPage,
  'password-field': PasswordFieldPage,
  'date-field': DateFieldPage,
  select: SelectPage,
  checkbox: CheckboxPage,
  switch: SwitchPage,
  'radio-group': RadioGroupPage,
  'gender-set-picker': GenderSetPickerPage,
  'tag-input': TagInputPage,
  slider: SliderPage,
  'form-error-banner': FormErrorBannerPage,
  'profile-picture': ProfilePicturePage,
  'profile-card': ProfileCardPage,
  'photo-carousel': PhotoCarouselPage,
  'photo-manager': PhotoManagerPage,
  'popularity-score': PopularityScorePage,
  presence: PresencePage,
  'tag-chip': TagChipPage,
  'crush-button': CrushButtonPage,
  'connection-banner': ConnectionBannerPage,
  'safety-actions': SafetyActionsPage,
  'profile-list-row': ProfileListRowPage,
  'conversation-row': ConversationRowPage,
  'message-bubble': MessageBubblePage,
  'message-composer': MessageComposerPage,
  'notification-row': NotificationRowPage,
  dialog: DialogPage,
  'confirm-dialog': ConfirmDialogPage,
  popover: PopoverPage,
  'dropdown-menu': DropdownMenuPage,
  tooltip: TooltipPage,
  toast: ToastPage,
  tabs: TabsPage,
  skeleton: SkeletonPage,
  'empty-state': EmptyStatePage,
  'error-state': ErrorStatePage,
  alert: InlineAlertPage,
  brand: BrandPage,
};

export const SCREEN_PAGES: Record<string, ComponentType> = {
  landing: LandingPage,
  signup: SignUpPage,
  login: LogInPage,
  verify: VerifyPage,
  forgot: ForgotPage,
  reset: ResetPage,
  confirm: ConfirmPage,
  onboarding: OnboardingPage,
  me: MyProfilePage,
  settings: SettingsPage,
  discover: DiscoverPage,
  search: SearchPage,
  profile: ProfilePage,
  activity: ActivityPage,
  conversations: ConversationsPage,
  conversation: ConversationPage,
  notifications: NotificationsPage,
  missing: MissingPage,
};

export const BONUS_PAGES: Record<string, ComponentType> = {
  map: MapPage,
  mapentry: MapEntryPage,
  proposal: ProposalPage,
  meetupchat: MeetupChatPage,
  meetupprofile: MeetupProfilePage,
  meetuptab: MeetupTabPage,
  meetupnotes: MeetupNotesPage,
  gallery: GalleryPage,
  oauthlogin: OAuthLogInPage,
  oauthsignup: OAuthSignUpPage,
  completion: CompletionPage,
  linked: LinkedPage,
  callchat: CallChatPage,
  incoming: IncomingPage,
  overlay: OverlayPage,
};
