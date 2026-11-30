import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { CompositeScreenProps, NavigatorScreenParams } from "@react-navigation/native";
import type { StackScreenProps } from "@react-navigation/stack";

import type { UserProfile } from "@/src/features/auth/domain/entities/UserProfile";
import type { Meeting } from "@/src/features/koranode/domain/entities/Meeting";
import type { JoinRequest, Project } from "@/src/features/projects/domain/entities/Project";

// [NAVEGACION] Parámetros tipados de cada ruta. `undefined` = la ruta no recibe parámetros.
// Un solo RootStackParamList cubre el stack público y el autenticado (comparten pantallas y la instancia Stack).

/** Pasos del asistente "crear proyecto" (stack anidado dentro de CreateProject). */
export type CreateProjectParamList = {
  CreateProjectIntro: undefined;
  ProjectStage: { fromReview?: boolean } | undefined;
  ProjectBasicInfo: { fromReview?: boolean } | undefined;
  ProjectProblem: { fromReview?: boolean } | undefined;
  ProjectGoal: { fromReview?: boolean } | undefined;
  ProjectTeam: { fromReview?: boolean } | undefined;
  ProjectReview: undefined;
  ProjectCreated: { project: Project };
};

/** Pestañas inferiores; "Create" nunca muestra pantalla. */
export type TabParamList = {
  Home: undefined;
  Explore: undefined;
  Create: undefined;
  MyProjects: { tab?: "mine" | "joined" | "saved" | "requests" } | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Authenticated: undefined;
  Welcome: undefined;
  Login: undefined;
  Signup: undefined;
  VerifyEmail: { email?: string } | undefined;
  ForgotPassword: undefined;
  AccountRequired: undefined;
  App: NavigatorScreenParams<TabParamList> | undefined;
  OnboardingName: undefined;
  OnboardingIntro: undefined;
  OnboardingRole: undefined;
  OnboardingRoleDetails: undefined;
  OnboardingSkills: undefined;
  OnboardingBio: undefined;
  OnboardingContact: undefined;
  OnboardingSuccess: undefined;
  CompleteProfile: undefined;
  EditProfile: undefined;
  CreateProject: NavigatorScreenParams<CreateProjectParamList> | undefined;
  ProjectDetail: { project: Project };
  TeamMembers: { project: Project };
  Comments: { project: Project };
  JoinRequest: { project: Project };
  RequestSent: undefined;
  Requests: { project: Project };
  EditProject: { project: Project };
  ApplicantProfile: { request: JoinRequest; project: Project };
  MemberJoined: { request: JoinRequest; project: Project };
  KoraNode: { project: Project };
  KoraNodeSynced: { project: Project };
  MeetingInProgress: { project: Project };
  MeetingNote: { project: Project; meeting: Meeting; justFinished?: boolean };
  EditMeeting: { project: Project; meeting: Meeting; justFinished?: boolean };
  MeetingHistory: { project: Project };
  KoraTagScan: undefined;
  KoraTagProfile: { profile: UserProfile };
  KoraTagSelectProject: { profile: UserProfile };
  KoraTagJoined: { profile: UserProfile; project: Project };
};

/** Props de una pantalla del stack principal. */
export type RootScreenProps<R extends keyof RootStackParamList> = StackScreenProps<RootStackParamList, R>;
/** Props de una pantalla de pestaña, que además navega hacia las rutas del stack padre. */
export type TabScreenProps<R extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, R>,
  RootScreenProps<keyof RootStackParamList>
>;
/** Props de un paso del asistente de crear proyecto. */
export type CreateProjectScreenProps<R extends keyof CreateProjectParamList> = StackScreenProps<CreateProjectParamList, R>;

declare global {
  // Patrón oficial de React Navigation para tipar useNavigation() sin genéricos.
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
