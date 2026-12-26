export type AuthStackParamList = {
  Login: undefined;
  OTP: { phone: string; devOtp?: string | null };
  RoleSelection: { phone: string; code: string };
};

export type WorkerTabParamList = {
  Discover: undefined;
  Matches: undefined;
  Chat: { matchId?: string } | undefined;
  Profile: undefined;
};

export type EmployerTabParamList = {
  Shifts: undefined;
  Chat: { matchId?: string } | undefined;
  Fees: undefined;
  Profile: undefined;
};
