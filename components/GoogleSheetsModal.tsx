import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  ExternalLink, 
  CheckCircle2, 
  Copy, 
  Download, 
  X, 
  RefreshCw, 
  Link as LinkIcon, 
  HelpCircle,
  Database,
  Layers,
  Users,
  Pencil,
  RotateCcw,
  Sparkles,
  Check,
  Code2,
  FileCode,
  Hash
} from 'lucide-react';
import { 
  DEFAULT_SHEET_ID,
  getActiveSheetId,
  getActiveSheetUrl,
  setActiveSheet,
  resetActiveSheetToDefault,
  isCustomSheetActive,
  extractSheetId,
  getStoredWebAppUrl, 
  setStoredWebAppUrl, 
  testGoogleSheetConnection,
  exportAllRecordsCsv 
} from '../services/googleScriptService';
import { 
  getGasCodeGs, 
  getGasIndexHtml, 
  downloadFile 
} from '../services/gasTemplates';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({ isOpen, onClose }) => {
  const [currentSheetId, setCurrentSheetId] = useState(getActiveSheetId());
  const [currentSheetUrl, setCurrentSheetUrl] = useState(getActiveSheetUrl());
  const [isCustom, setIsCustom] = useState(isCustomSheetActive());
  
  // Sheet editing state
  const [isEditingSheet, setIsEditingSheet] = useState(false);
  const [newSheetInput, setNewSheetInput] = useState('');
  const [sheetFeedback, setSheetFeedback] = useState<{ success?: boolean; message?: string } | null>(null);

  // Web App URL & tests
  const [webAppUrl, setWebAppUrl] = useState('');
  const [testStatus, setTestStatus] = useState<{ loading: boolean; success?: boolean; message?: string } | null>(null);
  
  // Copying feedback
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copiedSheetId, setCopiedSheetId] = useState(false);
  const [copiedSheetUrl, setCopiedSheetUrl] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentSheetId(getActiveSheetId());
      setCurrentSheetUrl(getActiveSheetUrl());
      setIsCustom(isCustomSheetActive());
      setWebAppUrl(getStoredWebAppUrl());
      setTestStatus(null);
      setIsEditingSheet(false);
      setSheetFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveSheet = () => {
    if (!newSheetInput.trim()) {
      setSheetFeedback({ success: false, message: "Veuillez saisir une URL ou un ID de feuille Google Sheet." });
      return;
    }

    const res = setActiveSheet(newSheetInput.trim());
    if (res.success) {
      setCurrentSheetId(res.sheetId);
      setCurrentSheetUrl(res.sheetUrl);
      setIsCustom(isCustomSheetActive());
      setIsEditingSheet(false);
      setSheetFeedback({ success: true, message: "Nouvelle feuille Google Sheet enregistrée avec succès !" });
    } else {
      setSheetFeedback({ success: false, message: res.error || "Impossible d'enregistrer cette feuille." });
    }
  };

  const handleResetSheet = () => {
    const res = resetActiveSheetToDefault();
    setCurrentSheetId(res.sheetId);
    setCurrentSheetUrl(res.sheetUrl);
    setIsCustom(false);
    setIsEditingSheet(false);
    setNewSheetInput('');
    setSheetFeedback({ success: true, message: "Feuille réinitialisée avec la feuille Google Sheet par défaut !" });
  };

  const handleCopySheetUrl = () => {
    navigator.clipboard.writeText(currentSheetUrl);
    setCopiedSheetUrl(true);
    setTimeout(() => setCopiedSheetUrl(false), 2000);
  };

  const handleCopySheetId = () => {
    navigator.clipboard.writeText(currentSheetId);
    setCopiedSheetId(true);
    setTimeout(() => setCopiedSheetId(false), 2000);
  };

  const handleCopyCodeGs = () => {
    const code = getGasCodeGs(currentSheetId);
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyIndexHtml = () => {
    const html = getGasIndexHtml();
    navigator.clipboard.writeText(html);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 2500);
  };

  const handleDownloadCodeGs = () => {
    const code = getGasCodeGs(currentSheetId);
    downloadFile('Code.gs', code, 'text/javascript;charset=utf-8');
  };

  const handleDownloadIndexHtml = () => {
    const html = getGasIndexHtml();
    downloadFile('index.html', html, 'text/html;charset=utf-8');
  };

  const handleSaveUrl = () => {
    setStoredWebAppUrl(webAppUrl);
    setTestStatus({ loading: false, success: true, message: "URL Web App enregistrée avec succès !" });
  };

  const handleTestConnection = async () => {
    setTestStatus({ loading: true });
    const res = await testGoogleSheetConnection(webAppUrl);
    setTestStatus({ loading: false, success: res.success, message: res.message });
  };

  const parsedPreviewId = newSheetInput.trim() ? extractSheetId(newSheetInput) : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Synchronisation Google Sheet</h2>
              <p className="text-xs text-slate-500">Connexion et stockage centralisé de la production</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm">
          
          {/* Target Sheet Card & Interactive URL / ID Switcher */}
          <div className="p-5 bg-gradient-to-br from-emerald-50/90 to-teal-50/50 border border-emerald-200 rounded-2xl shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                  Feuille Google Sheet Cible
                </span>
                {isCustom ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-600 text-white shadow-xs">
                    <Sparkles className="w-2.5 h-2.5 mr-1" /> Personnalisée
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Par défaut
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                {!isEditingSheet && (
                  <button
                    onClick={() => {
                      setNewSheetInput(currentSheetUrl);
                      setIsEditingSheet(true);
                      setSheetFeedback(null);
                    }}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
                    title="Changer de feuille Google Sheet"
                  >
                    <Pencil className="w-3 h-3 text-emerald-600" />
                    <span>Changer la feuille</span>
                  </button>
                )}

                <a
                  href={currentSheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-xs shadow-sm hover:shadow transition-all"
                  title="Ouvrir dans Google Sheets"
                >
                  <span>Ouvrir</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Display Mode: URL and ID with one-click copy */}
            {!isEditingSheet ? (
              <div className="space-y-2 pt-1">
                <div className="bg-white/90 p-3 rounded-xl border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="truncate flex-1">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">
                      URL du classeur :
                    </div>
                    <div className="text-xs font-mono text-slate-700 truncate select-all" title={currentSheetUrl}>
                      {currentSheetUrl}
                    </div>
                  </div>
                  <button 
                    onClick={handleCopySheetUrl}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-emerald-100/70 text-slate-700 hover:text-emerald-800 rounded-lg text-xs font-medium shrink-0 transition-colors"
                    title="Copier l'URL complète"
                  >
                    {copiedSheetUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSheetUrl ? 'URL Copiée !' : 'Copier URL'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between px-1 text-xs text-slate-500">
                  <div className="flex items-center space-x-1.5 truncate">
                    <span className="text-[11px] text-slate-400">ID :</span>
                    <code className="text-xs font-mono font-semibold text-slate-800 bg-emerald-100/50 px-1.5 py-0.5 rounded border border-emerald-200 truncate max-w-[280px]">
                      {currentSheetId}
                    </code>
                    <button 
                      onClick={handleCopySheetId}
                      className="p-1 text-slate-400 hover:text-emerald-700 rounded transition-colors"
                      title="Copier l'ID uniquement"
                    >
                      {copiedSheetId ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {isCustom && (
                    <button
                      onClick={handleResetSheet}
                      className="inline-flex items-center space-x-1 text-xs text-slate-500 hover:text-rose-600 font-medium transition-colors"
                      title="Revenir à la feuille originale"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Rétablir défaut</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Edit Mode: Paste custom URL or ID */
              <div className="bg-white p-4 rounded-xl border-2 border-emerald-500/80 shadow-md space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                    <Pencil className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Entrez l'URL ou l'ID de votre Google Sheet :</span>
                  </label>
                  <button
                    onClick={() => {
                      setIsEditingSheet(false);
                      setSheetFeedback(null);
                    }}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    Annuler
                  </button>
                </div>

                <input
                  type="text"
                  value={newSheetInput}
                  onChange={(e) => setNewSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit ou ID du classeur"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  autoFocus
                />

                {parsedPreviewId && (
                  <div className="text-[11px] text-slate-500 flex items-center space-x-1">
                    <span>ID détecté :</span>
                    <code className="font-mono font-bold text-emerald-700 bg-emerald-50 px-1 rounded border border-emerald-200">
                      {parsedPreviewId}
                    </code>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <div className="flex space-x-2">
                    <button
                      onClick={handleSaveSheet}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Enregistrer cette feuille</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsEditingSheet(false);
                        setSheetFeedback(null);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      Annuler
                    </button>
                  </div>

                  {isCustom && (
                    <button
                      onClick={handleResetSheet}
                      className="text-xs text-slate-500 hover:text-rose-600 font-medium flex items-center space-x-1 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Rétablir défaut</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {sheetFeedback && (
              <div className={`p-2.5 rounded-lg text-xs flex items-center space-x-2 ${sheetFeedback.success ? 'bg-emerald-100/70 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                {sheetFeedback.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <HelpCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                <span>{sheetFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Tab & Column Mapping Overview */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center">
              <Layers className="w-4 h-4 mr-1.5 text-slate-500" />
              Onglets et Colonnes générées automatiquement
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Users Sheet */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-1">
                  <Users className="w-4 h-4 text-indigo-600" />
                  <span className="font-semibold text-slate-800">Onglet « userId »</span>
                </div>
                <p className="text-xs text-slate-500 mb-2">Comptes et matricules opérateurs</p>
                <div className="flex flex-wrap gap-1">
                  {["id", "Operateur"].map((col, idx) => (
                    <span key={idx} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* OF Validation Sheet */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-1">
                  <Hash className="w-4 h-4 text-emerald-700" />
                  <span className="font-semibold text-slate-800">Onglet « OF »</span>
                  <span className="text-[10px] bg-emerald-200 text-emerald-800 px-1 rounded font-bold">Vérifié</span>
                </div>
                <p className="text-xs text-slate-600 mb-2">Liste des OF valides bloquant les erreurs</p>
                <div className="flex flex-wrap gap-1">
                  {["Numéro OF", "Désignation / Gamme", "Statut", "Client / Chantier"].map((col, idx) => (
                    <span key={idx} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-emerald-200 text-emerald-800">
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* Products Sheets */}
              <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-1">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-800">4 Feuilles Ateliers Dédiées</span>
                </div>
                <p className="text-[11px] text-slate-600 mb-2 leading-relaxed">
                  Chaque produit est routé vers son onglet : <strong className="text-blue-900">frappe</strong>, <strong className="text-indigo-900">coul_dor</strong>, <strong className="text-violet-900">coul_ouv</strong>, <strong className="text-emerald-900">murrideau</strong>
                </p>
                <div className="flex flex-wrap gap-1">
                  {[
                    "ID", "Numéro OF", "Date", "Nom Employé", 
                    "ID Op", "Action", "Situation", "Stock", "Horodatage"
                  ].map((col, idx) => (
                    <span key={idx} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-800 font-medium">
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Google Apps Script Deployment (Code.gs & index.html) */}
          <div className="p-5 bg-slate-900 text-white rounded-2xl shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center">
                  <Code2 className="w-4 h-4 mr-2 text-blue-400" />
                  <span>Déploiement direct Google Apps Script (.gs & .html)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Copiez ou téléchargez les codes complets pour les coller directement dans votre projet Apps Script
                </p>
              </div>
              <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 border border-blue-400/30 rounded-full text-[10px] font-bold shrink-0">
                100% Autonome sur Google
              </span>
            </div>

            {/* Two Files Cards: Code.gs & index.html */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* File 1: Code.gs */}
              <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3.5 flex flex-col justify-between space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-1.5">
                      <FileCode className="w-4 h-4 text-emerald-400" />
                      <span className="font-mono text-xs font-bold text-slate-200">Code.gs</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Serveur Apps Script, API et accès Google Sheet ({currentSheetId.substring(0, 10)}...)
                    </p>
                  </div>
                </div>

                <div className="flex space-x-2 pt-1">
                  <button
                    onClick={handleCopyCodeGs}
                    className="flex-1 py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors shadow-xs"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Code.gs copié !' : 'Copier Code.gs'}</span>
                  </button>
                  <button
                    onClick={handleDownloadCodeGs}
                    className="py-1.5 px-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-xs font-medium flex items-center justify-center transition-colors"
                    title="Télécharger Code.gs"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* File 2: index.html */}
              <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3.5 flex flex-col justify-between space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-1.5">
                      <Code2 className="w-4 h-4 text-blue-400" />
                      <span className="font-mono text-xs font-bold text-slate-200">index.html</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Interface atelier, scan caméra code-barres OF, situation stock & aperçu direct
                    </p>
                  </div>
                </div>

                <div className="flex space-x-2 pt-1">
                  <button
                    onClick={handleCopyIndexHtml}
                    className="flex-1 py-1.5 px-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors shadow-xs"
                  >
                    {copiedHtml ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedHtml ? 'index.html copié !' : 'Copier index.html'}</span>
                  </button>
                  <button
                    onClick={handleDownloadIndexHtml}
                    className="py-1.5 px-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-xs font-medium flex items-center justify-center transition-colors"
                    title="Télécharger index.html"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick 4-Step Instructions */}
            <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 space-y-2">
              <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                Comment installer dans Google Apps Script en 1 minute :
              </div>
              <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside">
                <li>Dans votre Google Sheet, cliquez sur <strong>Extensions &gt; Apps Script</strong>.</li>
                <li>Dans le fichier <strong>Code.gs</strong>, collez le code copié depuis <em>« Copier Code.gs »</em>.</li>
                <li>Cliquez sur le <strong>+</strong> (Ajouter un fichier) &gt; sélectionnez <strong>HTML</strong> &gt; nommez-le <strong>index</strong> &gt; collez le contenu de <em>« Copier index.html »</em>.</li>
                <li>Cliquez sur <strong>Déployer &gt; Nouveau déploiement &gt; Application Web</strong> (Exécuter en tant que : <em>Moi</em>, Accès : <em>Tout le monde</em>).</li>
              </ol>
            </div>
          </div>

          {/* Real-time Webhook Setup */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                <LinkIcon className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                Liaison Web App Google Apps Script (Optionnel pour cette page)
              </label>
            </div>
            
            <p className="text-xs text-slate-500">
              Si vous utilisez cette version du portail et souhaitez envoyer les enregistrements directement dans Google Sheet en ligne, collez l'URL issue de votre déploiement Apps Script :
            </p>

            <div className="flex space-x-2">
              <input
                type="url"
                value={webAppUrl}
                onChange={(e) => setWebAppUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                onClick={handleSaveUrl}
                className="px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition-colors"
              >
                Enregistrer
              </button>
              <button
                onClick={handleTestConnection}
                disabled={testStatus?.loading}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium flex items-center space-x-1 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${testStatus?.loading ? 'animate-spin' : ''}`} />
                <span>Tester</span>
              </button>
            </div>

            {testStatus && (
              <div className={`p-2.5 rounded-lg text-xs flex items-center space-x-2 ${testStatus.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                {testStatus.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <HelpCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                <span>{testStatus.message}</span>
              </div>
            )}
          </div>

          {/* Direct CSV Export */}
          <div className="flex items-center justify-between p-4 bg-blue-50/60 border border-blue-200/70 rounded-xl">
            <div>
              <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider">
                Export instantané des données
              </h4>
              <p className="text-xs text-blue-700/80">
                Téléchargez un fichier CSV complet prêt à importer directement dans votre Google Sheet
              </p>
            </div>
            <button
              onClick={exportAllRecordsCsv}
              className="inline-flex items-center space-x-2 px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded-lg text-xs font-semibold shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Exporter CSV</span>
            </button>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium rounded-lg transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
