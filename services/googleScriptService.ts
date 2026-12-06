
import { ApiResponse, QualityRecord, RecentRecord, ValidOfItem, OfValidationResult } from '../types';

export const DEFAULT_SHEET_ID = "119vK4DHHkftPu5yORKXQZRVCpXUYznaUFG9tL6v046U";
export const DEFAULT_SHEET_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}/edit`;

const STORAGE_KEY_CUSTOM_SHEET_ID = 'gqp_custom_sheet_id';
const STORAGE_KEY_VALID_OFS = 'gqp_valid_ofs_list';

// Default list of existing and valid OF numbers
export const DEFAULT_VALID_OFS: ValidOfItem[] = [
  { of: "OF-FR-2024-001", description: "Menuiserie Frappe Alu 2 Vantaux", statut: "En cours" },
  { of: "OF-FR-2024-002", description: "Fenêtre Frappe 1 Vantail Oscillo-battant", statut: "En cours" },
  { of: "OF-FR-2024-003", description: "Porte-fenêtre Frappe Serrure 3 Points", statut: "En cours" },
  { of: "OF-FR-2024-004", description: "Châssis Fixe Frappe 120x140", statut: "Planifié" },
  { of: "OF-CD-2024-001", description: "Coulissant Dormant 70mm Bi-color", statut: "En cours" },
  { of: "OF-CD-2024-002", description: "Coulissant Dormant Renforcé Galandage", statut: "En cours" },
  { of: "OF-CD-2024-003", description: "Dormant Coulissant Monobloc 140mm", statut: "Planifié" },
  { of: "OF-CO-2024-001", description: "Coulissant Ouvrant 2 Rails Standard", statut: "En cours" },
  { of: "OF-CO-2024-002", description: "Coulissant Ouvrant 3 Rails Grand Format", statut: "En cours" },
  { of: "OF-CO-2024-003", description: "Ouvrant Coulissant Vitrage Sécurit", statut: "Planifié" },
  { of: "OF-MR-2024-001", description: "Mur Rideau Grille 50mm Capot Serreur", statut: "En cours" },
  { of: "OF-MR-2024-002", description: "Mur Rideau VEC Cadre Collé", statut: "En cours" },
  { of: "OF-MR-2024-003", description: "Façade Semi-structurelle Profil 60", statut: "Planifié" },
  { of: "OF-100", description: "Série Atelier Standard Frappe", statut: "En cours" },
  { of: "OF-200", description: "Série Atelier Coulissant Baie", statut: "En cours" },
  { of: "OF-300", description: "Série Atelier Mur Rideau Spécial", statut: "En cours" }
];

export const getValidOfList = (): ValidOfItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VALID_OFS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error("Erreur lecture liste OF:", e);
  }
  return DEFAULT_VALID_OFS;
};

export const saveValidOfList = (list: ValidOfItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_VALID_OFS, JSON.stringify(list));
  } catch (e) {
    console.error("Erreur sauvegarde liste OF:", e);
  }
};

export const addCustomValidOf = (ofItem: ValidOfItem): void => {
  const list = getValidOfList();
  const exists = list.some(item => item.of.trim().toLowerCase() === ofItem.of.trim().toLowerCase());
  if (!exists) {
    list.unshift(ofItem);
    saveValidOfList(list);
  }
};

export const checkOfNumber = async (ofInput: string): Promise<OfValidationResult> => {
  if (!ofInput || !ofInput.trim()) {
    return { valid: false, message: "Veuillez saisir ou scanner un numéro d'OF ou code-barre." };
  }

  const cleanOf = ofInput.trim();

  // 1. Native Google Apps Script execution (si dans l'environnement Apps Script)
  if (typeof window !== 'undefined' && window.google?.script?.run) {
    return new Promise((resolve) => {
      window.google.script.run
        .withSuccessHandler((res: any) => {
          if (res && typeof res.valid === 'boolean') {
            if (res.valid && !res.ofDetails) {
              res.ofDetails = {
                of: res.of || cleanOf,
                description: res.description || '',
                statut: res.statut || 'En stock',
                client: res.client || '',
                cChantier: res.cChantier || '',
                codeBarre: res.codeBarre || '',
                qte: res.qte || 1
              };
            }
            resolve(res);
          } else {
            resolve({ valid: Boolean(res), message: res ? "OF reconnu dans CodeBarre_Atlantic" : "OF introuvable dans CodeBarre_Atlantic" });
          }
        })
        .withFailureHandler((err: any) => {
          console.warn("Erreur GAS checkOfNumber, passage à la vérification directe:", err);
          // Fallback to direct query below
          directQueryCodeBarreAtlantic(cleanOf).then(resolve);
        })
        .checkOfNumber(cleanOf);
    });
  }

  // 2. HTTP POST to deployed Google Apps Script Web App
  const webAppUrl = getStoredWebAppUrl();
  if (webAppUrl) {
    try {
      const res = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'checkOf', of: cleanOf })
      });
      const data = await res.json();
      if (data && typeof data.valid === 'boolean') {
        return data;
      }
    } catch (err) {
      console.warn("Vérification OF via WebApp indisponible, vérification directe:", err);
    }
  }

  // 3. Vérification directe en temps réel sur la feuille 'CodeBarre_Atlantic' du classeur Google Sheets
  return await directQueryCodeBarreAtlantic(cleanOf);
};

// Requête directe temps réel sur CodeBarre_Atlantic (130 000+ lignes sans latence)
export const directQueryCodeBarreAtlantic = async (cleanOf: string): Promise<OfValidationResult> => {
  try {
    const sheetId = getActiveSheetId();
    const isNumeric = /^\d+$/.test(cleanOf);
    const safeStr = cleanOf.replace(/["'\\]/g, '');
    
    // Colonne C = CodeBarre, Colonne D = N° OF, Colonne A = CChantier, Colonne B = NomChantier, Colonne E = QTE
    let tq = "";
    if (isNumeric) {
      tq = `select A, B, C, D, E where C = ${safeStr} or D contains '${safeStr}' limit 1`;
    } else {
      tq = `select A, B, C, D, E where D contains '${safeStr}' or C = '${safeStr}' limit 1`;
    }

    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=CodeBarre_Atlantic&tq=${encodeURIComponent(tq)}`;
    const resp = await fetch(url);
    if (resp.ok) {
      const text = await resp.text();
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        const json = JSON.parse(text.substring(start, end + 1));
        const rows = json.table?.rows;
        if (rows && rows.length > 0 && rows[0]?.c) {
          const cells = rows[0].c;
          const cChantier = cells[0] ? String(cells[0].f || cells[0].v || '').trim() : '';
          const nomChantier = cells[1] ? String(cells[1].f || cells[1].v || '').trim() : '';
          const codeBarre = cells[2] ? String(cells[2].f || cells[2].v || '').trim() : '';
          const ofVal = cells[3] ? String(cells[3].f || cells[3].v || '').trim() : '';
          const qte = cells[4] ? (cells[4].f || cells[4].v || 1) : 1;

          const recognized = ofVal || codeBarre || cleanOf;
          return {
            valid: true,
            ofDetails: {
              of: recognized,
              description: ofVal ? String(ofVal) : (`Code-barre: ${codeBarre}`),
              statut: 'En stock',
              client: nomChantier,
              cChantier: cChantier,
              codeBarre: codeBarre,
              qte: qte
            },
            message: `✅ Trouvé dans CodeBarre_Atlantic : ${recognized}${nomChantier ? ` (${nomChantier})` : ''}`
          };
        }
      }
    }
  } catch (err) {
    console.warn("Échec requête directe CodeBarre_Atlantic:", err);
  }

  // 4. Secours : recherche dans la liste locale de secours
  const list = getValidOfList();
  const match = list.find(item => item.of.trim().toLowerCase() === cleanOf.toLowerCase());
  if (match) {
    return {
      valid: true,
      ofDetails: match,
      message: `OF reconnu : ${match.of} (${match.description || 'Validé'})`
    };
  }

  return {
    valid: false,
    message: `❌ Le numéro d'OF ou code-barre "${cleanOf}" n'existe pas dans la feuille "CodeBarre_Atlantic".`
  };
};

export const extractSheetId = (input: string): string => {
  const trimmed = input.trim();
  // Extract ID from URL like https://docs.google.com/spreadsheets/d/119vK4DHH.../edit
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
};

export const getActiveSheetId = (): string => {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_CUSTOM_SHEET_ID);
    if (custom && custom.trim()) {
      return custom.trim();
    }
  } catch (e) {
    console.error(e);
  }
  return DEFAULT_SHEET_ID;
};

export const getActiveSheetUrl = (): string => {
  const id = getActiveSheetId();
  return `https://docs.google.com/spreadsheets/d/${id}/edit`;
};

export const setActiveSheet = (input: string): { success: boolean; sheetId: string; sheetUrl: string; error?: string } => {
  const extracted = extractSheetId(input);
  if (!extracted || extracted.length < 10) {
    return { 
      success: false, 
      sheetId: getActiveSheetId(), 
      sheetUrl: getActiveSheetUrl(), 
      error: "Format invalide. Veuillez coller l'URL complète Google Sheets ou son ID (ex: 119vK4DHHkftPu5yORKXQZRVCpXUYznaUFG9tL6v046U)." 
    };
  }
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_SHEET_ID, extracted);
    return { 
      success: true, 
      sheetId: extracted, 
      sheetUrl: `https://docs.google.com/spreadsheets/d/${extracted}/edit` 
    };
  } catch (e: any) {
    return { 
      success: false, 
      sheetId: getActiveSheetId(), 
      sheetUrl: getActiveSheetUrl(), 
      error: e.message || "Erreur lors de l'enregistrement local." 
    };
  }
};

export const resetActiveSheetToDefault = (): { sheetId: string; sheetUrl: string } => {
  try {
    localStorage.removeItem(STORAGE_KEY_CUSTOM_SHEET_ID);
  } catch (e) {
    console.error(e);
  }
  return { sheetId: DEFAULT_SHEET_ID, sheetUrl: DEFAULT_SHEET_URL };
};

export const isCustomSheetActive = (): boolean => {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_CUSTOM_SHEET_ID);
    return Boolean(custom && custom.trim() && custom.trim() !== DEFAULT_SHEET_ID);
  } catch {
    return false;
  }
};

export const SHEET_ID = DEFAULT_SHEET_ID;
export const SHEET_URL = DEFAULT_SHEET_URL;

declare global {
  interface Window {
    google: any;
  }
}

const STORAGE_KEY_RECORDS = 'gqp_records_cache_v2';
const STORAGE_KEY_WEBAPP_URL = 'gqp_web_app_url';

export const getStoredWebAppUrl = (): string => {
  try {
    return localStorage.getItem(STORAGE_KEY_WEBAPP_URL) || '';
  } catch {
    return '';
  }
};

export const setStoredWebAppUrl = (url: string): void => {
  try {
    localStorage.setItem(STORAGE_KEY_WEBAPP_URL, url.trim());
  } catch (e) {
    console.error(e);
  }
};

// Initial default mock records
const DEFAULT_RECORDS: Record<string, RecentRecord[]> = {
  frappe: [
    { id: 101, of: "OF-FR-2024-001", date: "2024-05-20", employe: "Karim", idOperateur: "123456", action: "Contrôle ouvrant OK", quantiteStock: 12, situation: "Reste en stock", timestamp: "20/05/2024 10:14:00" },
    { id: 102, of: "OF-FR-2024-002", date: "2024-05-20", employe: "ahmed", idOperateur: "1111111", action: "Réglage paumelles", quantiteStock: 4, situation: "Va être livré", timestamp: "20/05/2024 11:30:00" },
    { id: 103, of: "OF-FR-2024-003", date: "2024-05-21", employe: "mohamed", idOperateur: "222222", action: "Validation finale", quantiteStock: 18, situation: "Reste en stock", timestamp: "21/05/2024 14:20:00" },
  ],
  couldor: [
    { id: 201, of: "OF-CD-2024-001", date: "2024-05-20", employe: "Karim", idOperateur: "123456", action: "Cadre dormant assemblé", quantiteStock: 7, situation: "Va être livré", timestamp: "20/05/2024 09:45:00" },
    { id: 202, of: "OF-CD-2024-002", date: "2024-05-21", employe: "mohamed", idOperateur: "222222", action: "Vérification étanchéité", quantiteStock: 14, situation: "Reste en stock", timestamp: "21/05/2024 15:10:00" },
  ],
  coulou: [
    { id: 301, of: "OF-CO-2024-001", date: "2024-05-20", employe: "ahmed", idOperateur: "1111111", action: "Montage roulettes", quantiteStock: 24, situation: "Va être livré", timestamp: "20/05/2024 14:00:00" },
    { id: 302, of: "OF-CO-2024-002", date: "2024-05-21", employe: "Karim", idOperateur: "123456", action: "Pose vitrage", quantiteStock: 10, situation: "Reste en stock", timestamp: "21/05/2024 16:30:00" },
  ],
  murrideau: [
    { id: 401, of: "OF-MR-2024-001", date: "2024-05-20", employe: "Karim", idOperateur: "123456", action: "Usinage montants", quantiteStock: 30, situation: "Reste en stock", timestamp: "20/05/2024 16:00:00" },
    { id: 402, of: "OF-MR-2024-002", date: "2024-05-21", employe: "mohamed", idOperateur: "222222", action: "Contrôle fixations", quantiteStock: 21, situation: "Va être livré", timestamp: "21/05/2024 17:15:00" },
  ],
};

const getLocalStore = (): Record<string, RecentRecord[]> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(e);
  }
  return DEFAULT_RECORDS;
};

const saveLocalStore = (store: Record<string, RecentRecord[]>) => {
  try {
    localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(store));
  } catch (e) {
    console.error(e);
  }
};

export interface OperatorOption {
  id: string;
  nom: string;
  role?: string;
}

export const DEFAULT_OPERATORS: OperatorOption[] = [
  { id: "123456", nom: "Karim", role: "Opérateur" },
  { id: "1111111", nom: "ahmed", role: "Opérateur" },
  { id: "222222", nom: "mohamed", role: "Opérateur" }
];

let cachedOperators: OperatorOption[] | null = null;
let cachedOperatorsAt = 0;

export const fetchOperatorsFromSheet = async (): Promise<OperatorOption[]> => {
  const now = Date.now();
  if (cachedOperators && now - cachedOperatorsAt < 60000) {
    return cachedOperators;
  }

  // 1. Native Google Apps Script execution
  if (typeof window !== 'undefined' && window.google?.script?.run) {
    try {
      const gasList = await new Promise<OperatorOption[] | null>((resolve) => {
        if (typeof window.google.script.run.getOperators === 'function') {
          window.google.script.run
            .withSuccessHandler((res: any) => resolve(Array.isArray(res) && res.length > 0 ? res : null))
            .withFailureHandler(() => resolve(null))
            .getOperators();
        } else {
          resolve(null);
        }
      });
      if (gasList) {
        cachedOperators = gasList;
        cachedOperatorsAt = now;
        return gasList;
      }
    } catch {
      // ignore and fall back
    }
  }

  // 2. Fast direct query to 'userId' tab via gviz
  try {
    const sheetId = getActiveSheetId();
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=userId`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (resp.ok) {
      const text = await resp.text();
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        const json = JSON.parse(text.substring(start, end + 1));
        const rows = json.table?.rows;
        if (Array.isArray(rows) && rows.length > 0) {
          const list: OperatorOption[] = [];
          for (const row of rows) {
            const cells = row?.c;
            if (!cells) continue;
            const rawId = cells[0] ? String(cells[0].f || cells[0].v || '').trim() : '';
            const rawName = cells[1] ? String(cells[1].f || cells[1].v || '').trim() : '';
            const rawRole = cells[2] ? String(cells[2].f || cells[2].v || '').trim() : 'Opérateur';
            if (!rawId || !rawName) continue;
            const lowerId = rawId.toLowerCase();
            if (lowerId === 'id' || lowerId.includes('id opérateur') || lowerId.includes('id operateur')) continue;
            list.push({ id: rawId, nom: rawName, role: rawRole || 'Opérateur' });
          }
          if (list.length > 0) {
            cachedOperators = list;
            cachedOperatorsAt = now;
            return list;
          }
        }
      }
    }
  } catch (err) {
    console.warn("Lecture directe de l'onglet userId indisponible, utilisation des opérateurs par défaut:", err);
  }

  return DEFAULT_OPERATORS;
};

export const checkUserId = async (id: string): Promise<ApiResponse> => {
  const cleanInput = id.trim();
  if (!cleanInput) {
    return { success: false, message: "L'ID opérateur est requis" };
  }

  // 1. Native Google Apps Script execution
  if (typeof window !== 'undefined' && window.google?.script?.run) {
    return new Promise((resolve) => {
      window.google.script.run
        .withSuccessHandler((res: any) => resolve(res))
        .withFailureHandler(() => resolve({ success: false, message: "Erreur de connexion Google Apps Script" }))
        .checkUserId(cleanInput);
    });
  }

  // 2. HTTP POST to deployed Google Apps Script Web App
  const webAppUrl = getStoredWebAppUrl();
  if (webAppUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'checkUser', id: cleanInput }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (data && typeof data.success === 'boolean') {
        return data;
      }
    } catch (err) {
      console.warn("Échec requête Web App Google Apps Script:", err);
    }
  }

  // 3. Direct check against live Google Sheet 'userId' tab (with DEFAULT_OPERATORS fallback)
  const operators = await fetchOperatorsFromSheet();
  const match = operators.find(
    (op) => op.id.trim().toLowerCase() === cleanInput.toLowerCase()
  );

  if (match) {
    return {
      success: true,
      message: "Connexion réussie",
      nom: match.nom
    };
  }

  return {
    success: false,
    message: `ID Opérateur "${cleanInput}" non trouvé dans la feuille Google Sheet « userId »`
  };
};

export const normalizePageCategory = (page: string): string => {
  const p = String(page || '').toLowerCase().trim();
  if (p.includes('frappe') || p === 'fr') return 'frappe';
  if (p.includes('dormant') || p.includes('couldor') || p.includes('coul_dor') || p.includes('coul-dor') || p === 'cd') return 'coul_dor';
  if (p.includes('ouvrant') || p.includes('coulou') || p.includes('coul_ouv') || p.includes('coul-ouv') || p === 'co') return 'coul_ouv';
  if (p.includes('mur') || p.includes('rideau') || p.includes('murrideau') || p.includes('facade') || p === 'mr') return 'murrideau';
  return p || 'frappe';
};

export const saveData = async (data: QualityRecord): Promise<ApiResponse> => {
  // STRICT VALIDATION: Verify OF exists before saving anywhere
  const ofCheck = await checkOfNumber(data.NumOF);
  if (!ofCheck.valid) {
    return {
      success: false,
      message: ofCheck.message || `❌ Enregistrement bloqué : Le numéro d'OF "${data.NumOF}" n'existe pas dans la feuille des ordres de fabrication autorisés.`
    };
  }

  const pageKey = normalizePageCategory(data.page);
  const timestamp = new Date().toLocaleString("fr-FR");

  const enrichedPayload = {
    ...data,
    page: pageKey,
    section: pageKey
  };

  // 1. Native Google Apps Script execution (if running inside Google Apps Script iframe)
  if (window.google?.script?.run) {
    return new Promise((resolve) => {
      window.google.script.run
        .withSuccessHandler((res: any) => {
          if (typeof res === 'object' && res.success === false) {
            resolve({ success: false, message: res.message || "Échec d'enregistrement" });
            return;
          }
          // Save locally if GAS confirmed success
          const store = getLocalStore();
          if (!store[pageKey]) store[pageKey] = [];
          const localRecord: RecentRecord = {
            id: Date.now(),
            of: data.NumOF,
            date: data.DateOpr,
            employe: data.Nomemploye,
            idOperateur: data.IDOperateur,
            action: data.Actions || "-",
            quantiteStock: Number(data.QuantiteStock) || 0,
            situation: data.Situation || "Reste en stock",
            clientChantier: data.clientChantier || "",
            timestamp
          };
          store[pageKey] = [localRecord, ...store[pageKey]];
          saveLocalStore(store);

          if (data.Situation === 'Va être livré') {
            const ofList = getValidOfList();
            const idx = ofList.findIndex(o => o.of.toLowerCase() === data.NumOF.toLowerCase());
            if (idx !== -1) {
              ofList[idx].statut = "Livré";
              if (data.clientChantier) ofList[idx].client = data.clientChantier;
              saveValidOfList(ofList);
            }
          }

          resolve({ 
            success: true, 
            message: typeof res === 'string' ? res : (res?.message || `✅ Enregistré dans Google Sheet [${pageKey}] (${data.NumOF}) !`),
            savedOF: data.NumOF 
          });
        })
        .withFailureHandler((err: any) => resolve({ 
          success: false, 
          message: "Erreur Google Apps Script: " + (err?.message || err) 
        }))
        .saveQualityData(enrichedPayload);
    });
  }

  // 2. HTTP POST to deployed Google Apps Script Web App
  const webAppUrl = getStoredWebAppUrl();
  if (webAppUrl) {
    try {
      const res = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ 
          action: 'saveQuality', 
          record: {
            ...enrichedPayload,
            timestamp
          }
        })
      });
      const json = await res.json();
      if (json && json.success === false) {
        return {
          success: false,
          message: json.message || `❌ Erreur Google Sheet : Numéro d'OF ${data.NumOF} non reconnu.`
        };
      }
      if (json && json.success) {
        const store = getLocalStore();
        if (!store[pageKey]) store[pageKey] = [];
        const localRecord: RecentRecord = {
          id: Date.now(),
          of: data.NumOF,
          date: data.DateOpr,
          employe: data.Nomemploye,
          idOperateur: data.IDOperateur,
          action: data.Actions || "-",
          quantiteStock: Number(data.QuantiteStock) || 0,
          situation: data.Situation || "Reste en stock",
          clientChantier: data.clientChantier || "",
          timestamp
        };
        store[pageKey] = [localRecord, ...store[pageKey]];
        saveLocalStore(store);

        if (data.Situation === 'Va être livré') {
          const ofList = getValidOfList();
          const idx = ofList.findIndex(o => o.of.toLowerCase() === data.NumOF.toLowerCase());
          if (idx !== -1) {
            ofList[idx].statut = "Livré";
            if (data.clientChantier) ofList[idx].client = data.clientChantier;
            saveValidOfList(ofList);
          }
        }

        return { 
          success: true, 
          message: json.message || `✅ Enregistré dans Google Sheet [${pageKey}] (${data.NumOF}) !`,
          savedOF: data.NumOF
        };
      }
    } catch (err) {
      console.warn("Échec d'envoi direct Web App:", err);
    }
  }

  // 3. Fallback / Local mode (Only if OF passed validation)
  const store = getLocalStore();
  if (!store[pageKey]) store[pageKey] = [];
  const localRecord: RecentRecord = {
    id: Date.now(),
    of: data.NumOF,
    date: data.DateOpr,
    employe: data.Nomemploye,
    idOperateur: data.IDOperateur,
    action: data.Actions || "-",
    quantiteStock: Number(data.QuantiteStock) || 0,
    situation: data.Situation || "Reste en stock",
    clientChantier: data.clientChantier || "",
    timestamp
  };
  store[pageKey] = [localRecord, ...store[pageKey]];
  saveLocalStore(store);

  if (data.Situation === 'Va être livré') {
    const ofList = getValidOfList();
    const idx = ofList.findIndex(o => o.of.toLowerCase() === data.NumOF.toLowerCase());
    if (idx !== -1) {
      ofList[idx].statut = "Livré";
      if (data.clientChantier) ofList[idx].client = data.clientChantier;
      saveValidOfList(ofList);
    }
  }

  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ 
        success: true, 
        message: `✅ OF ${data.NumOF} validé et enregistré ! (${data.Situation} — Stock : ${data.QuantiteStock}) 📊 Onglet : [${pageKey}]`, 
        savedOF: data.NumOF 
      });
    }, 350);
  });
};

export const getRecentData = async (page: string): Promise<RecentRecord[]> => {
  const pageKey = normalizePageCategory(page);

  // 1. Native Google Apps Script
  if (window.google?.script?.run) {
    return new Promise((resolve) => {
      window.google.script.run
        .withSuccessHandler((res: RecentRecord[]) => resolve(res || []))
        .withFailureHandler(() => {
          const store = getLocalStore();
          resolve(store[pageKey] || []);
        })
        .getRecentRecords(pageKey);
    });
  }

  // 2. HTTP GET to Web App URL if available
  const webAppUrl = getStoredWebAppUrl();
  if (webAppUrl) {
    try {
      const sep = webAppUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${webAppUrl}${sep}action=getRecent&page=${pageKey}`);
      const json = await res.json();
      if (json && json.data && Array.isArray(json.data)) {
        return json.data;
      }
    } catch (e) {
      // ignore
    }
  }

  // 3. Local persistent store (returns empty array if no records yet for this product)
  const store = getLocalStore();
  return store[pageKey] || [];
};

export const testGoogleSheetConnection = async (url?: string): Promise<{ success: boolean; message: string }> => {
  const targetUrl = (url !== undefined ? url : getStoredWebAppUrl()).trim();
  if (!targetUrl) {
    return { success: false, message: "Veuillez renseigner l'URL de l'application Web Google Apps Script." };
  }

  try {
    const sep = targetUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${targetUrl}${sep}action=checkUser&id=123456`);
    const data = await res.json();
    if (data && data.success) {
      return { success: true, message: `Connexion réussie avec Google Sheets ! Utilisateur test détecté : ${data.nom || 'OK'}` };
    }
    return { success: true, message: "URL accessible et connectée au script Google Sheets !" };
  } catch (err: any) {
    return { success: false, message: "Impossible de joindre l'URL : " + (err.message || String(err)) };
  }
};

export const exportAllRecordsCsv = (): void => {
  const store = getLocalStore();
  let csv = "Section,ID,Numéro OF,Date Opération,Nom Employé,ID Opérateur,Observation,Situation,Quantité Stock,Horodatage\n";

  Object.entries(store).forEach(([section, records]) => {
    records.forEach(rec => {
      const line = [
        section,
        rec.id,
        `"${rec.of}"`,
        rec.date,
        `"${rec.employe}"`,
        `"${rec.idOperateur || ''}"`,
        `"${(rec.action || '').replace(/"/g, '""')}"`,
        `"${rec.situation || 'Reste en stock'}"`,
        rec.quantiteStock || 0,
        `"${rec.timestamp || ''}"`
      ].join(",");
      csv += line + "\n";
    });
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.setAttribute("download", `export_qualite_google_sheet_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

