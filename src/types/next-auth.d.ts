import "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    roleCode: string;
    agentCode: string | null;
    locale: string;
    tokenVersion: number;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      roleCode: string;
      agentCode: string | null;
      locale: string;
      tokenVersion: number;
    };
  }
}
