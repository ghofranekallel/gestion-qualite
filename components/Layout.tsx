
import React, { useState } from 'react';
import { User } from '../types';
import { LogOut, Home, User as UserIcon, FileSpreadsheet } from 'lucide-react';
import { GoogleSheetsModal } from './GoogleSheetsModal';

interface LayoutProps {
  children: React.ReactNode;
  user: User | null;
  onLogout: () => void;
  onHome: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, user, onLogout, onHome }) => {
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2 cursor-pointer" onClick={onHome}>
              <div className="bg-blue-600 p-2 rounded-lg">
                <Home className="w-5 h-5" />
              </div>
              <span className="font-bold text-xl tracking-tight">Gestion Qualité</span>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Google Sheets Sync Button */}
              <button
                onClick={() => setIsSheetModalOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-semibold transition-all"
                title="Configuration et suivi Google Sheets"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Google Sheet</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              </button>

              {user && (
                <>
                  <div className="hidden sm:flex items-center bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700">
                    <UserIcon className="w-4 h-4 mr-2 text-blue-400" />
                    <span className="text-sm font-medium">{user.nom}</span>
                    <span className="ml-2 text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                      ID: {user.id}
                    </span>
                  </div>
                  <button 
                    onClick={onLogout}
                    className="flex items-center text-slate-400 hover:text-white transition-colors"
                    title="Déconnexion"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-8">
        {children}
      </main>

      {/* Google Sheets Sync Modal */}
      <GoogleSheetsModal 
        isOpen={isSheetModalOpen} 
        onClose={() => setIsSheetModalOpen(false)} 
      />

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 space-y-2 sm:space-y-0">
          <div>
            &copy; {new Date().getFullYear()} Gestion Qualité Pro - Menuiseries & Façades
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsSheetModalOpen(true)}
              className="text-emerald-600 hover:text-emerald-700 font-medium flex items-center space-x-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Google Sheet (119vK4DH...)</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
