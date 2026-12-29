import type { NavigatorScreenParams } from '@react-navigation/native';

export type RefugeSection = 'info' | 'experiences' | 'doubts' | 'photos';
export type ReportTarget = 'media' | 'experience' | 'doubt' | 'answer';

export type TabParamList = {
  Map: { mode?: 'map' | 'list' } | undefined;
  Saved: { list?: 'favourites' | 'visited' | 'downloaded' } | undefined;
  Renovations: { list?: 'all' | 'mine' } | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  SignUp: { step?: string } | undefined;
  VerifyEmail: { email: string };
  ResetPassword: { email?: string } | undefined;
  AgeGate: undefined;
  Terms: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Search: undefined;
  Filters: undefined;
  MapLayers: undefined;
  OfflineZones: undefined;
  Refuge: { id: string; section?: RefugeSection };
  RefugeVisits: { id: string; date?: string };
  ExperienceForm: { refugeId: string; experienceId?: string };
  VisitReport: { refugeId: string };
  UploadPhotos: { refugeId: string; renovationId?: string };
  PhotoViewer: { refugeId: string; photoKey: string; renovationId?: string };
  Report: { target: ReportTarget; id: string; refugeId: string };
  Emergency: { refugeId?: string } | undefined;
  Renovation: { id: string };
  RenovationResult: { id: string };
  RenovationForm: { id?: string; refugeId?: string } | undefined;
  Notices: undefined;
  Unsent: undefined;
  Settings: undefined;
  EditProfile: undefined;
  ProfilePhoto: undefined;
  Language: undefined;
  Appearance: undefined;
  Notifications: undefined;
  ChangeEmail: undefined;
  ChangePassword: undefined;
  DeleteAccount: { confirm?: boolean } | undefined;
  MyData: undefined;
  Help: undefined;
  About: undefined;
  MyProposals: undefined;
  ManageProposals: undefined;
  Proposal: { id: string; review?: boolean; latitude?: string; longitude?: string };
  ProposalPoint: { id: string; latitude: string; longitude: string };
  RejectProposal: { id: string };
  RefugeForm: { step?: string; queued?: string } | undefined;
  EditRefuge: { id: string; section?: 'amenities'; latitude?: string; longitude?: string };
  RefugePoint: { id: string; latitude: string; longitude: string };
  DeleteRefuge: { id: string };
  Reports: undefined;
  ReviewReport: { id: string };
  ReviewText: { id: string };
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
