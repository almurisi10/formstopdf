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

async function graphFetchBeta(accessToken: string, url: string) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Graph API error ${res.status}: ${text}`);
  }
  return res.json();
}

router.get("/graph/forms", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  try {
    const data = await graphFetchBeta(accessToken, "https://graph.microsoft.com/beta/me/forms");
    const forms = (data.value || []).map((f: any) => ({
      id: f.id,
      title: f.title || f.displayName || "بدون عنوان",
      description: f.description || "",
      status: f.status,
      createdDateTime: f.createdDateTime,
      lastModifiedDateTime: f.lastModifiedDateTime,
      webUrl: f.webUrl || f.respondUrl,
    }));
    res.json({ forms });
  } catch (err: any) {
    res.status(500).json({ error: err.message, hint: "تأكد من إضافة صلاحية Forms.Read في Azure Portal" });
  }
});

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

  try {
    let directApiSuccess = false;

    try {
      const formsData = await graphFetchBeta(accessToken, "https://graph.microsoft.com/beta/me/forms");
      const allForms = formsData.value || [];

      let matchedForm: any = null;

      if (urlFormId && allForms.length > 0) {
        matchedForm = allForms.find((f: any) => {
          if (f.id === urlFormId) return true;
          const respondUrl = f.respondUrl || f.webUrl || "";
          if (respondUrl.includes(urlFormId)) return true;
          return false;
        });
      }

      if (!matchedForm && allForms.length > 0) {
        if (allForms.length === 1) {
          matchedForm = allForms[0];
        } else {
          res.json({
            status: "select_form",
            message: `تم العثور على ${allForms.length} نموذج. اختر النموذج المطلوب:`,
            forms: allForms.map((f: any) => ({
              id: f.id,
              title: f.title || f.displayName || "بدون عنوان",
              description: f.description || "",
              createdDateTime: f.createdDateTime,
              lastModifiedDateTime: f.lastModifiedDateTime,
              responseCount: f.responseCount,
            })),
          });
          return;
        }
      }

      if (matchedForm) {
        let questions: any[] = [];
        try {
          const qData = await graphFetchBeta(accessToken, `https://graph.microsoft.com/beta/me/forms/${matchedForm.id}/questions`);
          questions = qData.value || [];
        } catch (_e) {}

        let responses: any[] = [];
        try {
          const rData = await graphFetchBeta(accessToken, `https://graph.microsoft.com/beta/me/forms/${matchedForm.id}/responses`);
          responses = rData.value || [];
        } catch (_e) {}

        if (responses.length > 0) {
          const questionMap: Record<string, string> = {};
          questions.forEach((q: any) => {
            questionMap[q.id] = q.displayName || q.text?.content || `سؤال ${q.order || q.id}`;
          });

          const jsonData = responses.map((r: any) => {
            const row: Record<string, unknown> = {};
            row["معرف الاستجابة"] = r.id;
            row["تاريخ الإرسال"] = r.submittedDateTime || r.createdDateTime || "";
            row["المستجيب"] = r.respondent?.displayName || r.respondent?.email || "مجهول";

            const answers = r.answers || [];
            answers.forEach((a: any) => {
              const qName = questionMap[a.questionId] || a.questionId;
              if (a.value) {
                row[qName] = a.value;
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

          const columns = Object.keys(jsonData[0] || {});
          const sampleData = jsonData.slice(0, 5);
          const formTitle = matchedForm.title || matchedForm.displayName || "نموذج Forms";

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
              itemId: matchedForm.id,
              webUrl: formsUrl,
              syncStatus: "imported",
              lastSyncAt: new Date(),
            });

            await db.insert(auditLogsTable).values({
              identityId,
              action: "import_forms_direct",
              category: "data",
              details: `استيراد مباشر من Forms: ${formTitle} - ${jsonData.length} استجابة - ${questions.length} سؤال`,
              severity: "info",
            });
          }

          res.status(201).json({
            status: "imported",
            method: "direct_api",
            formTitle,
            questionsCount: questions.length,
            batch: {
              id: batch.id,
              filename: batch.filename,
              status: batch.status,
              totalRows: batch.totalRows,
              columns,
              sampleData,
            },
          });
          directApiSuccess = true;
          return;
        }
      }
    } catch (_betaErr) {}

    if (directApiSuccess) return;

    let formsExcelFiles: any[] = [];
    const formsFolderPaths = [
      "Microsoft Forms",
      "المستندات/Microsoft Forms",
      "Documents/Microsoft Forms",
    ];

    for (const folderPath of formsFolderPaths) {
      try {
        const folderUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(folderPath)}:/children?$select=id,name,size,lastModifiedDateTime,webUrl,file,folder&$top=100`;
        const folderData = await graphFetch(accessToken, folderUrl);
        const items = folderData.value || [];
        for (const item of items) {
          if (item.folder) {
            try {
              const subUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${item.id}/children?$select=id,name,size,lastModifiedDateTime,webUrl,file&$top=50`;
              const subData = await graphFetch(accessToken, subUrl);
              const excelFiles = (subData.value || []).filter((f: any) =>
                f.name?.match(/\.(xlsx|xls)$/i)
              );
              formsExcelFiles.push(
                ...excelFiles.map((f: any) => ({
                  id: f.id,
                  name: f.name,
                  formName: item.name,
                  size: f.size,
                  lastModified: f.lastModifiedDateTime,
                  webUrl: f.webUrl,
                  parentFolder: item.name,
                  source: "onedrive",
                }))
              );
            } catch (_e) {}
          } else if (item.name?.match(/\.(xlsx|xls)$/i)) {
            formsExcelFiles.push({
              id: item.id,
              name: item.name,
              formName: item.name.replace(/\.(xlsx|xls)$/i, ""),
              size: item.size,
              lastModified: item.lastModifiedDateTime,
              webUrl: item.webUrl,
              parentFolder: folderPath,
              source: "onedrive",
            });
          }
        }
        if (formsExcelFiles.length > 0) break;
      } catch (_e) {}
    }

    if (formsExcelFiles.length === 0) {
      try {
        const searchUrl = `https://graph.microsoft.com/v1.0/me/drive/root/search(q='Microsoft Forms')?$select=id,name,size,lastModifiedDateTime,webUrl,file,parentReference&$top=30`;
        const searchData = await graphFetch(accessToken, searchUrl);
        const excelResults = (searchData.value || []).filter(
          (f: any) => f.name?.match(/\.(xlsx|xls)$/i) && f.file
        );
        formsExcelFiles.push(
          ...excelResults.map((f: any) => ({
            id: f.id,
            name: f.name,
            formName: f.name.replace(/\.(xlsx|xls)$/i, ""),
            size: f.size,
            lastModified: f.lastModifiedDateTime,
            webUrl: f.webUrl,
            parentFolder: f.parentReference?.path || "",
            source: "onedrive",
          }))
        );
      } catch (_e) {}
    }

    if (formsExcelFiles.length === 1) {
      const file = formsExcelFiles[0];
      const contentUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${file.id}/content`;
      const contentRes = await fetch(contentUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!contentRes.ok) throw new Error(`فشل تحميل الملف: ${contentRes.status}`);

      const buffer = Buffer.from(await contentRes.arrayBuffer());
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) { res.status(400).json({ error: "الملف لا يحتوي على أي ورقة عمل" }); return; }
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, unknown>[];
      if (jsonData.length === 0) { res.status(400).json({ error: "الملف لا يحتوي على بيانات" }); return; }

      const columns = Object.keys(jsonData[0] || {});
      const sampleData = jsonData.slice(0, 5);

      const [batch] = await db.insert(importBatchesTable).values({
        filename: file.name,
        status: "parsed",
        totalRows: jsonData.length,
        columns: columns as unknown as Record<string, unknown>,
        sampleData: sampleData as unknown as Record<string, unknown>,
        rawData: jsonData as unknown as Record<string, unknown>,
      }).returning();

      if (identityId) {
        await db.insert(connectedSourcesTable).values({
          identityId, sourceType: "forms_excel", name: file.formName || file.name,
          itemId: file.id, webUrl: file.webUrl || formsUrl, syncStatus: "imported", lastSyncAt: new Date(),
        });
        await db.insert(auditLogsTable).values({
          identityId, action: "import_forms_excel", category: "data",
          details: `استيراد Excel من Forms: ${file.name} - ${jsonData.length} سجل`, severity: "info",
        });
      }

      res.status(201).json({
        status: "imported",
        method: "excel_file",
        batch: { id: batch.id, filename: batch.filename, status: batch.status, totalRows: batch.totalRows, columns, sampleData },
      });
      return;
    }

    if (formsExcelFiles.length > 1) {
      res.json({
        status: "multiple_files",
        message: `تم العثور على ${formsExcelFiles.length} ملف Excel مرتبط بـ Forms. اختر الملف المطلوب:`,
        files: formsExcelFiles,
      });
      return;
    }

    res.json({
      status: "no_files",
      message: "لم يتم العثور على استجابات",
      suggestion: "تأكد أنك منشئ النموذج وأن هناك استجابات محفوظة. جرّب فتح النموذج في Forms ثم اضغط 'فتح في Excel' أولاً.",
      files: [],
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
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

  try {
    let questions: any[] = [];
    try {
      const qData = await graphFetchBeta(accessToken, `https://graph.microsoft.com/beta/me/forms/${formId}/questions`);
      questions = qData.value || [];
    } catch (_e) {}

    const rData = await graphFetchBeta(accessToken, `https://graph.microsoft.com/beta/me/forms/${formId}/responses`);
    const responses = rData.value || [];

    if (responses.length === 0) {
      res.json({ status: "no_responses", message: "لا توجد استجابات في هذا النموذج بعد" });
      return;
    }

    const questionMap: Record<string, string> = {};
    questions.forEach((q: any) => {
      questionMap[q.id] = q.displayName || q.text?.content || `سؤال ${q.order || q.id}`;
    });

    const jsonData = responses.map((r: any) => {
      const row: Record<string, unknown> = {};
      row["معرف الاستجابة"] = r.id;
      row["تاريخ الإرسال"] = r.submittedDateTime || r.createdDateTime || "";
      row["المستجيب"] = r.respondent?.displayName || r.respondent?.email || "مجهول";

      const answers = r.answers || [];
      answers.forEach((a: any) => {
        const qName = questionMap[a.questionId] || a.questionId;
        if (a.value) {
          row[qName] = a.value;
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

    const columns = Object.keys(jsonData[0] || {});
    const sampleData = jsonData.slice(0, 5);
    const title = formTitle || "نموذج Forms";

    const [batch] = await db.insert(importBatchesTable).values({
      filename: `${title} - استجابات مباشرة`,
      status: "parsed",
      totalRows: jsonData.length,
      columns: columns as unknown as Record<string, unknown>,
      sampleData: sampleData as unknown as Record<string, unknown>,
      rawData: jsonData as unknown as Record<string, unknown>,
    }).returning();

    if (identityId) {
      await db.insert(connectedSourcesTable).values({
        identityId, sourceType: "forms_direct", name: title,
        itemId: formId, webUrl: formsUrl || null, syncStatus: "imported", lastSyncAt: new Date(),
      });
      await db.insert(auditLogsTable).values({
        identityId, action: "import_forms_direct", category: "data",
        details: `استيراد مباشر: ${title} - ${jsonData.length} استجابة`, severity: "info",
      });
    }

    res.status(201).json({
      status: "imported",
      method: "direct_api",
      formTitle: title,
      questionsCount: questions.length,
      batch: { id: batch.id, filename: batch.filename, status: batch.status, totalRows: batch.totalRows, columns, sampleData },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/graph/import-forms-file", async (req, res): Promise<void> => {
  const accessToken = getAccessToken(req);
  const identityId = getIdentityId(req);
  if (!accessToken) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { fileId, fileName, formName, webUrl, formsUrl } = req.body;
  if (!fileId) {
    res.status(400).json({ error: "Missing fileId" });
    return;
  }

  try {
    const contentUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${fileId}/content`;
    const contentRes = await fetch(contentUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!contentRes.ok) throw new Error(`فشل تحميل الملف: ${contentRes.status}`);

    const buffer = Buffer.from(await contentRes.arrayBuffer());
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) { res.status(400).json({ error: "الملف لا يحتوي على أي ورقة عمل" }); return; }
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" }) as Record<string, unknown>[];
    if (jsonData.length === 0) { res.status(400).json({ error: "الملف لا يحتوي على بيانات" }); return; }

    const columns = Object.keys(jsonData[0] || {});
    const sampleData = jsonData.slice(0, 5);

    const [batch] = await db.insert(importBatchesTable).values({
      filename: fileName || "Forms Workbook",
      status: "parsed",
      totalRows: jsonData.length,
      columns: columns as unknown as Record<string, unknown>,
      sampleData: sampleData as unknown as Record<string, unknown>,
      rawData: jsonData as unknown as Record<string, unknown>,
    }).returning();

    if (identityId) {
      await db.insert(connectedSourcesTable).values({
        identityId, sourceType: "forms_excel", name: formName || fileName || "Forms Workbook",
        itemId: fileId, webUrl: webUrl || formsUrl || null, syncStatus: "imported", lastSyncAt: new Date(),
      });
      await db.insert(auditLogsTable).values({
        identityId, action: "import_forms_excel", category: "data",
        details: `استيراد Excel: ${fileName || "workbook"} - ${jsonData.length} سجل`, severity: "info",
      });
    }

    res.status(201).json({
      status: "imported",
      method: "excel_file",
      batch: { id: batch.id, filename: batch.filename, status: batch.status, totalRows: batch.totalRows, columns, sampleData },
    });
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
