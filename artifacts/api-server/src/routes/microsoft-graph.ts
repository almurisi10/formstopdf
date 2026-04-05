import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import {
  db,
  connectedSourcesTable,
  auditLogsTable,
  importBatchesTable,
  classroomsTable,
  studentsTable,
  responsesTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function getAccessToken(req: any): string | null {
  return (req.session as any)?.accessToken || null;
}

function getRefreshToken(req: any): string | null {
  return (req.session as any)?.refreshToken || null;
}

function getIdentityId(req: any): number | null {
  return (req.session as any)?.identityId || null;
}

async function graphFetch(accessToken: string, url: string) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Graph API error ${res.status}: ${text}`);
  }
  return res.json();
}

router.get("/graph/files", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { path, search } = req.query;
  let url = "https://graph.microsoft.com/v1.0/me/drive/root/children?$select=id,name,size,lastModifiedDateTime,webUrl,file,folder&$top=50";

  if (path && path !== "/") {
    url = `https://graph.microsoft.com/v1.0/me/drive/root:/${path}:/children?$select=id,name,size,lastModifiedDateTime,webUrl,file,folder&$top=50`;
  }

  if (search) {
    url = `https://graph.microsoft.com/v1.0/me/drive/root/search(q='${encodeURIComponent(String(search))}')?\$select=id,name,size,lastModifiedDateTime,webUrl,file,folder,parentReference&$top=50&$filter=file/mimeType eq 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or file/mimeType eq 'application/vnd.ms-excel'`;
  }

  try {
    const data = await graphFetch(accessToken, url);
    const files = (data.value || []).map((item: any) => ({
      id: item.id,
      name: item.name,
      size: item.size,
      lastModified: item.lastModifiedDateTime,
      webUrl: item.webUrl,
      isFolder: !!item.folder,
      isExcel: item.file?.mimeType?.includes("spreadsheet") || item.name?.match(/\.(xlsx|xls|csv)$/i),
      mimeType: item.file?.mimeType || null,
      parentPath: item.parentReference?.path || null,
    }));
    res.json({ files, nextLink: data["@odata.nextLink"] || null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/graph/sharepoint-sites", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  try {
    const data = await graphFetch(accessToken, "https://graph.microsoft.com/v1.0/sites?search=*&$top=20&$select=id,displayName,webUrl,description");
    const sites = (data.value || []).map((site: any) => ({
      id: site.id,
      name: site.displayName,
      webUrl: site.webUrl,
      description: site.description,
    }));
    res.json({ sites });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/graph/site-files/:siteId", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  try {
    const driveData = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0/sites/${req.params.siteId}/drive`);
    const filesData = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0/drives/${driveData.id}/root/children?$select=id,name,size,lastModifiedDateTime,webUrl,file,folder&$top=50`);
    const files = (filesData.value || []).map((item: any) => ({
      id: item.id,
      name: item.name,
      size: item.size,
      lastModified: item.lastModifiedDateTime,
      webUrl: item.webUrl,
      isFolder: !!item.folder,
      isExcel: item.file?.mimeType?.includes("spreadsheet") || item.name?.match(/\.(xlsx|xls|csv)$/i),
      driveId: driveData.id,
    }));
    res.json({ files, driveId: driveData.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/graph/import-workbook", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  const identityId = getIdentityId(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { driveId, itemId, fileName, webUrl } = req.body;
  if (!itemId) {
    res.status(400).json({ error: "Missing itemId" });
    return;
  }

  try {
    const drivePrefix = driveId
      ? `https://graph.microsoft.com/v1.0/drives/${driveId}`
      : "https://graph.microsoft.com/v1.0/me/drive";

    const contentUrl = `${drivePrefix}/items/${itemId}/content`;
    const contentRes = await fetch(contentUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!contentRes.ok) {
      throw new Error(`Failed to download file: ${contentRes.status}`);
    }

    const buffer = Buffer.from(await contentRes.arrayBuffer());

    const XLSX = await import("xlsx");
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      res.status(400).json({ error: "الملف لا يحتوي على أي ورقة عمل" });
      return;
    }

    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, unknown>[];

    if (jsonData.length === 0) {
      res.status(400).json({ error: "الملف لا يحتوي على بيانات" });
      return;
    }

    const columns = Object.keys(jsonData[0] || {});
    const sampleData = jsonData.slice(0, 5);

    const [batch] = await db
      .insert(importBatchesTable)
      .values({
        filename: fileName || "OneDrive Workbook",
        status: "parsed",
        totalRows: jsonData.length,
        columns: columns as unknown as Record<string, unknown>,
        sampleData: sampleData as unknown as Record<string, unknown>,
        rawData: jsonData as unknown as Record<string, unknown>,
      })
      .returning();

    if (identityId) {
      await db.insert(connectedSourcesTable).values({
        identityId,
        sourceType: driveId ? "sharepoint_workbook" : "onedrive_workbook",
        name: fileName || "Workbook",
        driveId: driveId || null,
        itemId,
        webUrl: webUrl || null,
        syncStatus: "imported",
        lastSyncAt: new Date(),
      });

      await db.insert(auditLogsTable).values({
        identityId,
        action: "import_workbook",
        category: "data",
        details: `استيراد ملف: ${fileName || "workbook"} - ${jsonData.length} سجل`,
        severity: "info",
      });
    }

    res.status(201).json({
      id: batch.id,
      filename: batch.filename,
      status: batch.status,
      totalRows: batch.totalRows,
      columns,
      sampleData,
      createdAt: batch.createdAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

function extractFormIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const idParam = parsed.searchParams.get("id");
    if (idParam) return idParam;

    const pathMatch = url.match(/\/forms\/([a-zA-Z0-9_-]+)/);
    if (pathMatch) return pathMatch[1];

    const respMatch = url.match(/ResponsePage\.aspx\?id=([^&]+)/i);
    if (respMatch) return decodeURIComponent(respMatch[1]);

    const designMatch = url.match(/\/designpage#FormId=([^&]+)/i);
    if (designMatch) return decodeURIComponent(designMatch[1]);

    return null;
  } catch {
    const match = url.match(/[?&]id=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

async function tryFormsApiDirectAccess(
  token: string,
  tenantIds: string[],
  userId: string,
  formId: string | null,
): Promise<{ forms?: any[]; questions?: any[]; responses?: any[]; error?: string; method?: string }> {

  const formsApiPatterns: string[] = [];
  for (const tid of tenantIds) {
    formsApiPatterns.push(`https://forms.office.com/formapi/api/${tid}/users/${userId}/light/forms`);
    formsApiPatterns.push(`https://forms.office.com/formapi/api/${tid}/users/${userId}/forms`);
  }

  for (const baseUrl of formsApiPatterns) {
    try {
      const res = await fetch(baseUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        const data = await res.json();
        const allForms = data.value || data || [];
        logger.info({ baseUrl, formsCount: allForms.length }, "Forms API pattern succeeded");

        if (formId && allForms.length > 0) {
          const matched = allForms.find((f: any) =>
            f.id === formId || String(f.respondUrl || "").includes(formId) || String(f.id || "").includes(formId)
          );
          if (matched) {
            const fId = matched.id;
            const questionsBaseUrl = baseUrl.replace(/\/forms$/, "").replace(/\/light\/forms$/, "");

            let questions: any[] = [];
            try {
              const qRes = await fetch(`${questionsBaseUrl}/forms('${fId}')/questions`, {
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              });
              if (qRes.ok) {
                const qData = await qRes.json();
                questions = qData.value || qData || [];
              }
            } catch (_) {}

            let responses: any[] = [];
            try {
              const rRes = await fetch(`${questionsBaseUrl}/forms('${fId}')/responses`, {
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              });
              if (rRes.ok) {
                const rData = await rRes.json();
                responses = rData.value || rData || [];
              }
            } catch (_) {}

            return { questions, responses, method: baseUrl };
          }
        }

        return { forms: allForms, method: baseUrl };
      } else {
        const errText = await res.text();
        logger.debug({ baseUrl, status: res.status, error: errText }, "Forms API pattern failed");
      }
    } catch (e: any) {
      logger.debug({ baseUrl, err: e.message }, "Forms API pattern exception");
    }
  }

  return { error: "All Forms API patterns failed" };
}

async function acquireFormsToken(refreshToken: string | null, graphAccessToken: string): Promise<{ token: string | null; error: string | null }> {
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  const tenantId = process.env.AZURE_TENANT_ID || "common";
  if (!clientId || !clientSecret) return { token: null, error: "Missing AZURE_CLIENT_ID or AZURE_CLIENT_SECRET" };

  const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

  const formsScopes = [
    "https://forms.office.com/.default",
    "https://forms.office.com/user_impersonation",
  ];

  if (refreshToken) {
    for (const scope of formsScopes) {
      try {
        const body = new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          scope,
        });

        const res = await fetch(tokenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        });

        const data = await res.json();
        if (res.ok && data.access_token) {
          logger.info({ scope }, "Forms token acquired via refresh_token");
          return { token: data.access_token, error: null };
        }
        logger.debug({ scope, error: data.error, description: data.error_description }, "Refresh token exchange failed for scope");
      } catch (e: any) {
        logger.debug({ scope, err: e.message }, "Refresh token exchange exception");
      }
    }
  }

  for (const scope of formsScopes) {
    try {
      const body = new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        client_id: clientId,
        client_secret: clientSecret,
        assertion: graphAccessToken,
        scope,
        requested_token_use: "on_behalf_of",
      });

      const res = await fetch(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });

      const data = await res.json();
      if (res.ok && data.access_token) {
        logger.info({ scope }, "Forms token acquired via OBO");
        return { token: data.access_token, error: null };
      }
      logger.debug({ scope, error: data.error, description: data.error_description }, "OBO failed for scope");
    } catch (e: any) {
      logger.debug({ scope, err: e.message }, "OBO exception");
    }
  }

  return { token: null, error: "لم يتمكن النظام من الحصول على رمز Forms. تأكد من تسجيل الخروج وإعادة تسجيل الدخول." };
}

async function fetchFormsApi(token: string, url: string) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Forms API ${res.status}: ${text}`);
  }
  return res.json();
}

async function getUserIdFromGraph(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=id", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.id || null;
  } catch {
    return null;
  }
}

async function getUserProfile(accessToken: string): Promise<{ id: string; upn: string; homeTenantId: string | null } | null> {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=id,userPrincipalName,mail", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const upn = data.userPrincipalName || "";

    let homeTenantId: string | null = null;
    const extMatch = upn.match(/^[^_]+_([^#]+)#EXT#@/i);
    if (extMatch) {
      const homeDomain = extMatch[1];
      try {
        const wellKnownRes = await fetch(`https://login.microsoftonline.com/${homeDomain}/.well-known/openid-configuration`);
        if (wellKnownRes.ok) {
          const wellKnown = await wellKnownRes.json();
          const issuerMatch = wellKnown.issuer?.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
          if (issuerMatch) {
            homeTenantId = issuerMatch[1];
            logger.info({ homeDomain, homeTenantId }, "Resolved guest user home tenant");
          }
        }
      } catch (e: any) {
        logger.warn({ homeDomain, err: e.message }, "Failed to resolve home tenant");
      }
    }

    return { id: data.id, upn, homeTenantId };
  } catch {
    return null;
  }
}

async function getHomeUserIdViaRefreshToken(
  refreshToken: string,
  homeTenantId: string,
): Promise<string | null> {
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) return null;

  try {
    const tokenUrl = `https://login.microsoftonline.com/${homeTenantId}/oauth2/v2.0/token`;
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      scope: "https://graph.microsoft.com/User.Read",
    });

    const res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!res.ok) {
      const errData = await res.json();
      logger.warn({ homeTenantId, error: errData.error, description: errData.error_description }, "Failed to get home tenant Graph token");
      return null;
    }

    const tokenData = await res.json();
    const homeGraphToken = tokenData.access_token;

    const meRes = await fetch("https://graph.microsoft.com/v1.0/me?$select=id", {
      headers: { Authorization: `Bearer ${homeGraphToken}` },
    });

    if (!meRes.ok) return null;
    const meData = await meRes.json();
    logger.info({ homeUserId: meData.id, homeTenantId }, "Resolved home tenant user ID");
    return meData.id || null;
  } catch (e: any) {
    logger.warn({ err: e.message }, "Failed to resolve home user ID");
    return null;
  }
}

async function getFormsTokenForHomeTenant(
  refreshToken: string,
  homeTenantId: string,
): Promise<string | null> {
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) return null;

  const tokenUrl = `https://login.microsoftonline.com/${homeTenantId}/oauth2/v2.0/token`;
  const scopes = ["https://forms.office.com/.default", "https://forms.office.com/user_impersonation"];

  for (const scope of scopes) {
    try {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        scope,
      });

      const res = await fetch(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.access_token) {
          logger.info({ homeTenantId, scope }, "Got Forms token for home tenant");
          return data.access_token;
        }
      }
    } catch (_) {}
  }
  return null;
}

function getTenantsToTry(configuredTenantId: string, homeTenantId: string | null): string[] {
  const tenants = [configuredTenantId];
  if (homeTenantId && homeTenantId !== configuredTenantId) {
    tenants.unshift(homeTenantId);
  }
  tenants.push("common");
  return [...new Set(tenants)];
}

function convertFormsResponsesToRows(questions: any[], responses: any[]): Record<string, unknown>[] {
  const questionMap: Record<string, string> = {};
  questions.forEach((q: any) => {
    const qId = q.id || q.questionId;
    questionMap[qId] = q.title || q.displayName || q.text?.content || `سؤال ${q.order || qId}`;
  });

  return responses.map((r: any) => {
    const row: Record<string, unknown> = {};
    row["معرف الاستجابة"] = r.id || r.responseId || "";
    row["تاريخ الإرسال"] = r.submitDate || r.submittedDateTime || r.createdDateTime || "";
    row["المستجيب"] = r.responder || r.respondent?.displayName || r.respondent?.email || "مجهول";

    const answers = r.answers || [];
    answers.forEach((a: any) => {
      const qId = a.questionId;
      const qName = questionMap[qId] || qId;
      if (a.value !== undefined && a.value !== null) {
        row[qName] = a.value;
      } else if (a.answer !== undefined && a.answer !== null) {
        row[qName] = a.answer;
      } else if (a.choiceValues && a.choiceValues.length > 0) {
        row[qName] = a.choiceValues.join("، ");
      } else if (a.dateValue) {
        row[qName] = a.dateValue;
      } else if (a.numberValue !== undefined && a.numberValue !== null) {
        row[qName] = a.numberValue;
      } else {
        row[qName] = "";
      }
    });
    return row;
  });
}

async function importResponsesAndSave(
  jsonData: Record<string, unknown>[],
  formTitle: string,
  questionsCount: number,
  formsUrl: string,
  formId: string,
  identityId: number | null,
) {
  const columns = Object.keys(jsonData[0] || {});
  const sampleData = jsonData.slice(0, 5);

  const [batch] = await db
    .insert(importBatchesTable)
    .values({
      filename: `${formTitle} - استجابات مباشرة`,
      status: "parsed",
      totalRows: jsonData.length,
      columns: columns as unknown as Record<string, unknown>,
      sampleData: sampleData as unknown as Record<string, unknown>,
      rawData: jsonData as unknown as Record<string, unknown>,
    })
    .returning();

  if (identityId) {
    await db.insert(connectedSourcesTable).values({
      identityId,
      sourceType: "forms_direct",
      name: formTitle,
      itemId: formId,
      webUrl: formsUrl,
      syncStatus: "imported",
      lastSyncAt: new Date(),
    });

    await db.insert(auditLogsTable).values({
      identityId,
      action: "import_forms_direct",
      category: "data",
      details: `استيراد مباشر من Forms: ${formTitle} - ${jsonData.length} استجابة - ${questionsCount} سؤال`,
      severity: "info",
    });
  }

  return {
    status: "imported" as const,
    method: "direct_api",
    formTitle,
    questionsCount,
    batch: {
      id: batch.id,
      filename: batch.filename,
      status: batch.status,
      totalRows: batch.totalRows,
      columns,
      sampleData,
    },
  };
}

router.get("/graph/forms-diagnostic", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const configuredTenantId = process.env.AZURE_TENANT_ID || "common";
  const profile = await getUserProfile(accessToken);
  const tenantsToTry = getTenantsToTry(configuredTenantId, profile?.homeTenantId || null);

  const diagnostics: Record<string, unknown> = {
    configuredTenantId,
    tenantsToTry,
    hasAccessToken: true,
    tokenLength: accessToken.length,
    isGuestUser: !!profile?.homeTenantId,
    homeTenantId: profile?.homeTenantId || null,
    userId: profile?.id,
    userEmail: profile?.upn,
    graphApiWorks: !!profile,
  };

  const refreshTk = getRefreshToken(req);
  diagnostics.hasRefreshToken = !!refreshTk;
  const { token: formsToken, error: formsTokenErr } = await acquireFormsToken(refreshTk, accessToken);
  diagnostics.formsTokenObtained = !!formsToken;
  diagnostics.formsTokenError = formsTokenErr;

  let homeUserId: string | null = null;
  let homeFormsToken: string | null = null;
  if (profile?.homeTenantId && refreshTk) {
    homeUserId = await getHomeUserIdViaRefreshToken(refreshTk, profile.homeTenantId);
    homeFormsToken = await getFormsTokenForHomeTenant(refreshTk, profile.homeTenantId);
  }
  diagnostics.homeUserId = homeUserId;
  diagnostics.homeFormsTokenObtained = !!homeFormsToken;

  const userIdCombos: { userId: string; tenantId: string; label: string }[] = [];
  if (homeUserId && profile?.homeTenantId) {
    userIdCombos.push({ userId: homeUserId, tenantId: profile.homeTenantId, label: "homeUser_homeTenant" });
  }
  if (profile?.id) {
    userIdCombos.push({ userId: profile.id, tenantId: configuredTenantId, label: "guestUser_configTenant" });
    if (profile.homeTenantId) {
      userIdCombos.push({ userId: profile.id, tenantId: profile.homeTenantId, label: "guestUser_homeTenant" });
    }
  }

  const tokensToTest = [
    ...(homeFormsToken ? [{ token: homeFormsToken, label: "homeFormsToken" }] : []),
    ...(formsToken ? [{ token: formsToken, label: "formsToken" }] : []),
    { token: accessToken, label: "graphToken" },
  ];

  const apiResults: Record<string, unknown> = {};
  for (const { token, label } of tokensToTest) {
    for (const combo of userIdCombos) {
      const testUrls = [
        { url: `https://forms.office.com/formapi/api/${combo.tenantId}/users/${combo.userId}/light/forms`, tag: "light" },
        { url: `https://forms.office.com/formapi/api/${combo.tenantId}/users/${combo.userId}/forms`, tag: "standard" },
      ];
      for (const { url, tag } of testUrls) {
        try {
          const fRes = await fetch(url, {
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          });
          const key = `${label}_${combo.label}_${tag}`;
          if (fRes.ok) {
            const fData = await fRes.json();
            apiResults[key] = { works: true, formsCount: (fData.value || fData || []).length };
          } else {
            const errText = await fRes.text();
            apiResults[key] = { works: false, status: fRes.status, error: errText.substring(0, 200) };
          }
        } catch (e: any) {
          const key = `${label}_${combo.label}_${tag}`;
          apiResults[key] = { works: false, error: e.message };
        }
      }
    }
  }

  diagnostics.apiResults = apiResults;
  res.json({ diagnostics });
});

router.get("/graph/forms", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const tenantId = process.env.AZURE_TENANT_ID || "common";
  const userId = await getUserIdFromGraph(accessToken);
  const errors: string[] = [];

  const refreshTk = getRefreshToken(req);
  const { token: formsToken, error: formsTokenError } = await acquireFormsToken(refreshTk, accessToken);
  if (formsTokenError) errors.push(`Forms token: ${formsTokenError}`);
  if (formsToken && userId) {
    try {
      const data = await fetchFormsApi(formsToken, `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms`);
      const forms = (data.value || data || []).map((f: any) => ({
        id: f.id,
        title: f.title || f.displayName || "بدون عنوان",
        description: f.description || "",
        createdDateTime: f.createdDateTime,
        responseCount: f.responseCount,
      }));
      res.json({ forms, method: "forms_api" });
      return;
    } catch (e: any) {
      errors.push(`Forms API: ${e.message}`);
    }
  }

  try {
    const data = await graphFetch(accessToken, "https://graph.microsoft.com/beta/me/forms");
    const forms = (data.value || []).map((f: any) => ({
      id: f.id,
      title: f.title || f.displayName || "بدون عنوان",
      description: f.description || "",
      createdDateTime: f.createdDateTime,
    }));
    res.json({ forms, method: "graph_beta" });
    return;
  } catch (e: any) {
    errors.push(`Graph Beta: ${e.message}`);
  }

  res.status(500).json({
    error: "لم يتمكن النظام من الوصول لنماذج Forms",
    details: errors,
    hint: "تأكد من إضافة صلاحية Forms في Azure Portal: API permissions → Add → Microsoft Forms → Delegated → user_impersonation",
  });
});

router.post("/graph/import-forms-link", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  const refreshTk = getRefreshToken(req);
  const identityId = getIdentityId(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { formsUrl } = req.body;
  if (!formsUrl) {
    res.status(400).json({ error: "Missing formsUrl" });
    return;
  }

  const urlFormId = extractFormIdFromUrl(formsUrl);
  const configuredTenantId = process.env.AZURE_TENANT_ID || "common";
  const profile = await getUserProfile(accessToken);
  const guestUserId = profile?.id || await getUserIdFromGraph(accessToken);
  const homeTenantId = profile?.homeTenantId;
  const errors: string[] = [];

  try {
    let homeUserId: string | null = null;
    if (homeTenantId && refreshTk) {
      homeUserId = await getHomeUserIdViaRefreshToken(refreshTk, homeTenantId);
      if (homeUserId) {
        logger.info({ homeUserId, guestUserId, homeTenantId }, "Resolved home tenant user ID for guest");
      }
    }

    const userIdCombos: { userId: string; tenantId: string; label: string }[] = [];

    if (homeUserId && homeTenantId) {
      userIdCombos.push({ userId: homeUserId, tenantId: homeTenantId, label: "home_tenant" });
    }
    if (guestUserId) {
      userIdCombos.push({ userId: guestUserId, tenantId: configuredTenantId, label: "configured_tenant" });
      if (homeTenantId) {
        userIdCombos.push({ userId: guestUserId, tenantId: homeTenantId, label: "guest_in_home" });
      }
    }

    logger.info({ urlFormId, userIdCombos: userIdCombos.map(c => c.label), isGuest: !!homeTenantId }, "Starting Forms import");

    const tokensToTry: { token: string; label: string }[] = [];

    if (homeTenantId && refreshTk) {
      const homeFormsToken = await getFormsTokenForHomeTenant(refreshTk, homeTenantId);
      if (homeFormsToken) {
        tokensToTry.push({ token: homeFormsToken, label: "Home Forms token" });
      }
    }

    const { token: formsToken, error: formsTokenError } = await acquireFormsToken(refreshTk, accessToken);
    if (formsToken) {
      tokensToTry.push({ token: formsToken, label: "Forms API token" });
    } else if (formsTokenError) {
      errors.push(`Forms token: ${formsTokenError}`);
    }

    tokensToTry.push({ token: accessToken, label: "Graph access token" });

    for (const { token, label } of tokensToTry) {
      for (const combo of userIdCombos) {
        logger.info({ label, comboLabel: combo.label }, "Trying Forms API");

        const result = await tryFormsApiDirectAccess(token, [combo.tenantId], combo.userId, urlFormId);

        if (result.responses && result.responses.length > 0) {
          const jsonData = convertFormsResponsesToRows(result.questions || [], result.responses);
          const formTitle = "نموذج Forms";
          const importResult = await importResponsesAndSave(jsonData, formTitle, (result.questions || []).length, formsUrl, urlFormId || "unknown", identityId);
          res.status(201).json({ ...importResult, method: `${label}+${combo.label}` });
          return;
        }

        if (result.forms && result.forms.length > 0) {
          if (result.forms.length === 1) {
            const singleForm = result.forms[0];
            const directResult = await tryFormsApiDirectAccess(token, [combo.tenantId], combo.userId, singleForm.id);
            if (directResult.responses && directResult.responses.length > 0) {
              const jsonData = convertFormsResponsesToRows(directResult.questions || [], directResult.responses);
              const formTitle = singleForm.title || singleForm.displayName || "نموذج Forms";
              const importResult = await importResponsesAndSave(jsonData, formTitle, (directResult.questions || []).length, formsUrl, singleForm.id, identityId);
              res.status(201).json({ ...importResult, method: `${label}+${combo.label}` });
              return;
            }
          }

          res.json({
            status: "select_form",
            message: `تم العثور على ${result.forms.length} نموذج في حسابك. اختر النموذج المطلوب:`,
            forms: result.forms.map((f: any) => ({
              id: f.id,
              title: f.title || f.displayName || "بدون عنوان",
              description: f.description || "",
              createdDateTime: f.createdDateTime,
              responseCount: f.responseCount,
            })),
          });
          return;
        }

        if (result.error) {
          errors.push(`${label}+${combo.label}: ${result.error}`);
        }
      }
    }

    logger.warn({ errors }, "All strategies failed for forms import");
    res.json({
      status: "no_responses",
      message: "لم يتم العثور على استجابات",
      suggestion: "تأكد أنك منشئ النموذج وأن هناك استجابات مسجلة. سجّل خروج وأعد تسجيل الدخول ثم جرب مرة أخرى.",
      errors,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message, errors });
  }
});

router.post("/graph/import-forms-by-id", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  const identityId = getIdentityId(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { formId, formTitle, formsUrl } = req.body;
  if (!formId) {
    res.status(400).json({ error: "Missing formId" });
    return;
  }

  const refreshTk = getRefreshToken(req);
  const configuredTenantId = process.env.AZURE_TENANT_ID || "common";
  const profile = await getUserProfile(accessToken);
  const guestUserId = profile?.id || await getUserIdFromGraph(accessToken);
  const homeTenantId = profile?.homeTenantId;

  let homeUserId: string | null = null;
  if (homeTenantId && refreshTk) {
    homeUserId = await getHomeUserIdViaRefreshToken(refreshTk, homeTenantId);
  }

  const userId = homeUserId || guestUserId;
  const tenantId = homeTenantId || configuredTenantId;

  try {
    let formsToken: string | null = null;
    if (homeTenantId && refreshTk) {
      formsToken = await getFormsTokenForHomeTenant(refreshTk, homeTenantId);
    }
    if (!formsToken) {
      const result = await acquireFormsToken(refreshTk, accessToken);
      formsToken = result.token;
    }

    if (formsToken && userId) {
      try {
        let questions: any[] = [];
        try {
          const qUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms('${formId}')/questions`;
          const qData = await fetchFormsApi(formsToken, qUrl);
          questions = qData.value || qData || [];
        } catch (_e) {}

        const rUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms('${formId}')/responses`;
        const rData = await fetchFormsApi(formsToken, rUrl);
        const responses = rData.value || rData || [];

        if (responses.length === 0) {
          res.json({ status: "no_responses", message: "لا توجد استجابات في هذا النموذج بعد" });
          return;
        }

        const jsonData = convertFormsResponsesToRows(questions, responses);
        const title = formTitle || "نموذج Forms";
        const result = await importResponsesAndSave(jsonData, title, questions.length, formsUrl || "", formId, identityId);
        res.status(201).json(result);
        return;
      } catch (_e) {}
    }

    let questions: any[] = [];
    try {
      const qData = await graphFetch(accessToken, `https://graph.microsoft.com/beta/me/forms/${formId}/questions`);
      questions = qData.value || [];
    } catch (_e) {}

    const rData = await graphFetch(accessToken, `https://graph.microsoft.com/beta/me/forms/${formId}/responses`);
    const responses = rData.value || [];

    if (responses.length === 0) {
      res.json({ status: "no_responses", message: "لا توجد استجابات في هذا النموذج بعد" });
      return;
    }

    const jsonData = convertFormsResponsesToRows(questions, responses);
    const title = formTitle || "نموذج Forms";
    const result = await importResponsesAndSave(jsonData, title, questions.length, formsUrl || "", formId, identityId);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/graph/groups", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  try {
    const data = await graphFetch(accessToken, "https://graph.microsoft.com/v1.0/me/memberOf?$select=id,displayName,description,groupTypes,mailEnabled&$top=50");
    const groups = (data.value || [])
      .filter((g: any) => g["@odata.type"] === "#microsoft.graph.group")
      .map((g: any) => ({
        id: g.id,
        name: g.displayName,
        description: g.description,
        type: g.groupTypes?.includes("Unified") ? "Microsoft 365" : "Security",
      }));
    res.json({ groups });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/connected-sources", async (req, res): Promise<void> => {
  const identityId = getIdentityId(req);
  if (!identityId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const sources = await db
    .select()
    .from(connectedSourcesTable)
    .where(eq(connectedSourcesTable.identityId, identityId))
    .orderBy(desc(connectedSourcesTable.createdAt));

  res.json(sources);
});

router.get("/audit-logs", async (req, res): Promise<void> => {
  const identityId = getIdentityId(req);
  if (!identityId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const logs = await db
    .select()
    .from(auditLogsTable)
    .where(eq(auditLogsTable.identityId, identityId))
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(100);
  res.json(logs);
});

export default router;
