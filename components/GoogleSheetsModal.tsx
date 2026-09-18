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
  Users
} from 'lucide-react';
import { 
  SHEET_ID, 
  SHEET_URL, 
  getStoredWebAppUrl, 
  setStoredWebAppUrl, 
  testGoogleSheetConnection,
  exportAllRecordsCsv 
} from '../services/googleScriptService';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({ isOpen, onClose }) => {
  const [webAppUrl, setWebAppUrl] = useState('');
  const [testStatus, setTestStatus] = useState<{ loading: boolean; success?: boolean; message?: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSheetId, setCopiedSheetId] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setWebAppUrl(getStoredWebAppUrl());
      setTestStatus(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveUrl = () => {
    setStoredWebAppUrl(webAppUrl);
    setTestStatus({ loading: false, success: true, message: "URL Web App enregistrée avec succès !" });
  };

  const handleTestConnection = async () => {
    setTestStatus({ loading: true });
    const res = await testGoogleSheetConnection(webAppUrl);
    setTestStatus({ loading: false, success: res.success, message: res.message });
  };

  const handleCopySheetId = () => {
    navigator.clipboard.writeText(SHEET_ID);
    setCopiedSheetId(true);
    setTimeout(() => setCopiedSheetId(false), 2000);
  };

  const handleCopyCodeGs = () => {
    fetch('/code.gs')
      .then(r => r.text())
      .then(text => {
        navigator.clipboard.writeText(text);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
      })
      .catch(() => {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
      });
  };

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
              <p className="text-xs text-slate-500">Stockage centralisé de tous les produits et opérateurs</p>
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
          
          {/* Target Sheet Card */}
          <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider block mb-1">
                  Feuille Google Sheet cible
                </span>
                <div className="flex items-center space-x-2">
                  <code className="text-xs font-mono bg-white px-2 py-1 rounded border border-emerald-200 text-emerald-900 font-bold">
                    {SHEET_ID}
                  </code>
                  <button 
                    onClick={handleCopySheetId}
                    title="Copier l'ID"
                    className="p-1 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100 rounded"
                  >
                    {copiedSheetId ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              
              <a
                href={SHEET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-xs shadow-sm hover:shadow transition-all space-x-2"
              >
                <span>Ouvrir Google Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Tab & Column Mapping Overview */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center">
              <Layers className="w-4 h-4 mr-1.5 text-slate-500" />
              Onglets et Colonnes générées automatiquement
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Users Sheet */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-1">
                  <Users className="w-4 h-4 text-indigo-600" />
                  <span className="font-semibold text-slate-800">Onglet « userId »</span>
                </div>
                <p className="text-xs text-slate-500 mb-2">Comptes et authentification opérateurs</p>
                <div className="flex flex-wrap gap-1">
                  {["ID Opérateur", "Nom et Prénom", "Rôle / Atelier", "Statut"].map((col, idx) => (
                    <span key={idx} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* Products Sheet */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-1">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-800">Onglets Produits</span>
                </div>
                <p className="text-xs text-slate-500 mb-2">frappe, coul_dor, coul_ouv, murrideau</p>
                <div className="flex flex-wrap gap-1">
                  {[
                    "ID", "Numéro OF", "Date Opération", "Nom Employé", 
                    "ID Opérateur", "Action / Obs", "Situation Produit", "Quantité Stock", "Horodatage"
                  ].map((col, idx) => (
                    <span key={idx} className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Real-time Webhook Setup */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                <LinkIcon className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                URL Déploiement Web App Google Apps Script (Optionnel)
              </label>
              <button
                onClick={handleCopyCodeGs}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center space-x-1"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedCode ? 'Code copié !' : 'Copier code.gs'}</span>
              </button>
            </div>
            
            <p className="text-xs text-slate-500">
              Si vous souhaitez que chaque clic sur <strong>« Valider l'enregistrement »</strong> pousse directement une nouvelle ligne en temps réel dans votre Google Sheet en ligne, collez ici l'URL de votre application web Google Apps Script :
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
