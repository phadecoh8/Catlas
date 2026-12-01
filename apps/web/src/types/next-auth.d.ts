import type { DefaultSession } from "next-auth";

type EnrollmentStatus = "pending" | "accepted" | "declined";

declare module "next-auth" {
  interface Session {
    redirectTo?: string;
    error?: string;
    user: DefaultSession["user"] & {
      id: string;
      role?: string;
      provider?: "student" | "admin";
      mfaVerified?: boolean;
      mustChangePassword?: boolean;
      enrollmentStatus?: EnrollmentStatus;
    };
  }

  interface User {
    role: string;
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: number;
    provider: "student" | "admin";
    mfaVerified: boolean;
    mustChangePassword: boolean;
    redirectTo: string;
    enrollmentStatus?: EnrollmentStatus;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    accessToken?: string;
    refreshToken?: string;
    accessTokenExpires?: number;
    mustChangePassword?: boolean;
    redirectTo?: string;
    sessionError?: string;
    authProvider?: "student" | "admin";
    mfaVerified?: boolean;
    enrollmentStatus?: EnrollmentStatus;
  }
}
