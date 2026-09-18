
import React, { useState, useEffect, useMemo } from 'react';
import { PageType, User, QualityRecord, RecentRecord, ProductSituation } from '../types';
import { saveData, getRecentData, SHEET_URL, SHEET_ID } from '../services/googleScriptService';
import { 
  ArrowLeft, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  Hash, 
  FileText, 
  Table as TableIcon, 
  Loader2, 
  Camera, 
  Package, 
  Truck,
  TrendingDown,
  Equal,
  Sliders,
  Plus,
  Minus,
  FileSpreadsheet,
  ExternalLink,
  User as UserIcon
} from 'lucide-react';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface QualityFormProps {
  section: PageType;
  onNavigate: (page: PageType) => void;
  user: User;
}

const QualityForm: React.FC<QualityFormProps> = ({ section, onNavigate, user }) => {
  const [ofNumber, setOfNumber] = useState('');
  const [situation, setSituation] = useState<ProductSituation>('Reste en stock');
  const [baseStock, setBaseStock] = useState<number>(10);
  const [showAdjustBaseStock, setShowAdjustBaseStock] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [recentRecords, setRecentRecords] = useState<RecentRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [lastScannedOf, setLastScannedOf] = useState<string | null>(null);

  const getSectionTitle = () => {
    switch (section) {
      case PageType.FRAPPE: return 'Frappe';
      case PageType.COULDOR: return 'Coulissant Dormant';
      case PageType.COULOUV: return 'Coulissant Ouvrant';
      case PageType.MUR_RIDEAU: return 'Mur Rideau';
      default: return 'Opération';
    }
  };

  const getSheetTabName = () => {
    switch (section) {
      case PageType.FRAPPE: return 'frappe';
      case PageType.COULDOR: return 'coul_dor';
      case PageType.COULOUV: return 'coul_ouv';
      case PageType.MUR_RIDEAU: return 'murrideau';
      default: return 'frappe';
    }
  };

  const fetchRecent = async () => {
    setLoadingRecords(true);
    const data = await getRecentData(section);
    setRecentRecords(data);
    setLoadingRecords(false);
  };

  useEffect(() => {
    fetchRecent();
    // Default base stock on section change
    setBaseStock(10);
  }, [section]);

  // When OF changes, search if there is a known recent record for this OF to pull its current stock
  useEffect(() => {
    if (!ofNumber.trim()) return;
    const cleanOf = ofNumber.trim().toLowerCase();
    const existing = recentRecords.find(r => r.of.toLowerCase() === cleanOf);
    if (existing && existing.quantiteStock !== undefined) {
      setBaseStock(existing.quantiteStock);
    }
  }, [ofNumber, recentRecords]);

  // Compute the resulting stock dynamically based on situation:
  // If "Reste en stock" -> stock unchanged
  // If "Va être livré" -> stock decrements by 1
  const finalStock = useMemo(() => {
    if (situation === 'Va être livré') {
      return Math.max(0, baseStock - 1);
    }
    return baseStock;
  }, [baseStock, situation]);

  const handleScanSuccess = (scannedCode: string) => {
    setOfNumber(scannedCode);
    setLastScannedOf(scannedCode);
    setTimeout(() => {
      setLastScannedOf(null);
    }, 4000);
  };

  const handleAdjustBaseStock = (delta: number) => {
    setBaseStock(prev => Math.max(0, prev + delta));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ofNumber.trim()) return;

    setLoading(true);
    setStatus(null);

    const record: QualityRecord = {
      NumOF: ofNumber.trim(),
      DateOpr: date,
      Nomemploye: user.nom,
      Actions: action,
      IDOperateur: user.id,
      page: section,
      Situation: situation,
      QuantiteStock: finalStock,
      QuantiteInitiale: baseStock
    };

    try {
      const res = await saveData(record);
      if (res.success) {
        setStatus({ type: 'success', message: res.message });
        setOfNumber('');
        setAction('');
        // Update base stock for subsequent operations if needed
        setBaseStock(finalStock);
        fetchRecent(); // Refresh the preview
      } else {
        setStatus({ type: 'error', message: res.message });
      }
    } catch (err) {
      setStatus({ type: 'error', message: "Erreur lors de l'enregistrement." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-right-4 duration-400 pb-12">
      <div className="flex items-center mb-8">
        <button 
          id="btn-back-dashboard"
          onClick={() => onNavigate(PageType.DASHBOARD)}
          className="mr-4 p-2 rounded-full hover:bg-slate-200 transition-colors"
          title="Retour au tableau de bord"
        >
          <ArrowLeft className="w-6 h-6 text-slate-600" />
        </button>
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">{getSectionTitle()}</h1>
          <p className="text-slate-500">Suivi qualité, situation du produit et gestion des stocks</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Column */}
        <div className="lg:col-span-5">
          <div className="bg-white p-6 rounded-2xl shadow-md border border-slate-100 sticky top-24">
            <h3 className="text-lg font-bold text-slate-800 mb-5 flex items-center">
              <Send className="w-5 h-5 mr-2 text-blue-600" /> Nouvel Enregistrement
            </h3>
            <form onSubmit={handleSubmit} className="space-y-5">
              
              {/* Numéro d'OF avec option caméra scanner */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="input-num-of" className="flex items-center text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Hash className="w-3 h-3 mr-1" /> Numéro d'OF
                  </label>
                  {lastScannedOf && (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 animate-in fade-in flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Scanné
                    </span>
                  )}
                </div>
                
                <div className="relative flex items-center">
                  <input
                    id="input-num-of"
                    required
                    type="text"
                    autoFocus
                    value={ofNumber}
                    onChange={(e) => setOfNumber(e.target.value)}
                    placeholder="Saisir ou scanner l'OF..."
                    className="w-full pl-4 pr-28 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all font-mono font-bold text-slate-800 text-base"
                  />
                  <button
                    id="btn-scan-of"
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="absolute right-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                    title="Ouvrir la caméra pour scanner le code-barres"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Scanner</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Code-barres OF reconnu automatiquement via la caméra
                </p>
              </div>

              {/* CHAMP SITUATION DU PRODUIT (Reste en stock vs Va être livré) */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="flex items-center text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <Package className="w-3.5 h-3.5 mr-1.5 text-blue-600" /> Situation du produit
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAdjustBaseStock(!showAdjustBaseStock)}
                    className="text-[11px] text-slate-500 hover:text-blue-600 flex items-center gap-1 font-medium transition-colors"
                    title="Ajuster le stock actuel de départ"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Stock actuel: {baseStock}</span>
                  </button>
                </div>

                {/* Optional discrete adjustment for base stock */}
                {showAdjustBaseStock && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between animate-in fade-in duration-200 text-xs text-slate-600">
                    <span className="font-medium">Stock de départ actuel :</span>
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustBaseStock(-1)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 active:scale-95"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-10 text-center font-mono font-bold text-slate-900">{baseStock}</span>
                      <button
                        type="button"
                        onClick={() => handleAdjustBaseStock(1)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 2 choices: Reste en stock OR Va être livré */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    id="btn-situation-stock"
                    type="button"
                    onClick={() => setSituation('Reste en stock')}
                    className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      situation === 'Reste en stock'
                        ? 'bg-emerald-50/90 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-1.5 rounded-lg ${situation === 'Reste en stock' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <Package className="w-4 h-4" />
                      </div>
                      {situation === 'Reste en stock' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900">Reste en stock</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Quantité inchangée</div>
                    </div>
                  </button>

                  <button
                    id="btn-situation-livraison"
                    type="button"
                    onClick={() => setSituation('Va être livré')}
                    className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      situation === 'Va être livré'
                        ? 'bg-blue-50/90 border-blue-500 shadow-sm ring-2 ring-blue-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-1.5 rounded-lg ${situation === 'Va être livré' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <Truck className="w-4 h-4" />
                      </div>
                      {situation === 'Va être livré' && (
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900">Va être livré</div>
                      <div className="text-[11px] text-blue-600 font-medium mt-0.5">Décrémente le stock</div>
                    </div>
                  </button>
                </div>

                {/* Visual Impact Box */}
                <div className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-colors ${
                  situation === 'Va être livré' 
                    ? 'bg-blue-50/70 border-blue-200 text-blue-900' 
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                }`}>
                  <div className="flex items-center space-x-2">
                    {situation === 'Va être livré' ? (
                      <TrendingDown className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : (
                      <Equal className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <div>
                      <span className="font-semibold">
                        {situation === 'Va être livré' ? 'Sortie de stock (Livraison) :' : 'Stock conservé :'}
                      </span>{' '}
                      <span className="text-slate-600">
                        {situation === 'Va être livré' ? `${baseStock} ➔ ${finalStock} (-1 unité)` : `${finalStock} unité(s)`}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-extrabold text-sm px-2 py-0.5 rounded-lg bg-white shadow-xs border border-slate-200/80">
                    {finalStock} dispo
                  </span>
                </div>
              </div>
              
              {/* Date */}
              <div className="space-y-2">
                <label htmlFor="input-date-opr" className="flex items-center text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <Calendar className="w-3 h-3 mr-1" /> Date d'opération
                </label>
                <input
                  id="input-date-opr"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-sm"
                />
              </div>

              {/* Observation */}
              <div className="space-y-2">
                <label htmlFor="input-observation" className="flex items-center text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <FileText className="w-3 h-3 mr-1" /> Observation
                </label>
                <textarea
                  id="input-observation"
                  rows={2}
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  placeholder="Saisir un commentaire ou action qualité..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none text-sm"
                />
              </div>

              {status && (
                <div className={`p-4 rounded-xl flex items-start animate-in fade-in zoom-in-95 ${
                  status.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'
                }`}>
                  {status.type === 'success' ? <CheckCircle2 className="w-4 h-4 mr-2 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mr-2 mt-0.5 shrink-0" />}
                  <span className="text-sm font-medium">{status.message}</span>
                </div>
              )}

              <button
                id="btn-submit-record"
                type="submit"
                disabled={loading || !ofNumber.trim()}
                className="w-full bg-slate-900 hover:bg-blue-600 text-white font-bold py-4 rounded-xl shadow-lg transform active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center space-x-2"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <span>Valider l'enregistrement</span>}
              </button>

              {/* Google Sheets Destination Badge */}
              <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                <div className="flex items-center space-x-1.5 truncate">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    Destination : <strong className="text-slate-700">[{getSheetTabName()}]</strong> • Opérateur : <strong className="text-slate-700">ID {user.id}</strong>
                  </span>
                </div>
                <a
                  href={SHEET_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center space-x-1 shrink-0 ml-2"
                  title="Ouvrir le classeur Google Sheets"
                >
                  <span>Feuille ↗</span>
                </a>
              </div>
            </form>
          </div>
        </div>

        {/* Aperçu Column */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center">
                  <TableIcon className="w-5 h-5 mr-2 text-slate-400" /> Aperçu des derniers OF
                </h3>
                <span className="text-xs text-slate-400 flex items-center mt-0.5">
                  <FileSpreadsheet className="w-3 h-3 mr-1 text-emerald-600" /> 
                  Onglet Google Sheet : <span className="font-mono font-semibold text-slate-600 ml-1">[{getSheetTabName()}]</span>
                </span>
              </div>
              <button id="btn-refresh-records" onClick={fetchRecent} className="text-xs text-blue-600 hover:underline font-semibold">Rafraîchir</button>
            </div>
            
            <div className="overflow-x-auto">
              {loadingRecords ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin mb-2" />
                  <p className="text-sm">Chargement de l'aperçu...</p>
                </div>
              ) : recentRecords.length === 0 ? (
                <div className="py-20 text-center text-slate-400 italic">Aucun enregistrement récent</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">OF</th>
                      <th className="px-4 py-3">Opérateur</th>
                      <th className="px-4 py-3">Situation</th>
                      <th className="px-4 py-3">Stock restant</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {recentRecords.map((rec) => {
                      const isLivraison = rec.situation === 'Va être livré';
                      return (
                        <tr key={rec.id} className="hover:bg-blue-50/30 transition-colors">
                          <td className="px-5 py-4 font-mono font-bold text-slate-800">{rec.of}</td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <div className="text-xs font-medium text-slate-800">{rec.employe || user.nom}</div>
                            <div className="text-[10px] font-mono text-slate-400 flex items-center">
                              <UserIcon className="w-2.5 h-2.5 mr-0.5" /> ID: {rec.idOperateur || user.id}
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            {isLivraison ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                <Truck className="w-3 h-3 mr-1 text-blue-600" />
                                Va être livré
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Package className="w-3 h-3 mr-1 text-emerald-600" />
                                Reste en stock
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 font-mono border border-slate-200">
                              {rec.quantiteStock !== undefined ? rec.quantiteStock : 0}
                              {isLivraison && (
                                <span className="ml-1 text-[10px] text-blue-600 font-normal">(-1)</span>
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-slate-500 whitespace-nowrap text-xs">
                            {new Date(rec.date).toLocaleDateString('fr-FR')}
                          </td>
                          <td className="px-5 py-4 text-slate-600 max-w-[150px] truncate text-xs" title={rec.action}>
                            {rec.action || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="p-4 bg-slate-50 text-[10px] text-slate-400 text-center flex items-center justify-center space-x-2">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Données synchronisées pour l'onglet Google Sheet : <strong>"{getSheetTabName()}"</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleScanSuccess}
      />
    </div>
  );
};

export default QualityForm;
