
import React, { useState, useEffect, useMemo } from 'react';
import { PageType, User, QualityRecord, RecentRecord, ProductSituation, ValidOfItem, OfValidationResult } from '../types';
import { saveData, getRecentData, getActiveSheetUrl, getActiveSheetId, checkOfNumber, getValidOfList } from '../services/googleScriptService';
import { 
  ArrowLeft, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  Hash, 
  FileText, 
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
  User as UserIcon,
  XCircle,
  ShieldCheck,
  Building2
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
  const [clientChantier, setClientChantier] = useState('');
  const [baseStock, setBaseStock] = useState<number>(10);
  const [showAdjustBaseStock, setShowAdjustBaseStock] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [recentRecords, setRecentRecords] = useState<RecentRecord[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [lastScannedOf, setLastScannedOf] = useState<string | null>(null);

  // OF Validation State & Known OF list
  const [validOfsList, setValidOfsList] = useState<ValidOfItem[]>([]);
  const [ofValidation, setOfValidation] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    message?: string;
    ofDetails?: ValidOfItem;
  }>({ status: 'idle' });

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
    const data = await getRecentData(section);
    setRecentRecords(data);
  };

  useEffect(() => {
    fetchRecent();
    // Load known valid OFs
    setValidOfsList(getValidOfList());
    // Default base stock on section change
    setBaseStock(10);
  }, [section]);

  // Real-time verification of OF number
  useEffect(() => {
    if (!ofNumber.trim()) {
      setOfValidation({ status: 'idle' });
      return;
    }

    let isCancelled = false;
    setOfValidation(prev => ({ ...prev, status: 'checking' }));

    const timer = setTimeout(async () => {
      const result = await checkOfNumber(ofNumber.trim());
      if (!isCancelled) {
        if (result.valid) {
          setOfValidation({
            status: 'valid',
            message: result.message || `OF validé (${result.ofDetails?.description || 'Autorisé'})`,
            ofDetails: result.ofDetails
          });
          if (result.ofDetails?.client) {
            setClientChantier(prev => prev.trim() ? prev : result.ofDetails!.client!);
          }
        } else {
          setOfValidation({
            status: 'invalid',
            message: result.message || `Ce numéro d'OF n'existe pas dans votre feuille Google Sheet.`
          });
        }
      }
    }, 200);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [ofNumber]);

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
    if (!ofNumber.trim()) {
      setStatus({ type: 'error', message: "Veuillez saisir ou scanner un numéro d'OF." });
      return;
    }

    setLoading(true);
    setStatus(null);

    // Strict validation check before saving
    const ofCheck = await checkOfNumber(ofNumber.trim());
    if (!ofCheck.valid) {
      setOfValidation({
        status: 'invalid',
        message: ofCheck.message || "Numéro d'OF introuvable dans la feuille Google Sheet des OF."
      });
      setStatus({
        type: 'error',
        message: ofCheck.message || `❌ Enregistrement bloqué : L'OF "${ofNumber}" n'existe pas dans la base des ordres de fabrication.`
      });
      setLoading(false);
      return;
    }

    if (situation === 'Va être livré' && !clientChantier.trim()) {
      setStatus({
        type: 'error',
        message: "Veuillez indiquer le nom du client ou du chantier destinataire pour la livraison."
      });
      setLoading(false);
      return;
    }

    const record: QualityRecord = {
      NumOF: ofNumber.trim(),
      DateOpr: date,
      Nomemploye: user.nom,
      Actions: action,
      IDOperateur: user.id,
      page: getSheetTabName(),
      Situation: situation,
      QuantiteStock: finalStock,
      QuantiteInitiale: baseStock,
      clientChantier: situation === 'Va être livré' ? clientChantier.trim() : undefined
    };

    try {
      const res = await saveData(record);
      if (res.success) {
        setStatus({ type: 'success', message: res.message });
        setOfNumber('');
        setAction('');
        setClientChantier('');
        setOfValidation({ status: 'idle' });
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
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-right-4 duration-400 pb-12">
      <div className="flex items-center mb-8">
        <button 
          id="btn-back-dashboard"
          onClick={() => onNavigate(PageType.DASHBOARD)}
          className="mr-4 p-2 rounded-full hover:bg-slate-200 transition-colors"
          title="Retour au tableau de bord"
        >
          <ArrowLeft className="w-6 h-6 text-slate-600" />
        </button>
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-extrabold text-slate-900">{getSectionTitle()}</h1>
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-blue-600" />
                Onglet : [{getSheetTabName()}]
              </span>
            </div>
            <p className="text-slate-500 text-sm mt-0.5">Suivi qualité, situation du produit et gestion des stocks</p>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-md border border-slate-100">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
          <span className="flex items-center">
            <Send className="w-5 h-5 mr-2 text-blue-600" /> Nouvel Enregistrement
          </span>
          <span className="text-xs font-mono font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
            [{getSheetTabName()}]
          </span>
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
                    list="valid-ofs-list"
                    value={ofNumber}
                    onChange={(e) => setOfNumber(e.target.value)}
                    placeholder="Saisir ou scanner l'OF..."
                    className={`w-full pl-4 pr-28 py-3 bg-slate-50 border rounded-xl focus:ring-2 outline-none transition-all font-mono font-bold text-slate-800 text-base ${
                      ofValidation.status === 'valid' 
                        ? 'border-emerald-400 bg-emerald-50/20 focus:ring-emerald-400' 
                        : ofValidation.status === 'invalid' 
                          ? 'border-rose-400 bg-rose-50/20 focus:ring-rose-400' 
                          : 'border-slate-200 focus:ring-blue-500'
                    }`}
                  />
                  <datalist id="valid-ofs-list">
                    {validOfsList.map((item, idx) => (
                      <option key={idx} value={item.of}>
                        {item.description ? `${item.of} - ${item.description}` : item.of}
                      </option>
                    ))}
                  </datalist>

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

                {/* Real-time OF Validation Badge */}
                {ofValidation.status === 'valid' && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-xs text-emerald-800 flex items-center justify-between animate-in fade-in duration-150 shadow-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold">Code-barre / OF Validé</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-200/80 text-emerald-900 font-medium font-mono">
                            CodeBarre_Atlantic
                          </span>
                        </div>
                        {ofValidation.ofDetails?.description && (
                          <div className="text-emerald-700 font-normal text-[11px] mt-0.5">
                            {ofValidation.ofDetails.description}
                            {ofValidation.ofDetails.client && ` • Chantier: ${ofValidation.ofDetails.client}`}
                          </div>
                        )}
                      </div>
                    </div>
                    {ofValidation.ofDetails?.statut && (
                      <span className="text-[10px] bg-emerald-200/70 font-semibold px-2 py-0.5 rounded-full text-emerald-900 shrink-0">
                        {ofValidation.ofDetails.statut}
                      </span>
                    )}
                  </div>
                )}

                {ofValidation.status === 'invalid' && ofNumber.trim() && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2 animate-in fade-in duration-150 shadow-xs">
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-bold text-rose-900">OF ou Code-barre Introuvable</div>
                      <p className="text-rose-700 leading-relaxed">
                        Le numéro <code className="bg-rose-100 px-1 py-0.5 rounded font-mono font-bold text-rose-950">{ofNumber}</code> n'existe pas dans l'onglet <strong>CodeBarre_Atlantic</strong>.
                      </p>
                      <p className="text-[11px] text-rose-600 pt-0.5">
                        💡 La base des OF et codes-barres est vérifiée dans <strong>CodeBarre_Atlantic</strong>. La feuille <strong>OF</strong> est réservée aux commandes qui vont être livrées.
                      </p>
                    </div>
                  </div>
                )}

                {ofValidation.status === 'checking' && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                    <span>Recherche dans CodeBarre_Atlantic...</span>
                  </div>
                )}

                <p className="text-[11px] text-slate-400">
                  Numéro vérifié en temps réel dans <strong>CodeBarre_Atlantic</strong>. Les livraisons sont consignées dans la feuille <strong>OF</strong>.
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

                {/* CHAMP CONDITIONNEL : Client ou Chantier (Apparaît si "Va être livré") */}
                {situation === 'Va être livré' && (
                  <div className="space-y-1.5 p-3.5 bg-blue-50/80 border border-blue-200 rounded-xl animate-in fade-in slide-in-from-top-2 duration-200 shadow-xs">
                    <div className="flex items-center justify-between">
                      <label htmlFor="input-client-chantier" className="flex items-center text-xs font-bold text-blue-950 uppercase tracking-wider">
                        <Building2 className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                        Client ou Chantier destinataire *
                      </label>
                      <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md font-semibold">
                        Feuille [OF]
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        id="input-client-chantier"
                        type="text"
                        required
                        value={clientChantier}
                        onChange={(e) => setClientChantier(e.target.value)}
                        placeholder="Ex: Chantier Résidence Les Pins, Client Dupont..."
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none placeholder:text-slate-400 font-medium shadow-2xs"
                      />
                    </div>
                    <p className="text-[11px] text-blue-800/80 leading-relaxed">
                      Ce nom sera directement enregistré dans la colonne <strong>Client / Chantier</strong> de la feuille <strong>OF</strong> avec le statut <strong>Livré</strong> selon l'ordre strict des champs.
                    </p>
                  </div>
                )}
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
                disabled={loading || !ofNumber.trim() || ofValidation.status === 'invalid' || ofValidation.status === 'checking'}
                className={`w-full font-bold py-4 rounded-xl shadow-lg transform active:scale-[0.98] transition-all flex items-center justify-center space-x-2 ${
                  ofValidation.status === 'invalid'
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-slate-900 hover:bg-blue-600 text-white disabled:opacity-50 disabled:scale-100'
                }`}
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : ofValidation.status === 'invalid' ? (
                  <span>❌ OF Inexistant — Enregistrement bloqué</span>
                ) : (
                  <span>Valider l'enregistrement</span>
                )}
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
                  href={getActiveSheetUrl()}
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
