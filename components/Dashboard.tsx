
import React from 'react';
import { PageType } from '../types';
import { Hammer, Layers, LayoutPanelLeft, MousePointerSquareDashed } from 'lucide-react';

interface DashboardProps {
  onNavigate: (page: PageType) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const categories = [
    { 
      id: PageType.FRAPPE, 
      label: 'Frappe', 
      icon: <Hammer className="w-8 h-8" />, 
      color: 'bg-indigo-600',
      description: 'Opérations sur menuiseries battantes'
    },
    { 
      id: PageType.COULDOR, 
      label: 'Coulissant Dormant', 
      icon: <Layers className="w-8 h-8" />, 
      color: 'bg-emerald-600',
      description: 'Assemblage des cadres dormants'
    },
    { 
      id: PageType.COULOUV, 
      label: 'Coulissant Ouvrant', 
      icon: <MousePointerSquareDashed className="w-8 h-8" />, 
      color: 'bg-amber-600',
      description: 'Assemblage des vantaux mobiles'
    },
    { 
      id: PageType.MUR_RIDEAU, 
      label: 'Mur Rideau', 
      icon: <LayoutPanelLeft className="w-8 h-8" />, 
      color: 'bg-blue-600',
      description: 'Systèmes de façades vitrées'
    }
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8 flex flex-col items-center">
        <h1 className="text-3xl font-extrabold text-slate-900">Tableau de Bord</h1>
        <p className="text-slate-500 mt-2">Choisissez la section de production pour l'enregistrement qualité</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onNavigate(cat.id)}
            className="group relative flex items-center p-6 bg-white rounded-2xl shadow-sm hover:shadow-xl border border-slate-100 transition-all hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className={`mr-6 p-4 rounded-xl ${cat.color} text-white group-hover:scale-110 transition-transform`}>
              {cat.icon}
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800">{cat.label}</h3>
              <p className="text-slate-500 text-sm mt-1">{cat.description}</p>
            </div>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
               <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                  <span className="text-slate-400">→</span>
               </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
