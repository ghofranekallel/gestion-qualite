
import React from 'react';
import { PageType } from '../types';

interface DashboardProps {
  onNavigate: (page: PageType) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const categories = [
    { 
      id: PageType.FRAPPE, 
      label: 'Frappe', 
      accent: 'border-l-indigo-600'
    },
    { 
      id: PageType.COULDOR, 
      label: 'Coulissant Dormant', 
      accent: 'border-l-emerald-600'
    },
    { 
      id: PageType.COULOUV, 
      label: 'Coulissant Ouvrant', 
      accent: 'border-l-amber-600'
    },
    { 
      id: PageType.MUR_RIDEAU, 
      label: 'Mur Rideau', 
      accent: 'border-l-blue-600'
    }
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8 flex flex-col items-center">
        <h1 className="text-3xl font-extrabold text-slate-900">Tableau de Bord</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onNavigate(cat.id)}
            className={`group flex items-center justify-center p-8 bg-white rounded-2xl shadow-sm hover:shadow-xl border border-slate-100 border-l-4 ${cat.accent} transition-all hover:-translate-y-1 text-center`}
          >
            <h3 className="text-xl font-bold text-slate-800 group-hover:text-blue-700 transition-colors">{cat.label}</h3>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
