
import React, { useState, useEffect } from 'react';
import { checkUserId, DEFAULT_OPERATORS, fetchOperatorsFromSheet, OperatorOption } from '../services/googleScriptService';
import { User } from '../types';
import { ShieldCheck, Loader2 } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [id, setId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [operators, setOperators] = useState<OperatorOption[]>(DEFAULT_OPERATORS);

  useEffect(() => {
    let active = true;
    fetchOperatorsFromSheet().then((list) => {
      if (active && list.length > 0) {
        setOperators(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id.trim()) {
      setError('L\'ID opérateur est requis');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await checkUserId(id.trim());
      if (response.success && response.nom) {
        onLogin({ id: id.trim(), nom: response.nom });
      } else {
        setError(response.message || 'Identifiant invalide');
      }
    } catch (err) {
      setError('Erreur technique lors de la vérification');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-12">
      <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
        <div className="flex justify-center mb-6">
          <div className="bg-blue-50 p-4 rounded-full">
            <ShieldCheck className="w-12 h-12 text-blue-600" />
          </div>
        </div>
        
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-2">Connexion</h2>
        <p className="text-center text-slate-500 mb-8">Veuillez scanner ou saisir votre ID opérateur pour accéder à l'application.</p>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label htmlFor="operator-id" className="block text-sm font-semibold text-slate-700 mb-2">
              Identifiant Opérateur
            </label>
            <input
              id="operator-id"
              type="text"
              autoFocus
              value={id}
              onChange={(e) => setId(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-lg text-center"
              placeholder="Ex: 123456"
              disabled={loading}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm font-medium text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-slate-900 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg transform active:scale-95 transition-all flex justify-center items-center"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              "Accéder au portail"
            )}
          </button>
        </form>

        {/* Quick select users from Google Sheet 'userId' tab */}
        <div className="mt-6 pt-6 border-t border-slate-100">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center mb-2.5">
            Opérateurs configurés dans Google Sheet (onglet « userId »)
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {operators.map(userItem => (
              <button
                key={userItem.id}
                type="button"
                onClick={() => setId(userItem.id)}
                className="text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors"
              >
                {userItem.id} - {userItem.nom}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
