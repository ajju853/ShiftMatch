export type AuthStackParamList = {
    Login: undefined;
    OTP: { phone: string };
    RoleSelection: undefined;
    WorkerOnboarding: undefined;
    EmployerOnboarding: undefined;
};

export type WorkerTabParamList = {
    Discover: undefined;
    Matches: undefined;
    Chat: undefined;
    Profile: undefined;
};

export type EmployerTabParamList = {
    Shifts: undefined;
    Applicants: undefined;
    Chat: undefined;
    Profile: undefined;
};

export type RootStackParamList = {
    Auth: undefined;
    WorkerApp: undefined;
    EmployerApp: undefined;
};
