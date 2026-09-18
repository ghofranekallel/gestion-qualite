
import React, { useState, useEffect } from 'react';
import { PageType, User } from './types';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import QualityForm from './components/QualityForm';
import { Layout } from './components/Layout';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageType>(PageType.LOGIN);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const savedId = sessionStorage.getItem("IDOperateur");
    const savedNom = sessionStorage.getItem("Nomemploye");
    if (savedId && savedNom) {
      setUser({ id: savedId, nom: savedNom });
      setCurrentPage(PageType.DASHBOARD);
    }
  }, []);

  const handleLogin = (u: User) => {
    setUser(u);
    sessionStorage.setItem("IDOperateur", u.id);
    sessionStorage.setItem("Nomemploye", u.nom);
    setCurrentPage(PageType.DASHBOARD);
  };

  const handleLogout = () => {
    sessionStorage.clear();
    setUser(null);
    setCurrentPage(PageType.LOGIN);
  };

  const navigateTo = (page: PageType) => {
    setCurrentPage(page);
  };

  const renderView = () => {
    if (!user && currentPage !== PageType.LOGIN) {
      return <Login onLogin={handleLogin} />;
    }

    switch (currentPage) {
      case PageType.LOGIN:
        return <Login onLogin={handleLogin} />;
      case PageType.DASHBOARD:
        return <Dashboard onNavigate={navigateTo} />;
      case PageType.MUR_RIDEAU:
      case PageType.FRAPPE:
      case PageType.COULDOR:
      case PageType.COULOUV:
        return <QualityForm section={currentPage} onNavigate={navigateTo} user={user!} />;
      default:
        return <Dashboard onNavigate={navigateTo} />;
    }
  };

  return (
    <Layout user={user} onLogout={handleLogout} onHome={() => navigateTo(PageType.DASHBOARD)}>
      {renderView()}
    </Layout>
  );
};

export default App;
