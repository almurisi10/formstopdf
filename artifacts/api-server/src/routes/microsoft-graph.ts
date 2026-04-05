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
    return parsed.searchParams.get("id") || null;
  } catch {
    const match = url.match(/[?&]id=([^&]+)/);
    return match ? match[1] : null;
  }
}

async function acquireFormsToken(graphAccessToken: string): Promise<{ token: string | null; error: string | null }> {
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  const tenantId = process.env.AZURE_TENANT_ID || "common";
  if (!clientId || !clientSecret) return { token: null, error: "Missing AZURE_CLIENT_ID or AZURE_CLIENT_SECRET" };

  try {
    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const body = new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      client_id: clientId,
      client_secret: clientSecret,
      assertion: graphAccessToken,
      scope: "https://forms.office.com/.default",
      requested_token_use: "on_behalf_of",
    });

    const res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    const data = await res.json();

    if (!res.ok) {
      const errMsg = `OBO token error ${res.status}: ${data.error} - ${data.error_description || ""}`;
      logger.error({ status: res.status, error: data.error, description: data.error_description }, "OBO token exchange failed");
      return { token: null, error: errMsg };
    }

    logger.info("OBO token exchange successful for Forms API");
    return { token: data.access_token || null, error: null };
  } catch (e: any) {
    logger.error({ err: e.message }, "OBO token exchange exception");
    return { token: null, error: e.message };
  }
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

  const tenantId = process.env.AZURE_TENANT_ID || "common";
  const diagnostics: Record<string, unknown> = {
    tenantId,
    hasAccessToken: true,
    tokenLength: accessToken.length,
  };

  try {
    const meRes = await fetch("https://graph.microsoft.com/v1.0/me?$select=id,displayName,userPrincipalName", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (meRes.ok) {
      const me = await meRes.json();
      diagnostics.userId = me.id;
      diagnostics.userName = me.displayName;
      diagnostics.userEmail = me.userPrincipalName;
      diagnostics.graphApiWorks = true;
    } else {
      diagnostics.graphApiWorks = false;
      diagnostics.graphApiError = `${meRes.status}: ${await meRes.text()}`;
    }
  } catch (e: any) {
    diagnostics.graphApiWorks = false;
    diagnostics.graphApiError = e.message;
  }

  const { token: formsToken, error: oboError } = await acquireFormsToken(accessToken);
  diagnostics.oboTokenObtained = !!formsToken;
  diagnostics.oboError = oboError;

  if (formsToken && diagnostics.userId) {
    try {
      const formsListUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${diagnostics.userId}/forms`;
      const fRes = await fetch(formsListUrl, {
        headers: { Authorization: `Bearer ${formsToken}`, "Content-Type": "application/json" },
      });
      diagnostics.formsApiStatus = fRes.status;
      if (fRes.ok) {
        const fData = await fRes.json();
        diagnostics.formsApiWorks = true;
        diagnostics.formsCount = (fData.value || fData || []).length;
      } else {
        diagnostics.formsApiWorks = false;
        diagnostics.formsApiError = await fRes.text();
      }
    } catch (e: any) {
      diagnostics.formsApiWorks = false;
      diagnostics.formsApiError = e.message;
    }
  }

  try {
    const graphBetaRes = await fetch("https://graph.microsoft.com/beta/me/forms", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    diagnostics.graphBetaFormsStatus = graphBetaRes.status;
    if (graphBetaRes.ok) {
      const gData = await graphBetaRes.json();
      diagnostics.graphBetaFormsWorks = true;
      diagnostics.graphBetaFormsCount = (gData.value || []).length;
    } else {
      diagnostics.graphBetaFormsWorks = false;
      diagnostics.graphBetaFormsError = await graphBetaRes.text();
    }
  } catch (e: any) {
    diagnostics.graphBetaFormsWorks = false;
    diagnostics.graphBetaFormsError = e.message;
  }

  try {
    const oneDriveForms = await findFormsInOneDrive(accessToken);
    diagnostics.oneDriveFormsWorks = true;
    diagnostics.oneDriveFormsCount = oneDriveForms.length;
    diagnostics.oneDriveFormsList = oneDriveForms.map((f) => f.name);
  } catch (e: any) {
    diagnostics.oneDriveFormsWorks = false;
    diagnostics.oneDriveFormsError = e.message;
  }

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

  const { token: formsToken, error: oboError } = await acquireFormsToken(accessToken);
  if (oboError) errors.push(`OBO: ${oboError}`);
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

async function readExcelFromOneDrive(accessToken: string, itemId: string): Promise<Record<string, unknown>[]> {
  const sheetsRes = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0/me/drive/items/${itemId}/workbook/worksheets`);
  const sheets = sheetsRes.value || [];
  if (sheets.length === 0) throw new Error("لا توجد أوراق عمل في الملف");

  const sheetName = encodeURIComponent(sheets[0].name);
  const rangeRes = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0/me/drive/items/${itemId}/workbook/worksheets('${sheetName}')/usedRange`);

  const rows = rangeRes.values || rangeRes.text || [];
  if (rows.length < 2) throw new Error("الملف فارغ أو لا يحتوي على بيانات كافية");

  const headers = rows[0].map((h: any) => String(h || "").trim());
  const jsonData: Record<string, unknown>[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row: Record<string, unknown> = {};
    let hasData = false;
    for (let j = 0; j < headers.length; j++) {
      const val = rows[i]?.[j];
      if (headers[j]) {
        row[headers[j]] = val !== null && val !== undefined ? String(val) : "";
        if (val !== null && val !== undefined && String(val).trim() !== "") hasData = true;
      }
    }
    if (hasData) jsonData.push(row);
  }
  return jsonData;
}

async function findFormsInOneDrive(accessToken: string): Promise<{ id: string; name: string; lastModified: string; webUrl: string }[]> {
  const forms: { id: string; name: string; lastModified: string; webUrl: string }[] = [];

  const formsPathVariants = [
    "/me/drive/root:/Apps/Microsoft Forms:/children",
    "/me/drive/root:/التطبيقات/Microsoft Forms:/children",
    "/me/drive/root:/Applications/Microsoft Forms:/children",
  ];

  for (const path of formsPathVariants) {
    try {
      const data = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0${path}`);
      const folders = (data.value || []).filter((item: any) => item.folder);
      logger.info({ path, foldersCount: folders.length }, "Found Forms folders in OneDrive");

      for (const folder of folders) {
        try {
          const filesData = await graphFetch(accessToken, `https://graph.microsoft.com/v1.0/me/drive/items/${folder.id}/children?$filter=name ne '.tmp'&$orderby=lastModifiedDateTime desc`);
          const excelFiles = (filesData.value || []).filter((f: any) =>
            f.name?.endsWith(".xlsx") || f.name?.endsWith(".xls")
          );
          for (const ef of excelFiles) {
            forms.push({
              id: ef.id,
              name: folder.name + " - " + ef.name,
              lastModified: ef.lastModifiedDateTime || "",
              webUrl: ef.webUrl || "",
            });
          }
        } catch (fe: any) {
          logger.warn({ folderId: folder.id, err: fe.message }, "Failed reading Forms folder files");
        }
      }

      if (folders.length > 0) break;
    } catch (e: any) {
      logger.debug({ path, err: e.message }, "Forms path not found, trying next");
    }
  }

  return forms;
}

router.post("/graph/import-forms-link", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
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
  const tenantId = process.env.AZURE_TENANT_ID || "common";
  const userId = await getUserIdFromGraph(accessToken);
  const errors: string[] = [];

  try {
    logger.info({ urlFormId, tenantId, userId }, "Starting Forms import");

    // === Strategy 1: OneDrive Forms folder (uses Files.Read - always available) ===
    logger.info("Strategy 1: Searching OneDrive for Forms response files");
    try {
      const oneDriveForms = await findFormsInOneDrive(accessToken);
      logger.info({ formsCount: oneDriveForms.length }, "Found Forms files in OneDrive");

      if (oneDriveForms.length > 0) {
        if (oneDriveForms.length === 1) {
          const formFile = oneDriveForms[0];
          logger.info({ formFile: formFile.name }, "Reading single form file from OneDrive");
          const jsonData = await readExcelFromOneDrive(accessToken, formFile.id);
          if (jsonData.length > 0) {
            const formTitle = formFile.name.replace(/\.(xlsx|xls)$/i, "");
            const columns = Object.keys(jsonData[0]);
            const result = await importResponsesAndSave(jsonData, formTitle, columns.length, formsUrl, formFile.id, identityId);
            res.status(201).json({ ...result, method: "onedrive_forms" });
            return;
          }
        } else {
          res.json({
            status: "select_form",
            message: `تم العثور على ${oneDriveForms.length} نموذج في حسابك. اختر النموذج المطلوب:`,
            forms: oneDriveForms.map((f) => ({
              id: f.id,
              title: f.name.replace(/\.(xlsx|xls)$/i, ""),
              description: `آخر تعديل: ${f.lastModified ? new Date(f.lastModified).toLocaleDateString("ar-SA") : "غير معروف"}`,
              createdDateTime: f.lastModified,
              source: "onedrive",
            })),
          });
          return;
        }
      }
    } catch (e: any) {
      logger.warn({ err: e.message }, "OneDrive Forms search failed");
      errors.push(`OneDrive: ${e.message}`);
    }

    // === Strategy 2: OBO Token → Forms API (needs Forms permission) ===
    logger.info("Strategy 2: Trying OBO token exchange for Forms API");
    const { token: formsToken, error: oboError } = await acquireFormsToken(accessToken);
    if (oboError) {
      logger.warn({ oboError }, "OBO token exchange failed");
      errors.push(`OBO: ${oboError}`);
    }

    if (formsToken && userId) {
      try {
        const formsListUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms`;
        logger.info({ formsListUrl }, "Fetching forms list via Forms API");
        const formsData = await fetchFormsApi(formsToken, formsListUrl);
        const allForms = formsData.value || formsData || [];
        logger.info({ formsCount: allForms.length }, "Forms API returned forms");

        let matchedForm: any = null;
        if (urlFormId && allForms.length > 0) {
          matchedForm = allForms.find((f: any) => {
            if (f.id === urlFormId) return true;
            const respondUrl = f.respondUrl || f.webUrl || "";
            if (String(respondUrl).includes(urlFormId)) return true;
            return false;
          });
        }
        if (!matchedForm && allForms.length === 1) matchedForm = allForms[0];
        if (!matchedForm && allForms.length > 1) {
          res.json({
            status: "select_form",
            message: `تم العثور على ${allForms.length} نموذج في حسابك. اختر النموذج المطلوب:`,
            forms: allForms.map((f: any) => ({
              id: f.id,
              title: f.title || f.displayName || "بدون عنوان",
              description: f.description || "",
              createdDateTime: f.createdDateTime,
              responseCount: f.responseCount,
            })),
          });
          return;
        }
        if (matchedForm) {
          let questions: any[] = [];
          try {
            const qUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms('${matchedForm.id}')/questions`;
            const qData = await fetchFormsApi(formsToken, qUrl);
            questions = qData.value || qData || [];
          } catch (_e) {}
          let responses: any[] = [];
          try {
            const rUrl = `https://forms.office.com/formapi/api/${tenantId}/users/${userId}/forms('${matchedForm.id}')/responses`;
            const rData = await fetchFormsApi(formsToken, rUrl);
            responses = rData.value || rData || [];
          } catch (_e) {}
          if (responses.length > 0) {
            const jsonData = convertFormsResponsesToRows(questions, responses);
            const formTitle = matchedForm.title || matchedForm.displayName || "نموذج Forms";
            const result = await importResponsesAndSave(jsonData, formTitle, questions.length, formsUrl, matchedForm.id, identityId);
            res.status(201).json({ ...result, method: "forms_api" });
            return;
          }
        }
      } catch (e: any) {
        errors.push(`Forms API: ${e.message}`);
      }
    }

    // === Strategy 3: Graph Beta /me/forms ===
    logger.info("Strategy 3: Trying Graph Beta /me/forms");
    try {
      const graphFormsData = await graphFetch(accessToken, "https://graph.microsoft.com/beta/me/forms");
      const allForms = graphFormsData.value || [];
      logger.info({ formsCount: allForms.length }, "Graph Beta returned forms");

      let matchedForm: any = null;
      if (urlFormId && allForms.length > 0) {
        matchedForm = allForms.find((f: any) => {
          if (f.id === urlFormId) return true;
          const respondUrl = f.respondUrl || f.webUrl || "";
          if (respondUrl.includes(urlFormId)) return true;
          return false;
        });
      }
      if (!matchedForm && allForms.length === 1) matchedForm = allForms[0];
      if (!matchedForm && allForms.length > 1) {
        res.json({
          status: "select_form",
          message: `تم العثور على ${allForms.length} نموذج. اختر النموذج المطلوب:`,
          forms: allForms.map((f: any) => ({
            id: f.id,
            title: f.title || f.displayName || "بدون عنوان",
            description: f.description || "",
            createdDateTime: f.createdDateTime,
            responseCount: f.responseCount,
          })),
        });
        return;
      }
      if (matchedForm) {
        let questions: any[] = [];
        try {
          const qData = await graphFetch(accessToken, `https://graph.microsoft.com/beta/me/forms/${matchedForm.id}/questions`);
          questions = qData.value || [];
        } catch (qe: any) {
          logger.warn({ err: qe.message }, "Graph Beta questions failed");
        }
        let responses: any[] = [];
        try {
          const rData = await graphFetch(accessToken, `https://graph.microsoft.com/beta/me/forms/${matchedForm.id}/responses`);
          responses = rData.value || [];
        } catch (re: any) {
          errors.push(`Graph Beta responses: ${re.message}`);
        }
        if (responses.length > 0) {
          const jsonData = convertFormsResponsesToRows(questions, responses);
          const formTitle = matchedForm.title || matchedForm.displayName || "نموذج Forms";
          const result = await importResponsesAndSave(jsonData, formTitle, questions.length, formsUrl, matchedForm.id, identityId);
          res.status(201).json({ ...result, method: "graph_beta" });
          return;
        } else {
          errors.push("تم العثور على النموذج لكن لا توجد استجابات فيه");
        }
      } else {
        errors.push("لم يتم مطابقة النموذج من الرابط مع نماذجك");
      }
    } catch (e: any) {
      logger.error({ err: e.message }, "Graph Beta failed");
      errors.push(`Graph Beta: ${e.message}`);
    }

    logger.warn({ errors }, "All strategies failed for forms import");
    res.json({
      status: "no_responses",
      message: "لم يتم العثور على استجابات",
      suggestion: "تأكد أنك منشئ النموذج وأنك فتحت ملف الاستجابات من داخل Microsoft Forms على الأقل مرة واحدة (اضغط 'فتح في Excel' داخل Forms).",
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

  const { formId, formTitle, formsUrl, source } = req.body;
  if (!formId) {
    res.status(400).json({ error: "Missing formId" });
    return;
  }

  // If source is "onedrive", the formId is a OneDrive item ID — read directly
  if (source === "onedrive") {
    try {
      const jsonData = await readExcelFromOneDrive(accessToken, formId);
      if (jsonData.length === 0) {
        res.json({ status: "no_responses", message: "الملف فارغ" });
        return;
      }
      const title = formTitle || "نموذج Forms";
      const columns = Object.keys(jsonData[0]);
      const result = await importResponsesAndSave(jsonData, title, columns.length, formsUrl || "", formId, identityId);
      res.status(201).json({ ...result, method: "onedrive_forms" });
      return;
    } catch (e: any) {
      res.status(500).json({ error: e.message });
      return;
    }
  }

  const tenantId = process.env.AZURE_TENANT_ID || "common";
  const userId = await getUserIdFromGraph(accessToken);

  try {
    const { token: formsToken } = await acquireFormsToken(accessToken);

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
