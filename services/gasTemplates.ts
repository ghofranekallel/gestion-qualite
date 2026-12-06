// Template generators for Google Apps Script deployment (Code.gs and index.html)

export function getGasCodeGs(sheetId: string): string {
  return `// ===================================================
// GESTION QUALITÉ PRO - GOOGLE APPS SCRIPT (Code.gs)
// ===================================================
const SHEET_ID = "${sheetId}";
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
// POINT D'ENTRÉE WEB APP & CORS
// ===================================================

function doGet(e) {
  // Si appel API REST via GET (?action=...)
  if (e && e.parameter && e.parameter.action) {
    return handleApiRequest(e.parameter.action, e.parameter);
  }

  // Rendu de l'application Web complète (index.html)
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

    // Échantillon de 100 lignes pour l'autocomplétion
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

    // Recherche instantanée avec TextFinder sur 130 000+ lignes
    const finder = cbSheet.createTextFinder(cleanInput).matchEntireCell(false);
    const cell = finder.findNext();

    if (cell) {
      const row = cell.getRow();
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
// INITIALISATION AUTOMATIQUE DU GOOGLE SHEET
// ===================================================

function setupAllSheets() {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    
    // 1. Feuille Utilisateurs (userId)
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

    // 2. Feuille OF (OF)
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

    // 3. Feuilles Produits (frappe, coul_dor, coul_ouv, murrideau)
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
// FONCTIONS MÉTIER (Appelées par google.script.run ou API)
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
// ROUTAGE DES FEUILLES PAR PRODUIT / ATELIER
// ===================================================

/**
 * Détecte fidèlement la catégorie de production (frappe, coul_dor, coul_ouv, murrideau)
 */
function resolveProductCategory(pageInput, ofInput) {
  const p = String(pageInput || "").toLowerCase().trim();
  const of = String(ofInput || "").toUpperCase().trim();

  // 1. Dictionnaire direct
  if (PRODUCT_SHEETS[p]) return PRODUCT_SHEETS[p];

  // 2. Mots-clés sur la page / section
  if (p.includes("frappe") || p === "fr") return "frappe";
  if (p.includes("dormant") || p.includes("couldor") || p.includes("coul_dor") || p.includes("coul-dor") || p === "cd") return "coul_dor";
  if (p.includes("ouvrant") || p.includes("coulou") || p.includes("coul_ouv") || p.includes("coul-ouv") || p === "co") return "coul_ouv";
  if (p.includes("mur") || p.includes("rideau") || p.includes("murrideau") || p.includes("facade") || p === "mr") return "murrideau";

  // 3. Préfixe du numéro d'OF si la page est indéfinie
  if (of.startsWith("OF-CD") || of.startsWith("CD-")) return "coul_dor";
  if (of.startsWith("OF-CO") || of.startsWith("CO-")) return "coul_ouv";
  if (of.startsWith("OF-MR") || of.startsWith("MR-")) return "murrideau";
  if (of.startsWith("OF-FR") || of.startsWith("FR-")) return "frappe";

  // 4. Par défaut
  return "frappe";
}

/**
 * Trouve l'onglet Google Sheet correspondant à la section choisie.
 * Recherche sans sensibilité à la casse ni aux espaces/tirets, et crée l'onglet si absent.
 */
function findProductSheet(ss, category) {
  const cat = resolveProductCategory(category);
  const allSheets = ss.getSheets();

  const candidates = {
    frappe: ["frappe", "Frappe", "FRAPPE", "Atelier Frappe", "Menuiserie Frappe"],
    coul_dor: ["coul_dor", "Coulissant Dormant", "coulissant dormant", "couldor", "Coulissant_Dormant", "COULDOR", "Dormant", "Atelier Dormant"],
    coul_ouv: ["coul_ouv", "Coulissant Ouvrant", "coulissant ouvrant", "coulou", "Coulissant_Ouvrant", "COULOUV", "Ouvrant", "Atelier Ouvrant"],
    murrideau: ["murrideau", "Mur Rideau", "mur rideau", "mur_rideau", "Mur_Rideau", "MUR_RIDEAU", "Façade", "Facade"]
  };

  const directList = candidates[cat] || [cat];

  // 1. Noms exacts prioritaires
  for (let i = 0; i < directList.length; i++) {
    const s = ss.getSheetByName(directList[i]);
    if (s) return s;
  }

  // 2. Recherche tolérante parmi tous les onglets existants
  for (let j = 0; j < allSheets.length; j++) {
    const s = allSheets[j];
    const rawName = s.getName().trim().toLowerCase();
    const cleanName = rawName.replace(/[\s\-_]/g, "");

    if (cat === "frappe" && cleanName.includes("frappe")) return s;
    if (cat === "coul_dor" && (cleanName.includes("dormant") || cleanName.includes("couldor"))) return s;
    if (cat === "coul_ouv" && (cleanName.includes("ouvrant") || cleanName.includes("coulou") || cleanName.includes("coulouv"))) return s;
    if (cat === "murrideau" && (cleanName.includes("murrideau") || (cleanName.includes("mur") && cleanName.includes("rideau")))) return s;
  }

  // 3. Création automatique si inexistant
  const standardName = cat;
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
// ENREGISTREMENT DANS L'ONGLET DU PRODUIT CORRESPONDANT
// ===================================================

function saveQualityData(data) {
  try {
    const ofVal = String(data.NumOF || data.of || "").trim();
    if (!ofVal) {
      throw new Error("Numéro d'OF manquant ou vide.");
    }

    // VÉRIFICATION STRICTE DE L'OF
    const ofCheck = checkOfNumber(ofVal);
    if (!ofCheck.valid) {
      throw new Error(ofCheck.message);
    }

    // Détection de la catégorie du produit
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

    const startRow = Math.max(2, lastRow - 9); // 10 dernières lignes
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
`;
}

export function getGasIndexHtml(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Gestion Qualité Pro</title>
  <!-- Tailwind CSS CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <!-- Lucide Icons CDN -->
  <script src="https://unpkg.com/lucide@latest"></script>
</head>
<body class="bg-slate-100 text-slate-900 font-sans min-h-screen flex flex-col antialiased">

  <!-- Header -->
  <header class="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
      <div class="flex items-center space-x-3">
        <div class="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black shadow-md shadow-blue-500/20">
          GQ
        </div>
        <div>
          <h1 class="font-extrabold text-base sm:text-lg text-slate-800 leading-tight">Gestion Qualité Pro</h1>
          <p class="text-[11px] text-slate-500 font-medium">Portail de Saisie d'Atelier & Contrôle des Stocks</p>
        </div>
      </div>

      <!-- Current User Badge -->
      <div class="flex items-center space-x-3">
        <div id="header-user-badge" class="hidden sm:flex items-center space-x-2 bg-slate-100 py-1.5 px-3 rounded-full border border-slate-200 text-xs">
          <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <span id="header-user-name" class="font-bold text-slate-700">Opérateur</span>
          <span id="header-user-id" class="text-slate-400 text-[10px] font-mono">ID: -</span>
        </div>
        <button 
          id="header-logout-btn" 
          onclick="logout()" 
          class="hidden text-xs text-rose-600 hover:text-rose-700 font-semibold px-2.5 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 transition-colors"
        >
          Déconnexion
        </button>
      </div>
    </div>
  </header>

  <!-- Main Container -->
  <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">

    <!-- VIEW 1: LOGIN VIEW -->
    <div id="view-login" class="max-w-md mx-auto mt-12 bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
      <div class="text-center mb-6">
        <div class="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
          <i data-lucide="shield-check" class="w-8 h-8"></i>
        </div>
        <h2 class="text-2xl font-black text-slate-900">Identification Opérateur</h2>
        <p class="text-xs text-slate-500 mt-1">Saisissez votre matricule pour accéder aux fiches de saisie</p>
      </div>

      <form onsubmit="handleLoginSubmit(event)" class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">ID Opérateur</label>
          <input 
            id="login-id-input" 
            type="text" 
            required 
            placeholder="Ex: 123456, 1111111 ou 222222" 
            class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
          />
          <p class="text-[11px] text-slate-400 mt-1">Identifiants configurés dans la feuille Google Sheet [userId]</p>
        </div>

        <div id="login-error" class="hidden p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl"></div>

        <button 
          id="login-submit-btn" 
          type="submit" 
          class="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98]"
        >
          Valider & Ouvrir l'Atelier
        </button>
      </form>

      <div class="mt-6 pt-6 border-t border-slate-100">
        <p class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center mb-2.5">
          Opérateurs configurés dans Google Sheet (onglet « userId »)
        </p>
        <div id="quick-operators-list" class="flex flex-wrap justify-center gap-2">
          <button type="button" onclick="setLoginQuick('123456')" class="text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200">123456 - Karim</button>
          <button type="button" onclick="setLoginQuick('1111111')" class="text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200">1111111 - ahmed</button>
          <button type="button" onclick="setLoginQuick('222222')" class="text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200">222222 - mohamed</button>
        </div>
      </div>
    </div>

    <!-- VIEW 2: DASHBOARD VIEW -->
    <div id="view-dashboard" class="hidden space-y-8 animate-in fade-in duration-300">
      <div class="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 class="text-2xl font-black text-slate-900">Postes d'Atelier Qualité</h2>
          <p class="text-xs text-slate-500">Sélectionnez la section de production à contrôler</p>
        </div>
        <div class="flex items-center space-x-2">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>
            Connecté à Google Sheets
          </span>
        </div>
      </div>

      <!-- Workshop Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <!-- Frappe -->
        <button 
          onclick="openProductSection('frappe', 'Frappe', 'Menuiseries ouvrant à frappe')" 
          class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80 border-l-4 border-l-blue-600 hover:shadow-lg hover:border-blue-500/50 hover:bg-blue-50/20 transition-all text-center flex items-center justify-center group"
        >
          <h3 class="font-bold text-slate-800 text-base group-hover:text-blue-600">Frappe</h3>
        </button>

        <!-- Coulissant Dormant -->
        <button 
          onclick="openProductSection('coul_dor', 'Coulissant Dormant', 'Cadres fixes et rails dormants')" 
          class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80 border-l-4 border-l-indigo-600 hover:shadow-lg hover:border-indigo-500/50 hover:bg-indigo-50/20 transition-all text-center flex items-center justify-center group"
        >
          <h3 class="font-bold text-slate-800 text-base group-hover:text-indigo-600">Coulissant Dormant</h3>
        </button>

        <!-- Coulissant Ouvrant -->
        <button 
          onclick="openProductSection('coul_ouv', 'Coulissant Ouvrant', 'Vantaux mobiles et roulements')" 
          class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80 border-l-4 border-l-violet-600 hover:shadow-lg hover:border-violet-500/50 hover:bg-violet-50/20 transition-all text-center flex items-center justify-center group"
        >
          <h3 class="font-bold text-slate-800 text-base group-hover:text-violet-600">Coulissant Ouvrant</h3>
        </button>

        <!-- Mur Rideau -->
        <button 
          onclick="openProductSection('murrideau', 'Mur Rideau', 'Façades vitrées et capots serreurs')" 
          class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/80 border-l-4 border-l-emerald-600 hover:shadow-lg hover:border-emerald-500/50 hover:bg-emerald-50/20 transition-all text-center flex items-center justify-center group"
        >
          <h3 class="font-bold text-slate-800 text-base group-hover:text-emerald-600">Mur Rideau</h3>
        </button>
      </div>
    </div>

    <!-- VIEW 3: FORM & HISTORY VIEW -->
    <div id="view-form" class="hidden space-y-6 animate-in fade-in duration-300">
      <!-- Nav & Header -->
      <div class="flex items-center space-x-3">
        <button 
          onclick="showView('dashboard')" 
          class="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-xs"
        >
          <i data-lucide="arrow-left" class="w-5 h-5"></i>
        </button>
        <div>
          <div class="flex items-center space-x-2">
            <h2 id="form-section-badge" class="text-xl font-black text-slate-900">Section</h2>
            <span class="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold" id="history-tab-name">[tab]</span>
          </div>
          <p class="text-xs text-slate-500">Saisie qualité, statut du produit et calcul des stocks</p>
        </div>
      </div>

      <!-- Main Form Container -->
      <div class="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-2xl shadow-md border border-slate-100 space-y-5">
        <div class="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 class="text-lg font-bold text-slate-800 flex items-center">
            <i data-lucide="file-text" class="w-5 h-5 mr-2 text-blue-600"></i>
            <span>Saisie Qualité & Stock</span>
          </h3>
          <span class="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-blue-100 text-blue-800 font-bold" id="history-tab-name">[tab]</span>
        </div>

        <form id="quality-form" onsubmit="handleQualitySubmit(event)" class="space-y-4">
            <!-- OF Input with Barcode Camera Scan Button -->
            <div>
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Numéro d'Ordre (OF) *</label>
              <div class="flex space-x-2">
                <div class="relative flex-1">
                  <span class="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <i data-lucide="hash" class="w-4 h-4"></i>
                  </span>
                  <input 
                    id="form-of-input" 
                    type="text" 
                    required 
                    list="gas-ofs-datalist"
                    placeholder="Ex: OF-FR-2024-001" 
                    oninput="handleOfInputChange(this.value)"
                    class="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm uppercase focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <datalist id="gas-ofs-datalist"></datalist>
                </div>
                <button 
                  type="button" 
                  onclick="openBarcodeScanner()" 
                  class="px-3.5 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl border border-blue-200 flex items-center space-x-1.5 transition-colors font-medium text-xs shadow-xs"
                  title="Scanner code-barres par caméra"
                >
                  <i data-lucide="camera" class="w-4 h-4"></i>
                  <span class="hidden sm:inline">Scanner</span>
                </button>
              </div>
              <!-- Real-time OF feedback badge -->
              <div id="of-validation-badge" class="hidden mt-1.5 p-2 rounded-xl text-xs border"></div>
            </div>

            <!-- Date -->
            <div>
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Date d'Opération *</label>
              <input 
                id="form-date-input" 
                type="date" 
                required 
                class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <!-- Situation du Produit (Radio/Cards) -->
            <div>
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Situation du produit *</label>
              <div class="grid grid-cols-2 gap-3">
                <label class="cursor-pointer border rounded-xl p-3 flex flex-col items-center text-center transition-all bg-slate-50 hover:bg-blue-50/50 has-[:checked]:bg-blue-50 has-[:checked]:border-blue-500 has-[:checked]:text-blue-700">
                  <input type="radio" name="product-situation" value="Reste en stock" checked onchange="updateSituation()" class="sr-only" />
                  <i data-lucide="package" class="w-5 h-5 mb-1 text-slate-600"></i>
                  <span class="text-xs font-bold">Reste en stock</span>
                  <span class="text-[10px] text-slate-400 mt-0.5">Stock conservé</span>
                </label>

                <label class="cursor-pointer border rounded-xl p-3 flex flex-col items-center text-center transition-all bg-slate-50 hover:bg-blue-50/50 has-[:checked]:bg-blue-50 has-[:checked]:border-blue-500 has-[:checked]:text-blue-700">
                  <input type="radio" name="product-situation" value="Va être livré" onchange="updateSituation()" class="sr-only" />
                  <i data-lucide="truck" class="w-5 h-5 mb-1 text-slate-600"></i>
                  <span class="text-xs font-bold">Va être livré</span>
                  <span class="text-[10px] text-slate-400 mt-0.5">Décrémente -1</span>
                </label>
              </div>
            </div>

            <!-- Stock Input & Decrement indicator -->
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div class="flex justify-between items-center text-xs">
                <span class="font-bold text-slate-700">Stock initial déclaré :</span>
                <input 
                  id="form-stock-base" 
                  type="number" 
                  min="0" 
                  value="1" 
                  oninput="updateSituation()" 
                  class="w-20 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-center text-sm"
                />
              </div>
              <div id="stock-calc-preview" class="flex justify-between items-center text-xs font-semibold pt-1 border-t border-slate-200 text-emerald-700">
                <span>Stock final calculé :</span>
                <span id="stock-final-val" class="font-mono text-sm">1 unité</span>
              </div>
            </div>

            <!-- Champ conditionnel Client ou Chantier (Apparaît si "Va être livré") -->
            <div id="client-chantier-container" class="hidden p-3.5 bg-blue-50/80 border border-blue-200 rounded-xl space-y-1.5 transition-all shadow-xs">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold text-blue-950 uppercase tracking-wider">
                  Client ou Chantier destinataire *
                </label>
                <span class="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-medium">Feuille [OF]</span>
              </div>
              <input 
                id="form-client-input" 
                type="text" 
                placeholder="Ex: Chantier Résidence Les Pins, Client Dupont..." 
                class="w-full px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none font-medium shadow-2xs"
              />
              <p class="text-[11px] text-blue-800/80 leading-relaxed">
                Ce nom sera directement enregistré dans la colonne <strong>Client / Chantier</strong> de la feuille <strong>OF</strong> avec le statut <strong>Livré</strong> selon l'ordre strict des champs.
              </p>
            </div>

            <!-- Observations / Action -->
            <div>
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Observation / Action Qualité</label>
              <textarea 
                id="form-action-input" 
                rows="2" 
                placeholder="Ex: Contrôle serrage OK, vitrage conforme..." 
                class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              ></textarea>
            </div>

            <div id="form-feedback" class="hidden p-3 rounded-xl text-xs"></div>

            <button 
              id="form-submit-btn" 
              type="submit" 
              class="w-full py-3.5 bg-slate-900 hover:bg-blue-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-[0.98]"
            >
              Valider l'enregistrement
            </button>
        </form>
      </div>
    </div>

  </main>

  <!-- Barcode Scanner Modal -->
  <div id="scanner-modal" class="hidden fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
    <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
      <div class="flex justify-between items-center">
        <h3 class="font-bold text-slate-800 text-base flex items-center">
          <i data-lucide="scan" class="w-5 h-5 mr-2 text-blue-600"></i>
          <span>Scanner Code-Barres OF</span>
        </h3>
        <button onclick="closeBarcodeScanner()" class="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <!-- Video Feed -->
      <div class="relative w-full aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
        <video id="scanner-video" class="w-full h-full object-cover" playsinline></video>
        <div class="absolute inset-0 border-2 border-blue-500/60 rounded-xl pointer-events-none flex items-center justify-center">
          <div class="w-48 h-24 border-2 border-dashed border-red-500 rounded-lg"></div>
        </div>
      </div>

      <div class="text-center text-xs text-slate-500">
        Pointez la caméra vers le code-barres imprimé sur la fiche d'atelier.
      </div>

      <!-- Manual Input Option -->
      <div class="pt-2 border-t border-slate-100 flex space-x-2">
        <input 
          id="scanner-manual-input" 
          type="text" 
          placeholder="Ou saisie manuelle..." 
          class="flex-1 px-3 py-2 bg-slate-50 border rounded-xl text-xs outline-none"
        />
        <button 
          onclick="applyManualBarcode()" 
          class="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold"
        >
          Valider
        </button>
      </div>
    </div>
  </div>

  <!-- JavaScript Logic -->
  <script>
    // State
    let currentUser = null;
    let currentSection = 'frappe';
    let currentSectionTitle = 'Frappe';
    let videoStream = null;
    let scanInterval = null;

    // In-memory simulation fallback if offline/preview
    let localRecentRecords = {};

    function renderQuickOperators(list) {
      const container = document.getElementById('quick-operators-list');
      if (!container || !Array.isArray(list) || list.length === 0) return;
      container.innerHTML = list.map(op =>
        \`<button type="button" onclick="setLoginQuick('\${op.id}')" class="text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200">\${op.id} - \${op.nom}</button>\`
      ).join('');
    }

    function setLoginQuick(id) {
      document.getElementById('login-id-input').value = id;
      handleLoginSubmit(new Event('submit'));
    }

    window.onload = function() {
      lucide.createIcons();
      document.getElementById('form-date-input').value = new Date().toISOString().split('T')[0];

      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.getOperators === 'function') {
        google.script.run
          .withSuccessHandler((list) => { renderQuickOperators(list); })
          .getOperators();
      }
      
      const savedUser = sessionStorage.getItem('gqp_user');
      if (savedUser) {
        try {
          currentUser = JSON.parse(savedUser);
          updateHeaderUser();
          showView('dashboard');
        } catch(e) {
          showView('login');
        }
      } else {
        showView('login');
      }
    };

    function showView(viewName) {
      document.getElementById('view-login').classList.add('hidden');
      document.getElementById('view-dashboard').classList.add('hidden');
      document.getElementById('view-form').classList.add('hidden');

      if (viewName === 'login') document.getElementById('view-login').classList.remove('hidden');
      if (viewName === 'dashboard') document.getElementById('view-dashboard').classList.remove('hidden');
      if (viewName === 'form') {
        document.getElementById('view-form').classList.remove('hidden');
        fetchRecentRecords();
      }
      lucide.createIcons();
    }

    function handleLoginSubmit(e) {
      e.preventDefault();
      const idInput = document.getElementById('login-id-input').value.trim();
      const errorDiv = document.getElementById('login-error');
      const submitBtn = document.getElementById('login-submit-btn');

      if (!idInput) return;

      submitBtn.disabled = true;
      submitBtn.innerText = "Vérification...";
      errorDiv.classList.add('hidden');

      // Call Google Apps Script backend
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler((res) => {
            submitBtn.disabled = false;
            submitBtn.innerText = "Valider & Ouvrir l'Atelier";
            if (res && res.success) {
              loginSuccess({ id: res.id || idInput, nom: res.nom, role: res.role });
            } else {
              errorDiv.innerText = res ? res.message : "ID Opérateur non reconnu.";
              errorDiv.classList.remove('hidden');
            }
          })
          .withFailureHandler((err) => {
            submitBtn.disabled = false;
            submitBtn.innerText = "Valider & Ouvrir l'Atelier";
            errorDiv.innerText = "Erreur serveur : " + err.message;
            errorDiv.classList.remove('hidden');
          })
          .checkUserId(idInput);
      } else {
        // Local simulation fallback (matched with userId sheet)
        setTimeout(() => {
          submitBtn.disabled = false;
          submitBtn.innerText = "Valider & Ouvrir l'Atelier";
          const fallbackUsers = {
            '123456': { id: '123456', nom: 'Karim' },
            '1111111': { id: '1111111', nom: 'ahmed' },
            '222222': { id: '222222', nom: 'mohamed' }
          };
          const u = fallbackUsers[idInput];
          if (u) {
            loginSuccess(u);
          } else {
            errorDiv.innerText = "ID Opérateur '" + idInput + "' non trouvé dans l'onglet 'userId'.";
            errorDiv.classList.remove('hidden');
          }
        }, 200);
      }
    }

    function loginSuccess(user) {
      currentUser = user;
      sessionStorage.setItem('gqp_user', JSON.stringify(user));
      updateHeaderUser();
      showView('dashboard');
    }

    function logout() {
      currentUser = null;
      sessionStorage.removeItem('gqp_user');
      updateHeaderUser();
      showView('login');
    }

    function updateHeaderUser() {
      const badge = document.getElementById('header-user-badge');
      const logoutBtn = document.getElementById('header-logout-btn');
      if (currentUser) {
        badge.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        document.getElementById('header-user-name').innerText = currentUser.nom;
        document.getElementById('header-user-id').innerText = 'ID: ' + currentUser.id;
      } else {
        badge.classList.add('hidden');
        logoutBtn.classList.add('hidden');
      }
      lucide.createIcons();
    }

    function openProductSection(section, title, desc) {
      currentSection = section;
      currentSectionTitle = title;
      document.getElementById('form-section-badge').innerText = title;
      document.getElementById('history-tab-name').innerText = '[' + section + ']';
      showView('form');
      updateSituation();
      initOfList();
    }

    function updateSituation() {
      const situation = document.querySelector('input[name="product-situation"]:checked').value;
      const baseStock = Math.max(0, parseInt(document.getElementById('form-stock-base').value) || 0);
      const isLivraison = situation === 'Va être livré';
      const finalStock = isLivraison ? Math.max(0, baseStock - 1) : baseStock;
      
      const calcDiv = document.getElementById('stock-calc-preview');
      const finalSpan = document.getElementById('stock-final-val');
      finalSpan.innerText = finalStock + ' unité' + (finalStock > 1 ? 's' : '');

      const clientContainer = document.getElementById('client-chantier-container');
      const clientInput = document.getElementById('form-client-input');

      if (isLivraison) {
        calcDiv.className = "flex justify-between items-center text-xs font-semibold pt-1 border-t border-slate-200 text-blue-700";
        finalSpan.innerText = finalStock + ' (-1 livré)';
        if (clientContainer) clientContainer.classList.remove('hidden');
        if (clientInput) clientInput.required = true;
      } else {
        calcDiv.className = "flex justify-between items-center text-xs font-semibold pt-1 border-t border-slate-200 text-emerald-700";
        if (clientContainer) clientContainer.classList.add('hidden');
        if (clientInput) {
          clientInput.required = false;
          clientInput.value = '';
        }
      }
    }

    let cachedValidOfs = [
      { of: "OF-FR-2024-001", description: "Menuiserie Frappe Alu 2 Vantaux" },
      { of: "OF-FR-2024-002", description: "Fenêtre Frappe 1 Vantail Oscillo-battant" },
      { of: "OF-FR-2024-003", description: "Porte-fenêtre Frappe Serrure 3 Points" },
      { of: "OF-FR-2024-004", description: "Châssis Fixe Frappe 120x140" },
      { of: "OF-CD-2024-001", description: "Coulissant Dormant 70mm Bi-color" },
      { of: "OF-CD-2024-002", description: "Coulissant Dormant Renforcé Galandage" },
      { of: "OF-CO-2024-001", description: "Coulissant Ouvrant 2 Rails Standard" },
      { of: "OF-CO-2024-002", description: "Coulissant Ouvrant 3 Rails Grand Format" },
      { of: "OF-MR-2024-001", description: "Mur Rideau Grille 50mm Capot Serreur" },
      { of: "OF-MR-2024-002", description: "Mur Rideau VEC Cadre Collé" },
      { of: "OF-100", description: "Menuiserie Atelier Standard" },
      { of: "OF-200", description: "Bloc Baie Coulissant" }
    ];
    let ofDebounceTimer = null;
    let isOfValid = false;

    function populateDatalist(list) {
      if (!list || list.length === 0) return;
      cachedValidOfs = list;
      const datalist = document.getElementById('gas-ofs-datalist');
      if (datalist) {
        datalist.innerHTML = list.map(item => \`<option value="\${item.of}">\${item.of}\${item.description ? ' — ' + item.description : ''}</option>\`).join('');
      }
    }

    function initOfList() {
      populateDatalist(cachedValidOfs);
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler(function(serverList) {
            if (serverList && serverList.length > 0) {
              populateDatalist(serverList);
            }
          })
          .getAllValidOfs();
      }
    }

    function handleOfInputChange(val) {
      clearTimeout(ofDebounceTimer);
      const cleanVal = (val || '').trim();
      const badge = document.getElementById('of-validation-badge');

      if (!cleanVal) {
        badge.className = "hidden mt-1.5 p-2 rounded-xl text-xs border";
        badge.innerHTML = "";
        isOfValid = false;
        return;
      }

      badge.className = "mt-1.5 p-2 rounded-xl text-xs border bg-slate-50 border-slate-200 text-slate-500 flex items-center gap-1.5";
      badge.innerHTML = "<span>Recherche dans CodeBarre_Atlantic...</span>";

      ofDebounceTimer = setTimeout(function() {
        if (typeof google !== 'undefined' && google.script && google.script.run) {
          google.script.run
            .withSuccessHandler(function(res) {
              if (res && res.valid) {
                isOfValid = true;
                badge.className = "mt-1.5 p-2 rounded-xl text-xs border bg-emerald-50 border-emerald-200 text-emerald-800 font-medium";
                badge.innerHTML = "✅ <strong>Code-barres / OF Validé :</strong> " + res.of + (res.client ? " — Chantier: " + res.client : (res.description ? " (" + res.description + ")" : "")) + " <span class='text-[10px] bg-emerald-200 text-emerald-900 px-1 rounded ml-1'>CodeBarre_Atlantic</span>";
                if (res.client) {
                  const clientInput = document.getElementById('form-client-input');
                  if (clientInput && !clientInput.value.trim()) clientInput.value = res.client;
                }
              } else {
                isOfValid = false;
                badge.className = "mt-1.5 p-2 rounded-xl text-xs border bg-rose-50 border-rose-200 text-rose-800";
                badge.innerHTML = "❌ <strong>Introuvable :</strong> Le numéro n'existe pas dans l'onglet 'CodeBarre_Atlantic'.";
              }
            })
            .withFailureHandler(function(err) {
              checkLocalOf(cleanVal, badge);
            })
            .checkOfNumber(cleanVal);
        } else {
          checkLocalOf(cleanVal, badge);
        }
      }, 250);
    }

    function checkLocalOf(val, badge) {
      const match = cachedValidOfs.find(item => item.of.toLowerCase() === val.toLowerCase());
      if (match) {
        isOfValid = true;
        badge.className = "mt-1.5 p-2 rounded-xl text-xs border bg-emerald-50 border-emerald-200 text-emerald-800 font-medium";
        badge.innerHTML = "✅ <strong>OF Validé :</strong> " + match.of + (match.client ? " — " + match.client : (match.description ? " (" + match.description + ")" : ""));
        if (match.client) {
          const clientInput = document.getElementById('form-client-input');
          if (clientInput && !clientInput.value.trim()) clientInput.value = match.client;
        }
      } else {
        isOfValid = false;
        badge.className = "mt-1.5 p-2 rounded-xl text-xs border bg-rose-50 border-rose-200 text-rose-800";
        badge.innerHTML = "❌ <strong>Introuvable :</strong> Ce numéro n'existe pas dans la base 'CodeBarre_Atlantic'.";
      }
    }

    function handleQualitySubmit(e) {
      e.preventDefault();
      const of = document.getElementById('form-of-input').value.trim();
      const date = document.getElementById('form-date-input').value;
      const situation = document.querySelector('input[name="product-situation"]:checked').value;
      const baseStock = Math.max(0, parseInt(document.getElementById('form-stock-base').value) || 0);
      const action = document.getElementById('form-action-input').value.trim();
      const finalStock = situation === 'Va être livré' ? Math.max(0, baseStock - 1) : baseStock;
      const clientVal = (document.getElementById('form-client-input') ? document.getElementById('form-client-input').value.trim() : "");

      const submitBtn = document.getElementById('form-submit-btn');

      if (!of) {
        showFeedback("Veuillez saisir ou scanner un numéro d'OF.", false);
        return;
      }

      if (!isOfValid) {
        showFeedback("❌ Enregistrement refusé : L'OF '" + of + "' n'existe pas dans votre feuille Google Sheet.", false);
        return;
      }

      if (situation === 'Va être livré' && !clientVal) {
        showFeedback("Veuillez indiquer le nom du client ou du chantier destinataire.", false);
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerText = "Enregistrement en cours...";

      const record = {
        page: currentSection,
        section: currentSection,
        produit: currentSectionTitle,
        of: of,
        date: date,
        employe: currentUser ? currentUser.nom : "Opérateur",
        idOperateur: currentUser ? currentUser.id : "123456",
        action: action,
        situation: situation,
        clientChantier: situation === 'Va être livré' ? clientVal : '',
        quantiteStock: finalStock,
        timestamp: new Date().toLocaleString('fr-FR')
      };

      // Call Google Apps Script backend
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler((res) => {
            submitBtn.disabled = false;
            submitBtn.innerText = "Valider l'enregistrement";
            showFeedback(res || ("Enregistrement réussi dans l'onglet [" + currentSection + "] !"), true);
            document.getElementById('form-of-input').value = "";
            document.getElementById('form-action-input').value = "";
            if (document.getElementById('form-client-input')) document.getElementById('form-client-input').value = "";
            document.getElementById('of-validation-badge').className = "hidden mt-1.5 p-2 rounded-xl text-xs border";
            isOfValid = false;
            fetchRecentRecords();
          })
          .withFailureHandler((err) => {
            submitBtn.disabled = false;
            submitBtn.innerText = "Valider l'enregistrement";
            showFeedback("Erreur : " + err.message, false);
          })
          .saveQualityData(record);
      } else {
        // Fallback local simulation
        setTimeout(() => {
          submitBtn.disabled = false;
          submitBtn.innerText = "Valider l'enregistrement";
          if (!localRecentRecords[currentSection]) localRecentRecords[currentSection] = [];
          localRecentRecords[currentSection].unshift({
            id: Date.now(),
            of: of,
            date: date,
            employe: currentUser ? currentUser.nom : "Opérateur",
            idOperateur: currentUser ? currentUser.id : "123456",
            action: action,
            situation: situation,
            clientChantier: situation === 'Va être livré' ? clientVal : '',
            quantiteStock: finalStock
          });
          showFeedback("Enregistrement simulé OK !", true);
          document.getElementById('form-of-input').value = "";
          document.getElementById('form-action-input').value = "";
          if (document.getElementById('form-client-input')) document.getElementById('form-client-input').value = "";
          document.getElementById('of-validation-badge').className = "hidden mt-1.5 p-2 rounded-xl text-xs border";
          isOfValid = false;
          fetchRecentRecords();
        }, 300);
      }
    }

    function showFeedback(msg, isSuccess) {
      const fb = document.getElementById('form-feedback');
      fb.innerText = msg;
      fb.className = isSuccess 
        ? "p-3 rounded-xl text-xs flex items-center bg-emerald-50 text-emerald-800 border border-emerald-200"
        : "p-3 rounded-xl text-xs flex items-center bg-rose-50 text-rose-800 border border-rose-200";
      fb.classList.remove('hidden');
      setTimeout(() => fb.classList.add('hidden'), 4000);
    }

    function fetchRecentRecords() {
      const tbody = document.getElementById('history-tbody');
      if (!tbody) return;
      tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-4 text-center text-slate-400">Chargement...</td></tr>';

      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler((records) => {
            renderHistoryRows(records || []);
          })
          .withFailureHandler((err) => {
            if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-4 text-center text-rose-500">Erreur chargement : ' + err.message + '</td></tr>';
          })
          .getRecentRecords(currentSection);
      } else {
        renderHistoryRows(localRecentRecords[currentSection] || []);
      }
    }

    function renderHistoryRows(records) {
      const tbody = document.getElementById('history-tbody');
      if (!tbody) return;
      if (!records || records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">Aucun enregistrement récent.</td></tr>';
        return;
      }
      tbody.innerHTML = records.map(r => \`
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3 font-mono font-bold text-slate-800">\${r.of}</td>
          <td class="px-4 py-3">
            <div class="font-medium text-slate-800">\${r.employe || 'Opérateur'}</div>
            <div class="text-[10px] text-slate-400 font-mono">ID: \${r.idOperateur || '-'}</div>
          </td>
          <td class="px-4 py-3">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold \${r.situation === 'Va être livré' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">
              \${r.situation || 'Reste en stock'}
            </span>
          </td>
          <td class="px-4 py-3 font-bold font-mono text-slate-700">\${r.quantiteStock !== undefined ? r.quantiteStock : '-'}</td>
          <td class="px-4 py-3 text-slate-400">\${r.date || '-'}</td>
        </tr>
      \`).join('');
    }

    // Camera Barcode Scanner
    async function openBarcodeScanner() {
      document.getElementById('scanner-modal').classList.remove('hidden');
      const video = document.getElementById('scanner-video');
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        video.srcObject = videoStream;
        await video.play();

        if ('BarcodeDetector' in window) {
          const detector = new BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code', 'ean_8'] });
          scanInterval = setInterval(async () => {
            try {
              const barcodes = await detector.detect(video);
              if (barcodes && barcodes.length > 0) {
                applyBarcode(barcodes[0].rawValue);
              }
            } catch(e) {}
          }, 400);
        }
      } catch (err) {
        console.warn("Caméra non accessible ou permission refusée:", err);
      }
    }

    function closeBarcodeScanner() {
      document.getElementById('scanner-modal').classList.add('hidden');
      if (scanInterval) clearInterval(scanInterval);
      if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
        videoStream = null;
      }
    }

    function applyBarcode(val) {
      if (!val) return;
      const clean = val.trim();
      document.getElementById('form-of-input').value = clean;
      closeBarcodeScanner();
      handleOfInputChange(clean);
    }

    function applyManualBarcode() {
      const val = document.getElementById('scanner-manual-input').value;
      if (val) {
        applyBarcode(val);
      }
    }
  </script>
</body>
</html>`;
}

export function downloadFile(filename: string, content: string, mimeType: string = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
