import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { headers } from "next/headers";
import { z } from "zod";
import { getEnv, getRequiredSecret } from "@/config/env";
import { ROUTES } from "@/config/routes";
import { authenticateWithCredentials } from "@/server/services/auth.service";
import { extractRequestMetadataFromHeaders } from "@/server/http/api-guard";

const credentialsSchema = z.object({
  email: z.string().email().max(191),
  password: z.string().min(1).max(256),
});

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const env = getEnv();
  const useSecureCookies =
    env.NODE_ENV === "production" && env.APP_BASE_URL.startsWith("https://");

  return {
    secret: getRequiredSecret("AUTH_SECRET"),
    // Auth.js v5 requires trustHost=true under production Next.js server;
    // proxy/api-guard + redirect callback enforce APP_BASE_URL origin pinning when TRUST_PROXY=false.
    trustHost: true,
    useSecureCookies,
    session: {
      strategy: "jwt",
      maxAge: 12 * 60 * 60,
    },
    pages: {
      signIn: ROUTES.login,
    },
    providers: [
      Credentials({
        id: "credentials",
        name: "Credentials",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(rawCredentials) {
          const parsed = credentialsSchema.safeParse(rawCredentials);
          if (!parsed.success) {
            return null;
          }

          const headerList = await headers();
          const meta = extractRequestMetadataFromHeaders(headerList);

          const authenticated = await authenticateWithCredentials({
            email: parsed.data.email,
            password: parsed.data.password,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          });

          if (!authenticated) {
            return null;
          }

          return {
            id: authenticated.id,
            email: authenticated.email,
            name: authenticated.name,
            roleCode: authenticated.roleCode,
            agentCode: authenticated.agentCode,
            locale: authenticated.locale,
            tokenVersion: authenticated.tokenVersion,
          };
        },
      }),
    ],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.sub = user.id;
          token.roleCode = (user as { roleCode: string }).roleCode;
          token.agentCode = (user as { agentCode: string | null }).agentCode;
          token.locale = (user as { locale: string }).locale;
          token.tokenVersion = (user as { tokenVersion: number }).tokenVersion;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user && token.sub) {
          session.user.id = token.sub;
          session.user.roleCode =
            typeof token.roleCode === "string" ? token.roleCode : "AGENT";
          session.user.agentCode =
            typeof token.agentCode === "string" ? token.agentCode : null;
          session.user.locale =
            typeof token.locale === "string" ? token.locale : "fr";
          session.user.tokenVersion =
            typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
        }
        return session;
      },
      async redirect({ url, baseUrl }) {
        let canonicalBase = env.APP_BASE_URL;
        if (env.TRUST_PROXY) {
          try {
            const parsedBase = new URL(baseUrl);
            const parsedApp = new URL(env.APP_BASE_URL);
            canonicalBase =
              parsedBase.host === parsedApp.host ? env.APP_BASE_URL : baseUrl;
          } catch {
            canonicalBase = baseUrl;
          }
        }
        if (url.startsWith("/") && !url.startsWith("//")) {
          return `${canonicalBase}${url}`;
        }
        try {
          const parsed = new URL(url);
          const expected = new URL(canonicalBase);
          if (parsed.origin === expected.origin) {
            return parsed.toString();
          }
        } catch {
          // Fallback safely to canonicalBase
        }
        return canonicalBase;
      },
    },
  };
});
