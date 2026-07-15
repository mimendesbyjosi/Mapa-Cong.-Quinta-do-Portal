import { useState, useEffect } from 'react';
import { INITIAL_PEOPLE } from './data/initialData';
import { Person } from './types';
import MapComponent from './components/MapComponent';
import Sidebar from './components/Sidebar';
import { Menu, X, Layers, Users, MapPin, Compass, List, Map } from 'lucide-react';

export default function App() {
  const [people, setPeople] = useState<Person[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  
  // State for manual map positioning picker
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [hasNewPick, setHasNewPick] = useState(false);

  // Mobile sidebar visibility
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(true);

  // View mode state: 'both' (divided), 'list' (only list/sidebar), 'map' (only map)
  const [viewMode, setViewMode] = useState<'both' | 'list' | 'map'>('both');

  // Load from localStorage on mount, fallback to initial data
  useEffect(() => {
    try {
      const stored = localStorage.getItem('portal_contacts_map_data');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPeople(parsed);
          return;
        }
      }
    } catch (e) {
      console.error('Error loading data from localStorage:', e);
    }
    // Fallback
    setPeople(INITIAL_PEOPLE);
  }, []);

  // Sync to localStorage
  const savePeople = (updatedList: Person[]) => {
    setPeople(updatedList);
    try {
      localStorage.setItem('portal_contacts_map_data', JSON.stringify(updatedList));
    } catch (e) {
      console.error('Error saving data to localStorage:', e);
    }
  };

  // Select a person and auto-open/close panels
  const handleSelectPerson = (person: Person | null) => {
    setSelectedPerson(person);
    if (person) {
      setIsMobileSidebarOpen(true);
    }
  };

  // Add a new person
  const handleAddPerson = (newPersonData: Omit<Person, 'id'>) => {
    const newPerson: Person = {
      id: `person-${Date.now()}`,
      ...newPersonData,
    };
    const updatedList = [newPerson, ...people];
    savePeople(updatedList);
    setSelectedPerson(newPerson);

    // Toast/Alert
    triggerToast(`Contato ${newPerson.name} adicionado com sucesso!`);
  };

  // Update a person
  const handleUpdatePerson = (updatedPerson: Person) => {
    const updatedList = people.map((p) => (p.id === updatedPerson.id ? updatedPerson : p));
    savePeople(updatedList);
    setSelectedPerson(updatedPerson);

    triggerToast(`Cadastro de ${updatedPerson.name} atualizado!`);
  };

  // Delete a person
  const handleDeletePerson = (id: string) => {
    const updatedList = people.filter((p) => p.id !== id);
    savePeople(updatedList);

    triggerToast('Contato removido do mapa.');
  };

  // Import Backup
  const handleImportBackup = (importedList: Person[]) => {
    // Generate new unique IDs or clean up imported data
    const cleaned = importedList.map((p, idx) => ({
      ...p,
      id: p.id || `person-imported-${idx}-${Date.now()}`,
    }));
    savePeople(cleaned);
    setSelectedPerson(null);
  };

  // Location picking callback from MapComponent
  const handleLocationPicked = (lat: number, lng: number) => {
    setPickedLocation({ lat, lng });
    setHasNewPick(true);
  };

  // Reset database to initial PDF data
  const handleResetDatabase = () => {
    if (confirm('Deseja realmente redefinir o mapa para os contatos padrões do PDF? Quaisquer alterações manuais serão perdidas.')) {
      setPeople(INITIAL_PEOPLE);
      localStorage.setItem('portal_contacts_map_data', JSON.stringify(INITIAL_PEOPLE));
      setSelectedPerson(null);
      setIsPickingLocation(false);
      setPickedLocation(null);
      setHasNewPick(false);
      triggerToast('Banco de dados redefinido para os padrões do PDF.');
    }
  };

  // Helper function to trigger a temporary toast notification
  const triggerToast = (msg: string) => {
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-6 right-6 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl z-50 border border-slate-850 font-semibold text-xs flex items-center space-x-2.5 animate-none transition-all';
    toast.innerHTML = `
      <span class="w-2 h-2 bg-indigo-400 rounded-full"></span>
      <span>${msg}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  };

  // Calculate metrics for top bar summary
  const stats = {
    total: people.length,
    quintaPortal: people.filter((p) => p.group === 'Quinta do Portal').length,
    rincao: people.filter((p) => p.group === 'Rincão').length,
    salaoReino: people.filter((p) => p.group === 'Salão do Reino').length,
    naoDesignado: people.filter((p) => p.group === 'Não designado').length,
  };

  return (
    <div className="w-screen h-screen flex flex-col md:flex-row bg-slate-50 text-slate-800 overflow-hidden font-sans antialiased">
      
      {/* MOBILE HEADER & INTEGRATED VIEW SELECTOR */}
      <div className="md:hidden flex flex-col bg-white border-b border-slate-200 shadow-sm z-30 shrink-0">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-2">
            <Compass className="w-5 h-5 text-indigo-600" />
            <span className="font-bold text-sm tracking-tight text-slate-800">Mapa Quinta do Portal</span>
          </div>
          <div className="text-[10px] bg-slate-50 border border-slate-200/60 px-2.5 py-1 rounded-xl text-slate-500 font-bold">
            Total: {stats.total}
          </div>
        </div>
        
        {/* MOBILE SEGMENTED CONTROL TABS */}
        <div className="px-4 pb-3 flex gap-1">
          <button
            onClick={() => {
              setViewMode('list');
              setIsMobileSidebarOpen(true);
            }}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              viewMode === 'list'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-150'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200/40'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Lista</span>
          </button>
          <button
            onClick={() => {
              setViewMode('both');
              setIsMobileSidebarOpen(true);
            }}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              viewMode === 'both'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-150'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200/40'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Dividido</span>
          </button>
          <button
            onClick={() => {
              setViewMode('map');
              setIsMobileSidebarOpen(false);
            }}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              viewMode === 'map'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-150'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200/40'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Mapa</span>
          </button>
        </div>
      </div>

      {/* STATS FLOATING WIDGET (ONLY ON DESKTOP AND NOT IN LIST ONLY MODE) */}
      {viewMode !== 'list' && (
        <div className="hidden lg:flex absolute top-5 left-5 bg-white/90 backdrop-blur-md px-6 py-2.5 rounded-2xl shadow-xl shadow-slate-100/50 border border-slate-200/80 z-20 items-center space-x-6 text-xs font-bold text-slate-600">
          <div className="flex items-center space-x-1.5">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>Total: <strong className="text-slate-900 font-bold">{stats.total}</strong></span>
          </div>
          <div className="h-4 w-px bg-slate-200"></div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-blue-50"></span>
            <span>Quinta do Portal: <strong className="text-slate-900 font-bold">{stats.quintaPortal}</strong></span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-4 ring-amber-50"></span>
            <span>Rincão: <strong className="text-slate-900 font-bold">{stats.rincao}</strong></span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-50"></span>
            <span>Salão do Reino: <strong className="text-slate-900 font-bold">{stats.salaoReino}</strong></span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400 ring-4 ring-slate-100"></span>
            <span>Não designado: <strong className="text-slate-900 font-bold">{stats.naoDesignado}</strong></span>
          </div>
        </div>
      )}

      {/* VIEW SELECTOR (DESKTOP FLOATING PILL) */}
      <div className="hidden md:flex absolute top-5 right-5 bg-white/90 backdrop-blur-md p-1.5 rounded-2xl shadow-xl shadow-slate-100/50 border border-slate-200/80 z-20 items-center space-x-1 text-xs font-bold text-slate-600">
        <button
          onClick={() => setViewMode('list')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
            viewMode === 'list'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'hover:bg-slate-50 text-slate-700'
          }`}
        >
          <List className="w-4 h-4" />
          <span>Apenas Lista</span>
        </button>
        <button
          onClick={() => setViewMode('both')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
            viewMode === 'both'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'hover:bg-slate-50 text-slate-700'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Dividido</span>
        </button>
        <button
          onClick={() => setViewMode('map')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
            viewMode === 'map'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'hover:bg-slate-50 text-slate-700'
          }`}
        >
          <Map className="w-4 h-4" />
          <span>Apenas Mapa</span>
        </button>
      </div>

      {/* SIDEBAR */}
      <div className={`${
        viewMode === 'list'
          ? 'flex w-full h-full'
          : viewMode === 'map'
          ? 'hidden'
          : `${isMobileSidebarOpen ? 'flex' : 'hidden'} md:flex w-full md:w-auto h-[50%] md:h-full`
      } shrink-0 z-20 border-b md:border-b-0 md:border-r border-slate-200`}>
        <Sidebar
          people={people}
          selectedPerson={selectedPerson}
          onSelectPerson={handleSelectPerson}
          onAddPerson={handleAddPerson}
          onUpdatePerson={handleUpdatePerson}
          onDeletePerson={handleDeletePerson}
          onImportBackup={handleImportBackup}
          isPickingLocation={isPickingLocation}
          setIsPickingLocation={setIsPickingLocation}
          pickedLocation={pickedLocation}
          setPickedLocation={setPickedLocation}
          onResetDatabase={handleResetDatabase}
          hasNewPick={hasNewPick}
          setHasNewPick={setHasNewPick}
          viewMode={viewMode}
          setViewMode={setViewMode}
        />
      </div>

      {/* MAP VIEWPORT */}
      <div className={`${
        viewMode === 'list'
          ? 'hidden'
          : viewMode === 'map'
          ? 'flex-1 h-full w-full'
          : `${isMobileSidebarOpen ? 'h-[50%]' : 'h-full'} flex-1 md:h-full`
      } relative flex flex-col z-10`}>
        <MapComponent
          people={people}
          selectedPerson={selectedPerson}
          onSelectPerson={handleSelectPerson}
          isPickingLocation={isPickingLocation}
          onLocationPicked={handleLocationPicked}
          pickingAddress={selectedPerson ? selectedPerson.address : ''}
        />
      </div>

    </div>
  );
}
