
// ===================================================
// CONFIGURATION GOOGLE SHEET & USERS
// ===================================================
const SHEET_ID = "119vK4DHHkftPu5yORKXQZRVCpXUYznaUFG9tL6v046U";
const USER_SHEET_NAME = "userId";
const CODEBARRE_SHEET_NAME = "CodeBarre_Atlantic"; // Base des OF et codes-barres autorisés
const OF_SHEET_NAME = "OF"; // Réservée aux commandes qui vont être livrées

const PRODUCT_SHEETS = {
  frappe: "frappe",
  couldor: "coul_dor",
  coul_dor: "coul_dor",
  "coulissant dormant": "coul_dor",
  coulou: "coul_ouv",
  coul_ouv: "coul_ouv",
  "coulissant ouvrant": "coul_ouv",
  murrideau: "murrideau",
  mur_rideau: "murrideau",
  "mur rideau": "murrideau"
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
  "id",
  "Operateur"
];

const OF_HEADERS = [
  "Numéro OF",
  "Désignation / Gamme",
  "Statut",
  "Client / Chantier"
];

const DEFAULT_OFS_INIT = [
  ["OF-FR-2024-001", "Menuiserie Frappe Alu 2 Vantaux", "En cours", "Chantier Résidence A"],
  ["OF-FR-2024-002", "Fenêtre Frappe 1 Vantail Oscillo-battant", "En cours", "Chantier Villa B"],
  ["OF-FR-2024-003", "Porte-fenêtre Frappe Serrure 3 Points", "En cours", "Chantier Tertiaire C"],
  ["OF-FR-2024-004", "Châssis Fixe Frappe 120x140", "Planifié", "Chantier D"],
  ["OF-CD-2024-001", "Coulissant Dormant 70mm Bi-color", "En cours", "Projet Résidentiel E"],
  ["OF-CD-2024-002", "Coulissant Dormant Renforcé Galandage", "En cours", "Projet F"],
  ["OF-CO-2024-001", "Coulissant Ouvrant 2 Rails Standard", "En cours", "Projet G"],
  ["OF-CO-2024-002", "Coulissant Ouvrant 3 Rails Grand Format", "En cours", "Projet H"],
  ["OF-MR-2024-001", "Mur Rideau Grille 50mm Capot Serreur", "En cours", "Tour Bureaux I"],
  ["OF-MR-2024-002", "Mur Rideau VEC Cadre Collé", "En cours", "Immeuble J"],
  ["OF-100", "Menuiserie Atelier Standard", "En cours", "Client K"],
  ["OF-200", "Bloc Baie Coulissant", "En cours", "Client L"]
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
    if (action === "checkOf" || action === "validateOf") {
      const res = checkOfNumber(data.of);
      return createJsonResponse(res);
    }

    if (action === "getOfList") {
      const list = getAllValidOfs();
      return createJsonResponse({ success: true, ofs: list });
    }

    if (action === "saveQuality") {
      const record = data.record || data;
      const res = saveQualityData(record);
      return createJsonResponse({ success: true, message: res });
    }

    if (action === "checkUser") {
      const res = checkUserId(data.id);
      return createJsonResponse(res);
    }

    if (action === "getOperators") {
      const list = getOperators();
      return createJsonResponse({ success: true, operators: list });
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
    return createJsonResponse({ success: false, message: err.message || err.toString() });
  }
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ===================================================
// OF & CODEBARRE MANAGEMENT & VALIDATION
// ===================================================

function findCodeBarreSheet(ss) {
  let cbSheet = ss.getSheetByName(CODEBARRE_SHEET_NAME);
  if (cbSheet) return cbSheet;

  const candidateNames = ["codebarre_atlantic", "codebarre-atlantic", "codebarreatlantic", "codebarre", "codebarres"];
  for (let i = 0; i < candidateNames.length; i++) {
    const s = ss.getSheetByName(candidateNames[i]);
    if (s) return s;
  }
  const allSheets = ss.getSheets();
  for (let j = 0; j < allSheets.length; j++) {
    const name = allSheets[j].getName().trim().toLowerCase().replace(/[\s\-_]/g, "");
    if (name.includes("codebarre") || name.includes("atlantic")) {
      return allSheets[j];
    }
  }
  return null;
}

function findOfSheet(ss) {
  const possibleNames = ["OF", "of", "ofs", "liste_OF", "liste_of", "listeof", "Ordres", "ordres", "orders"];
  for (let i = 0; i < possibleNames.length; i++) {
    const s = ss.getSheetByName(possibleNames[i]);
    if (s) return s;
  }
  const allSheets = ss.getSheets();
  for (let j = 0; j < allSheets.length; j++) {
    const name = allSheets[j].getName().trim().toLowerCase();
    if (name === "of" || name.startsWith("of_") || name.startsWith("liste_of") || name.includes("ordre")) {
      return allSheets[j];
    }
  }
  return null;
}

function getAllValidOfs() {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const cbSheet = findCodeBarreSheet(ss);
    if (!cbSheet) return [];

    const lastRow = cbSheet.getLastRow();
    if (lastRow <= 1) return [];

    // Échantillon pour l'autocomplétion (100 premiers éléments pour fluidité)
    const numRows = Math.min(100, lastRow - 1);
    const values = cbSheet.getRange(2, 1, numRows, 5).getValues();

    const list = [];
    for (let r = 0; r < values.length; r++) {
      const cChantier = String(values[r][0] || "").trim();
      const nomChantier = String(values[r][1] || "").trim();
      const codeBarre = String(values[r][2] || "").trim();
      const ofVal = String(values[r][3] || "").trim();
      const qte = values[r][4] || 1;

      if (ofVal || codeBarre) {
        list.push({
          of: ofVal || codeBarre,
          codeBarre: codeBarre,
          description: ofVal ? ofVal : ("Code-barre: " + codeBarre),
          client: nomChantier,
          cChantier: cChantier,
          statut: "En stock",
          qte: qte
        });
      }
    }
    return list;
  } catch (err) {
    return [];
  }
}

function checkOfNumber(ofInput) {
  try {
    if (!ofInput || !String(ofInput).trim()) {
      return { valid: false, message: "Veuillez saisir ou scanner un numéro d'OF ou code-barre." };
    }

    const cleanInput = String(ofInput).trim();
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const cbSheet = findCodeBarreSheet(ss);

    if (!cbSheet) {
      return { 
        valid: false, 
        message: "Feuille 'CodeBarre_Atlantic' introuvable dans le classeur Google Sheets." 
      };
    }

    // Utilisation de createTextFinder ultra-rapide sur les 130 000+ lignes
    const finder = cbSheet.createTextFinder(cleanInput).matchEntireCell(false);
    const cell = finder.findNext();

    if (cell) {
      const row = cell.getRow();
      // Ignorer l'en-tête (ligne 1)
      if (row > 1) {
        const rowVals = cbSheet.getRange(row, 1, 1, 5).getValues()[0];
        const cChantier = String(rowVals[0] || "").trim();
        const nomChantier = String(rowVals[1] || "").trim();
        const codeBarre = String(rowVals[2] || "").trim();
        const ofVal = String(rowVals[3] || "").trim();
        const qte = rowVals[4] || 1;

        const recognizedVal = ofVal || codeBarre || cleanInput;

        return {
          valid: true,
          of: recognizedVal,
          codeBarre: codeBarre,
          description: ofVal ? String(ofVal) : ("Code-barre: " + codeBarre),
          client: nomChantier,
          cChantier: cChantier,
          qte: qte,
          statut: "En stock",
          message: "✅ OF validé dans CodeBarre_Atlantic : " + recognizedVal + (nomChantier ? " (" + nomChantier + ")" : "")
        };
      }
    }

    return {
      valid: false,
      message: "❌ Le numéro d'OF ou code-barre '" + ofInput + "' n'existe pas dans la feuille 'CodeBarre_Atlantic'."
    };
  } catch (err) {
    return { valid: false, message: "Erreur vérification CodeBarre_Atlantic: " + err.toString() };
  }
}

// ===================================================
// AUTOMATIC SHEETS INITIALIZATION
// ===================================================

function setupAllSheets() {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    
    // 1. Setup User Sheet (userId)
    let userSheet = ss.getSheetByName(USER_SHEET_NAME);
    if (!userSheet) {
      userSheet = ss.insertSheet(USER_SHEET_NAME);
    }
    if (userSheet.getLastRow() === 0) {
      userSheet.appendRow(USER_HEADERS);
      userSheet.getRange(1, 1, 1, USER_HEADERS.length).setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
      userSheet.setFrozenRows(1);
      
      userSheet.appendRow(["123456", "Karim"]);
      userSheet.appendRow(["1111111", "ahmed"]);
      userSheet.appendRow(["222222", "mohamed"]);
    }

    // 2. Setup OF Sheet (OF)
    let ofSheet = findOfSheet(ss);
    if (!ofSheet) {
      ofSheet = ss.insertSheet(OF_SHEET_NAME);
    }
    if (ofSheet.getLastRow() === 0) {
      ofSheet.appendRow(OF_HEADERS);
      ofSheet.getRange(1, 1, 1, OF_HEADERS.length).setFontWeight("bold").setBackground("#065f46").setFontColor("#ffffff");
      ofSheet.setFrozenRows(1);

      for (let i = 0; i < DEFAULT_OFS_INIT.length; i++) {
        ofSheet.appendRow(DEFAULT_OFS_INIT[i]);
      }
    }

    // 3. Setup All Product Sheets (frappe, coul_dor, coul_ouv, murrideau)
    const productCategories = ["frappe", "coul_dor", "coul_ouv", "murrideau"];
    productCategories.forEach(function(cat) {
      findProductSheet(ss, cat);
    });

    return { success: true, message: "Structure des feuilles Google Sheets initialisée avec succès (userId, OF, ateliers) !" };
  } catch (err) {
    return { success: false, message: "Erreur d'initialisation: " + err.toString() };
  }
}

// ===================================================
// USER VALIDATION & AUTHENTICATION
// ===================================================

function getOperators() {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    let userSheet = ss.getSheetByName(USER_SHEET_NAME);
    if (!userSheet) {
      setupAllSheets();
      userSheet = ss.getSheetByName(USER_SHEET_NAME);
    }
    const userValues = userSheet.getDataRange().getValues();
    const list = [];
    for (let i = 1; i < userValues.length; i++) {
      const opId = String(userValues[i][0] || "").trim();
      const opNom = String(userValues[i][1] || "").trim();
      if (opId && opNom) {
        list.push({
          id: opId,
          nom: opNom,
          role: userValues[i][2] ? String(userValues[i][2]).trim() : "Opérateur"
        });
      }
    }
    return list;
  } catch (err) {
    return [];
  }
}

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
          id: String(userValues[i][0]).trim(),
          nom: String(userValues[i][1] || "").trim(),
          role: userValues[i][2] || "Opérateur"
        }; 
      }
    }
    return { success: false, message: "ID Opérateur non trouvé dans la feuille Google Sheet '" + USER_SHEET_NAME + "'" };
  } catch (err) {
    return { success: false, message: "Erreur serveur: " + err.toString() };
  }
}

// ===================================================
// SMART PRODUCT ROUTING & SHEET RESOLUTION
// ===================================================

/**
 * Accurately determines the production category from page, section, or OF number.
 * Returns: "frappe" | "coul_dor" | "coul_ouv" | "murrideau"
 */
function resolveProductCategory(pageInput, ofInput) {
  const p = String(pageInput || "").toLowerCase().trim();
  const of = String(ofInput || "").toUpperCase().trim();

  // 1. Direct dictionary match
  if (PRODUCT_SHEETS[p]) return PRODUCT_SHEETS[p];

  // 2. Keyword detection on section/page
  if (p.includes("frappe") || p === "fr") return "frappe";
  if (p.includes("dormant") || p.includes("couldor") || p.includes("coul_dor") || p.includes("coul-dor") || p === "cd") return "coul_dor";
  if (p.includes("ouvrant") || p.includes("coulou") || p.includes("coul_ouv") || p.includes("coul-ouv") || p === "co") return "coul_ouv";
  if (p.includes("mur") || p.includes("rideau") || p.includes("murrideau") || p.includes("facade") || p === "mr") return "murrideau";

  // 3. Fallback: inspect OF prefix if page is generic or missing
  if (of.startsWith("OF-CD") || of.startsWith("CD-")) return "coul_dor";
  if (of.startsWith("OF-CO") || of.startsWith("CO-")) return "coul_ouv";
  if (of.startsWith("OF-MR") || of.startsWith("MR-")) return "murrideau";
  if (of.startsWith("OF-FR") || of.startsWith("FR-")) return "frappe";

  // 4. Default
  return "frappe";
}

/**
 * Finds the actual Sheet in Google Sheets corresponding to the category.
 * Searches case-insensitively, handles spaces, underscores, and aliases.
 * If sheet does not exist, creates it with formatted headers.
 */
function findProductSheet(ss, category) {
  const cat = resolveProductCategory(category);
  const allSheets = ss.getSheets();

  // Candidate sheet names prioritized for each category
  const candidates = {
    frappe: ["frappe", "Frappe", "FRAPPE", "Atelier Frappe", "Menuiserie Frappe"],
    coul_dor: ["coul_dor", "Coulissant Dormant", "coulissant dormant", "couldor", "Coulissant_Dormant", "COULDOR", "Dormant", "Atelier Dormant"],
    coul_ouv: ["coul_ouv", "Coulissant Ouvrant", "coulissant ouvrant", "coulou", "Coulissant_Ouvrant", "COULOUV", "Ouvrant", "Atelier Ouvrant"],
    murrideau: ["murrideau", "Mur Rideau", "mur rideau", "mur_rideau", "Mur_Rideau", "MUR_RIDEAU", "Façade", "Facade"]
  };

  const directList = candidates[cat] || [cat];

  // 1. Check exact candidate names
  for (let i = 0; i < directList.length; i++) {
    const s = ss.getSheetByName(directList[i]);
    if (s) return s;
  }

  // 2. Fuzzy match against all existing sheets in the spreadsheet
  for (let j = 0; j < allSheets.length; j++) {
    const s = allSheets[j];
    const rawName = s.getName().trim().toLowerCase();
    const cleanName = rawName.replace(/[\s\-_]/g, "");

    if (cat === "frappe") {
      if (cleanName.includes("frappe")) return s;
    } else if (cat === "coul_dor") {
      if (cleanName.includes("dormant") || cleanName.includes("couldor") || cleanName.includes("couldor") || cleanName.includes("couldor")) return s;
    } else if (cat === "coul_ouv") {
      if (cleanName.includes("ouvrant") || cleanName.includes("coulou") || cleanName.includes("coulouv")) return s;
    } else if (cat === "murrideau") {
      if (cleanName.includes("murrideau") || (cleanName.includes("mur") && cleanName.includes("rideau"))) return s;
    }
  }

  // 3. Sheet doesn't exist yet -> Create standard sheet
  const standardName = cat; // "frappe", "coul_dor", "coul_ouv", "murrideau"
  const newSheet = ss.insertSheet(standardName);
  newSheet.appendRow(QUALITY_HEADERS);
  newSheet.getRange(1, 1, 1, QUALITY_HEADERS.length).setFontWeight("bold").setBackground("#0f172a").setFontColor("#38bdf8");
  newSheet.setFrozenRows(1);
  return newSheet;
}

function getSheetNameForPage(page, ofNumber) {
  return resolveProductCategory(page, ofNumber);
}

// ===================================================
// SAVE QUALITY DATA WITH STRICT OF & PRODUCT ROUTING
// ===================================================

function saveQualityData(data) {
  try {
    const ofVal = String(data.NumOF || data.of || "").trim();
    if (!ofVal) {
      throw new Error("Numéro d'OF manquant ou vide.");
    }

    // STRICT CHECK: Ensure the OF number exists in the OF sheet
    const ofCheck = checkOfNumber(ofVal);
    if (!ofCheck.valid) {
      throw new Error(ofCheck.message);
    }

    // Identify product category and find corresponding sheet
    const pageVal = data.page || data.section || data.produit || data.category || data.sheet || data.sheetName || data.atelier || "";
    const category = resolveProductCategory(pageVal, ofVal);

    const ss = SpreadsheetApp.openById(SHEET_ID);
    const targetSheet = findProductSheet(ss, category);
    const sheetName = targetSheet.getName();

    const lastRow = targetSheet.getLastRow();
    const newId = lastRow > 1 ? (Number(targetSheet.getRange(lastRow, 1).getValue()) || 0) + 1 : 1;
    const nowTimestamp = Utilities.formatDate(new Date(), "GMT+1", "dd/MM/yyyy HH:mm:ss");

    const dateVal = data.DateOpr || data.date || Utilities.formatDate(new Date(), "GMT+1", "yyyy-MM-dd");
    const empVal = data.Nomemploye || data.employe || "Opérateur";
    const idOpVal = data.IDOperateur || data.idOperateur || "123456";
    const actVal = data.Actions || data.action || "-";
    const sitVal = data.Situation || data.situation || "Reste en stock";
    const clientChantierVal = String(data.clientChantier || data.client || data.chantier || "").trim();

    let qteVal = 0;
    if (data.QuantiteStock !== undefined && data.QuantiteStock !== "") {
      qteVal = Number(data.QuantiteStock);
    } else if (data.quantiteStock !== undefined && data.quantiteStock !== "") {
      qteVal = Number(data.quantiteStock);
    }

    // 1. Enregistrement dans l'onglet de l'atelier
    targetSheet.appendRow([
      newId,
      ofVal,
      dateVal,
      empVal,
      idOpVal,
      actVal,
      sitVal,
      qteVal,
      nowTimestamp
    ]);

    // 2. Enregistrement / mise à jour dans la feuille "OF" UNIQUEMENT si la commande est à livrer ("Va être livré")
    // Rappel : la feuille "OF" est exclusivement dédiée aux commandes qui vont être livrées.
    let ofSyncMsg = "";
    if (sitVal === "Va être livré") {
      const ofSheet = findOfSheet(ss);
      if (ofSheet) {
        const ofData = ofSheet.getDataRange().getValues();
        let targetRow = -1;
        for (let r = 1; r < ofData.length; r++) {
          if (String(ofData[r][0] || "").trim().toLowerCase() === ofVal.toLowerCase()) {
            targetRow = r + 1; // 1-indexed pour Sheets
            break;
          }
        }

        const statutVal = "Livré";
        const finalClient = clientChantierVal || ofCheck.client || "";

        if (targetRow > 0) {
          // Mettre à jour la ligne existante
          ofSheet.getRange(targetRow, 3).setValue(statutVal);
          if (finalClient) {
            ofSheet.getRange(targetRow, 4).setValue(finalClient);
          }
          ofSyncMsg = " 📦 Feuille [OF] mise à jour pour livraison (Statut: Livré" + (finalClient ? " - Client/Chantier: " + finalClient : "") + ").";
        } else {
          // Ajouter la nouvelle commande à livrer selon l'ordre strict des colonnes :
          // [Numéro OF, Désignation / Gamme, Statut, Client / Chantier]
          const designationVal = data.produit || data.section || sheetName;
          ofSheet.appendRow([
            ofVal,
            designationVal,
            statutVal,
            finalClient
          ]);
          ofSyncMsg = " 📦 Commande livrée enregistrée dans la feuille [OF] (Client/Chantier: " + (finalClient || "Non spécifié") + ").";
        }
      }
    }

    return "✅ Enregistrement " + ofVal + " sauvegardé dans la feuille Google Sheet [" + sheetName + "] ! (" + sitVal + " - Stock: " + qteVal + ")" + ofSyncMsg;
  } catch (err) {
    throw new Error(err.message);
  }
}

function getRecentRecords(page) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const targetSheet = findProductSheet(ss, page);
    if (!targetSheet) return [];

    const lastRow = targetSheet.getLastRow();
    if (lastRow <= 1) return [];

    const startRow = Math.max(2, lastRow - 9); // Get last 10 rows
    const numRows = lastRow - startRow + 1;
    const numCols = Math.max(targetSheet.getLastColumn(), QUALITY_HEADERS.length);
    const values = targetSheet.getRange(startRow, 1, numRows, numCols).getValues();

    return values.map(function(row) {
      return {
        id: row[0],
        of: row[1],
        date: row[2],
        employe: row[3],
        idOperateur: row[4],
        action: row[5],
        situation: row[6] || "Reste en stock",
        quantiteStock: row[7] !== undefined && row[7] !== "" ? Number(row[7]) : 0,
        timestamp: row[8] || ""
      };
    }).reverse();
    
  } catch (err) {
    return [];
  }
}
