import { Router, type IRouter } from "express";
import * as msal from "@azure/msal-node";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db, microsoftIdentitiesTable, auditLogsTable } from "@workspace/db";
import { logger } from "../lib/logger";

const REDIRECT_URI_PATH = "/api/auth/callback";

function getMsalConfig() {
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  const tenantId = process.env.AZURE_TENANT_ID || "common";

  if (!clientId || !clientSecret) {
    return null;
  }

  return {
    auth: {
      clientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      clientSecret,
    },
    system: {
      loggerOptions: {
        loggerCallback: () => {},
        piiLoggingEnabled: false,
        logLevel: msal.LogLevel.Error,
      },
    },
  };
}

function getRedirectUri(req: any) {
  const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return `${protocol}://${host}${REDIRECT_URI_PATH}`;
}

const SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "User.Read",
  "Files.Read",
  "Files.Read.All",
  "Sites.Read.All",
];

const router: IRouter = Router();

router.get("/auth/status", async (_req, res): Promise<void> => {
  const msalConfig = getMsalConfig();
  res.json({
    configured: !!msalConfig,
    hasClientId: !!process.env.AZURE_CLIENT_ID,
    hasClientSecret: !!process.env.AZURE_CLIENT_SECRET,
    tenantId: process.env.AZURE_TENANT_ID || "common",
  });
});

router.get("/auth/login", async (req, res): Promise<void> => {
  try {
    const config = getMsalConfig();
    if (!config) {
      res.status(500).json({ error: "Microsoft authentication not configured. Set AZURE_CLIENT_ID and AZURE_CLIENT_SECRET." });
      return;
    }

    const cca = new msal.ConfidentialClientApplication(config);
    const redirectUri = getRedirectUri(req);

    const state = crypto.randomBytes(32).toString("hex");
    (req.session as any).oauthState = state;

    const authUrl = await cca.getAuthCodeUrl({
      scopes: SCOPES,
      redirectUri,
      prompt: "select_account",
      state,
    });

    req.session.save((err) => {
      if (err) {
        logger.error({ err }, "Failed to save session for login state");
      }
      res.json({ authUrl });
    });
  } catch (err: any) {
    logger.error({ err }, "Login initiation failed");
    res.status(500).json({ error: "Failed to initiate login: " + err.message });
  }
});

router.get("/auth/callback", async (req, res): Promise<void> => {
  const { code, error, error_description, state } = req.query;
  const baseUrl = process.env.BASE_URL || "/";

  logger.info({ hasCode: !!code, hasError: !!error, hasState: !!state }, "Auth callback received");

  if (error) {
    logger.error({ error, error_description }, "OAuth error from Microsoft");
    res.redirect(`${baseUrl}login?error=${encodeURIComponent(String(error_description || error))}`);
    return;
  }

  if (!code) {
    res.status(400).json({ error: "No authorization code provided" });
    return;
  }

  const expectedState = (req.session as any)?.oauthState;
  if (!expectedState || expectedState !== String(state)) {
    logger.warn({ expectedState: !!expectedState, receivedState: !!state, match: expectedState === String(state) }, "OAuth state mismatch - session may have been lost");
  }

  delete (req.session as any).oauthState;

  const config = getMsalConfig();
  if (!config) {
    res.status(500).json({ error: "Microsoft authentication not configured" });
    return;
  }

  try {
    const cca = new msal.ConfidentialClientApplication(config);
    const redirectUri = getRedirectUri(req);

    logger.info({ redirectUri }, "Acquiring token by code");

    const tokenResponse = await cca.acquireTokenByCode({
      code: String(code),
      scopes: SCOPES,
      redirectUri,
    });

    if (!tokenResponse || !tokenResponse.account) {
      logger.error("Token response missing account");
      res.redirect(`${baseUrl}login?error=${encodeURIComponent("فشل الحصول على الرمز المميز")}`);
      return;
    }

    let refreshToken: string | null = null;
    try {
      const cache = cca.getTokenCache().serialize();
      const cacheData = JSON.parse(cache);
      const refreshTokens = cacheData.RefreshToken || {};
      const firstKey = Object.keys(refreshTokens)[0];
      if (firstKey) {
        refreshToken = refreshTokens[firstKey].secret;
        logger.info("Refresh token extracted from MSAL cache");
      }
    } catch (cacheErr: any) {
      logger.warn({ err: cacheErr.message }, "Could not extract refresh token from cache");
    }

    const account = tokenResponse.account;
    const microsoftId = account.homeAccountId || account.localAccountId;
    const tenantId = account.tenantId;

    logger.info({ microsoftId, tenantId, name: account.name }, "Token acquired successfully");

    let userInfo: any = {};
    try {
      const graphResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
        headers: { Authorization: `Bearer ${tokenResponse.accessToken}` },
      });
      if (graphResponse.ok) {
        userInfo = await graphResponse.json();
      }
    } catch (_e) {}

    let orgInfo: any = {};
    try {
      const orgResponse = await fetch("https://graph.microsoft.com/v1.0/organization", {
        headers: { Authorization: `Bearer ${tokenResponse.accessToken}` },
      });
      if (orgResponse.ok) {
        const orgData = await orgResponse.json();
        orgInfo = orgData.value?.[0] || {};
      }
    } catch (_e) {}

    const [existing] = await db
      .select()
      .from(microsoftIdentitiesTable)
      .where(eq(microsoftIdentitiesTable.microsoftId, microsoftId));

    const identityData = {
      microsoftId,
      displayName: userInfo.displayName || account.name || null,
      email: userInfo.mail || userInfo.userPrincipalName || account.username || null,
      tenantId,
      tenantName: orgInfo.displayName || null,
      accountType: account.environment?.includes("login.microsoftonline.com") ? "work_school" : "personal",
      roles: (userInfo.roles || []) as unknown as Record<string, unknown>,
      accessToken: tokenResponse.accessToken,
      refreshToken: null,
      tokenExpiry: tokenResponse.expiresOn ? new Date(tokenResponse.expiresOn.getTime()) : null,
      lastLoginAt: new Date(),
      isActive: true,
    };

    let identityId: number;

    if (existing) {
      const [updated] = await db
        .update(microsoftIdentitiesTable)
        .set(identityData)
        .where(eq(microsoftIdentitiesTable.id, existing.id))
        .returning();
      identityId = updated.id;
    } else {
      const [created] = await db
        .insert(microsoftIdentitiesTable)
        .values(identityData)
        .returning();
      identityId = created.id;
    }

    await db.insert(auditLogsTable).values({
      identityId,
      action: "login",
      category: "auth",
      details: `تسجيل دخول: ${identityData.displayName || identityData.email}`,
      severity: "info",
    });

    (req.session as any).identityId = identityId;
    (req.session as any).accessToken = tokenResponse.accessToken;
    if (refreshToken) {
      (req.session as any).refreshToken = refreshToken;
    }

    logger.info({ identityId }, "Login successful, saving session");

    req.session.save((err) => {
      if (err) {
        logger.error({ err }, "Failed to save session after login");
        res.redirect(`${baseUrl}login?error=${encodeURIComponent("فشل حفظ الجلسة")}`);
        return;
      }
      logger.info("Session saved, redirecting to app");
      res.redirect(`${baseUrl}`);
    });
  } catch (err: any) {
    logger.error({ err: err.message, stack: err.stack }, "Auth callback error");
    res.redirect(`${baseUrl}login?error=${encodeURIComponent("فشل تسجيل الدخول: " + err.message)}`);
  }
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const identityId = (req.session as any)?.identityId;

  if (!identityId) {
    res.status(401).json({ authenticated: false });
    return;
  }

  try {
    const [identity] = await db
      .select({
        id: microsoftIdentitiesTable.id,
        displayName: microsoftIdentitiesTable.displayName,
        email: microsoftIdentitiesTable.email,
        tenantId: microsoftIdentitiesTable.tenantId,
        tenantName: microsoftIdentitiesTable.tenantName,
        accountType: microsoftIdentitiesTable.accountType,
        lastLoginAt: microsoftIdentitiesTable.lastLoginAt,
      })
      .from(microsoftIdentitiesTable)
      .where(eq(microsoftIdentitiesTable.id, identityId));

    if (!identity) {
      res.status(401).json({ authenticated: false });
      return;
    }

    res.json({ authenticated: true, user: identity });
  } catch (_e) {
    res.status(500).json({ authenticated: false, error: "Database error" });
  }
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const identityId = (req.session as any)?.identityId;

  if (identityId) {
    try {
      await db.insert(auditLogsTable).values({
        identityId,
        action: "logout",
        category: "auth",
        details: "تسجيل خروج",
        severity: "info",
      });
    } catch (_e) {}
  }

  req.session.destroy(() => {});
  res.json({ success: true });
});

router.get("/auth/tenant-info", async (req, res): Promise<void> => {
  const accessToken = (req.session as any)?.accessToken;

  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const checks: Record<string, any> = {
    signIn: { status: "success", message: "تم تسجيل الدخول بنجاح" },
    organization: { status: "checking" },
    oneDrive: { status: "checking" },
    sharePoint: { status: "checking" },
    graphAccess: { status: "checking" },
  };

  try {
    const orgRes = await fetch("https://graph.microsoft.com/v1.0/organization", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (orgRes.ok) {
      const orgData = await orgRes.json();
      const org = orgData.value?.[0];
      checks.organization = {
        status: "success",
        message: `المؤسسة: ${org?.displayName || "غير معروف"}`,
        data: { displayName: org?.displayName, tenantType: org?.tenantType, verifiedDomains: org?.verifiedDomains },
      };
    } else {
      checks.organization = { status: "warning", message: "لا يمكن الوصول لمعلومات المؤسسة" };
    }
  } catch (_e) {
    checks.organization = { status: "error", message: "فشل الاتصال بخدمة المؤسسة" };
  }

  try {
    const driveRes = await fetch("https://graph.microsoft.com/v1.0/me/drive", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (driveRes.ok) {
      const driveData = await driveRes.json();
      checks.oneDrive = {
        status: "success",
        message: `OneDrive متاح - ${driveData.driveType || "personal"}`,
        data: { driveType: driveData.driveType, quota: driveData.quota },
      };
    } else {
      checks.oneDrive = { status: "error", message: "لا يمكن الوصول إلى OneDrive" };
    }
  } catch (_e) {
    checks.oneDrive = { status: "error", message: "فشل الاتصال بـ OneDrive" };
  }

  try {
    const sitesRes = await fetch("https://graph.microsoft.com/v1.0/sites?search=*&$top=1", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (sitesRes.ok) {
      checks.sharePoint = { status: "success", message: "SharePoint متاح" };
    } else {
      checks.sharePoint = { status: "warning", message: "لا يمكن الوصول إلى SharePoint" };
    }
  } catch (_e) {
    checks.sharePoint = { status: "error", message: "فشل الاتصال بـ SharePoint" };
  }

  try {
    const meRes = await fetch("https://graph.microsoft.com/v1.0/me?$select=id,displayName,mail", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (meRes.ok) {
      checks.graphAccess = { status: "success", message: "Microsoft Graph API متاح" };
    } else {
      checks.graphAccess = { status: "error", message: "لا يمكن الوصول إلى Microsoft Graph" };
    }
  } catch (_e) {
    checks.graphAccess = { status: "error", message: "فشل الاتصال بـ Microsoft Graph" };
  }

  const allSuccess = Object.values(checks).every((c) => c.status === "success");
  const hasErrors = Object.values(checks).some((c) => c.status === "error");

  res.json({
    overallStatus: allSuccess ? "ready" : hasErrors ? "action_needed" : "partially_ready",
    checks,
  });
});

export default router;
