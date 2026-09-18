
// ===================================================
// CONFIGURATION GOOGLE SHEET & USERS
// ===================================================
const SHEET_ID = "119vK4DHHkftPu5yORKXQZRVCpXUYznaUFG9tL6v046U";
const USER_SHEET_NAME = "userId";

const PRODUCT_SHEETS = {
  frappe: "frappe",
  couldor: "coul_dor",
  coulou: "coul_ouv",
  murrideau: "murrideau"
};

const QUALITY_HEADERS = [
  "ID",
  "Numéro OF",
  "Date Opération",
  "Nom Employé",
  "ID Opérateur",
  "Observation / Action",
  "Situation Produit",
  "Quantité Stock",
  "Horodatage"
];

const USER_HEADERS = [
  "ID Opérateur",
  "Nom et Prénom",
  "Rôle / Atelier",
  "Statut"
];

// ===================================================
// SINGLE ENTRY POINT / WEB APP & CORS HANDLERS
// ===================================================

function doGet(e) {
  // If API request via GET query parameters
  if (e && e.parameter && e.parameter.action) {
    return handleApiRequest(e.parameter.action, e.parameter);
  }

  // Default: HTML Web App portal
  return HtmlService
    .createTemplateFromFile('index')
    .evaluate()
    .setTitle("Gestion Qualité - Portail Pro")
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    let payload = {};
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    const action = payload.action || "saveQuality";
    return handleApiRequest(action, payload);
  } catch (err) {
    return createJsonResponse({ success: false, message: "Erreur doPost: " + err.toString() });
  }
}

function handleApiRequest(action, data) {
  try {
    if (action === "saveQuality") {
      const record = data.record || data;
      const res = saveQualityData(record);
      return createJsonResponse({ success: true, message: res });
    }

    if (action === "checkUser") {
      const res = checkUserId(data.id);
      return createJsonResponse(res);
    }

    if (action === "getRecent") {
      const records = getRecentRecords(data.page);
      return createJsonResponse({ success: true, data: records });
    }

    if (action === "setup") {
      const res = setupAllSheets();
      return createJsonResponse(res);
    }

    return createJsonResponse({ success: false, message: "Action inconnue: " + action });
  } catch (err) {
    return createJsonResponse({ success: false, message: "Erreur API: " + err.toString() });
  }
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ===================================================
// AUTOMATIC SHEETS INITIALIZATION
// ===================================================

function setupAllSheets() {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    
    // 1. Setup User Sheet
    let userSheet = ss.getSheetByName(USER_SHEET_NAME);
    if (!userSheet) {
      userSheet = ss.insertSheet(USER_SHEET_NAME);
    }
    if (userSheet.getLastRow() === 0) {
      userSheet.appendRow(USER_HEADERS);
      userSheet.getRange(1, 1, 1, USER_HEADERS.length).setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
      userSheet.setFrozenRows(1);
      
      // Default users
      userSheet.appendRow(["123", "Jean Dupont", "Opérateur Frappe", "Actif"]);
      userSheet.appendRow(["001", "Michel Bernard", "Opérateur Coulissant", "Actif"]);
      userSheet.appendRow(["admin", "Superviseur Qualité", "Responsable Contrôle", "Actif"]);
    }

    // 2. Setup All Product Sheets
    Object.values(PRODUCT_SHEETS).forEach(sheetName => {
      let sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        sheet = ss.insertSheet(sheetName);
      }
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(QUALITY_HEADERS);
        sheet.getRange(1, 1, 1, QUALITY_HEADERS.length).setFontWeight("bold").setBackground("#0f172a").setFontColor("#38bdf8");
        sheet.setFrozenRows(1);
      }
    });

    return { success: true, message: "Structure des feuilles Google Sheets initialisée avec succès !" };
  } catch (err) {
    return { success: false, message: "Erreur d'initialisation: " + err.toString() };
  }
}

// ===================================================
// CORE FUNCTIONS
// ===================================================

function checkUserId(id) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    let userSheet = ss.getSheetByName(USER_SHEET_NAME);
    
    if (!userSheet) {
      setupAllSheets();
      userSheet = ss.getSheetByName(USER_SHEET_NAME);
    }
    
    const userValues = userSheet.getDataRange().getValues();

    for (let i = 1; i < userValues.length; i++) {
      if (String(userValues[i][0]).trim().toLowerCase() === String(id).trim().toLowerCase()) {
        return { 
          success: true, 
          nom: userValues[i][1],
          role: userValues[i][2] || "Opérateur"
        }; 
      }
    }
    return { success: false, message: "ID Opérateur non trouvé dans la feuille Google Sheet '" + USER_SHEET_NAME + "'" };
  } catch (err) {
    return { success: false, message: "Erreur serveur: " + err.toString() };
  }
}

function saveQualityData(data) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheetName = getSheetNameForPage(data.page);

    let targetSheet = ss.getSheetByName(sheetName);
    if (!targetSheet) {
      targetSheet = ss.insertSheet(sheetName);
      targetSheet.appendRow(QUALITY_HEADERS);
      targetSheet.getRange(1, 1, 1, QUALITY_HEADERS.length).setFontWeight("bold").setBackground("#0f172a").setFontColor("#38bdf8");
      targetSheet.setFrozenRows(1);
    }

    const lastRow = targetSheet.getLastRow();
    const newId = lastRow > 1 ? (Number(targetSheet.getRange(lastRow, 1).getValue()) || 0) + 1 : 1;
    const nowTimestamp = Utilities.formatDate(new Date(), "GMT+1", "dd/MM/yyyy HH:mm:ss");

    targetSheet.appendRow([
      newId,
      data.NumOF,
      data.DateOpr,
      data.Nomemploye,
      data.IDOperateur,
      data.Actions || "-",
      data.Situation || "Reste en stock",
      data.QuantiteStock !== undefined ? Number(data.QuantiteStock) : 0,
      nowTimestamp
    ]);

    return "✅ Enregistrement " + data.NumOF + " sauvegardé dans Google Sheet [" + sheetName + "] ! (" + (data.Situation || "Reste en stock") + ")";
  } catch (err) {
    throw new Error(err.message);
  }
}

function getRecentRecords(page) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheetName = getSheetNameForPage(page);
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];

    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];

    const startRow = Math.max(2, lastRow - 9); // Get last 10 rows
    const numRows = lastRow - startRow + 1;
    const numCols = Math.max(sheet.getLastColumn(), QUALITY_HEADERS.length);
    const values = sheet.getRange(startRow, 1, numRows, numCols).getValues();

    // Map to objects and reverse for most recent first
    return values.map(row => ({
      id: row[0],
      of: row[1],
      date: row[2],
      employe: row[3],
      idOperateur: row[4],
      action: row[5],
      situation: row[6] || "Reste en stock",
      quantiteStock: row[7] !== undefined && row[7] !== "" ? Number(row[7]) : 0,
      timestamp: row[8] || ""
    })).reverse();
    
  } catch (err) {
    return [];
  }
}

function getSheetNameForPage(page) {
  const p = String(page).toLowerCase();
  if (PRODUCT_SHEETS[p]) return PRODUCT_SHEETS[p];
  if (p === "frappe") return "frappe";
  if (p === "couldor") return "coul_dor";
  if (p === "coulou") return "coul_ouv";
  if (p === "murrideau") return "murrideau";
  return "frappe";
}
