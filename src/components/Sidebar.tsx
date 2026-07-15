import { useState, useMemo, useEffect, FormEvent, ChangeEvent } from 'react';
import { 
  Search, 
  MapPin, 
  Phone, 
  Mail, 
  UserPlus, 
  Trash2, 
  Edit3, 
  Users, 
  ChevronLeft, 
  Check, 
  Map, 
  Download, 
  Upload, 
  X,
  AlertTriangle,
  Compass
} from 'lucide-react';
import { Person, GroupType } from '../types';

interface SidebarProps {
  people: Person[];
  selectedPerson: Person | null;
  onSelectPerson: (person: Person | null) => void;
  onAddPerson: (person: Omit<Person, 'id'>) => void;
  onUpdatePerson: (person: Person) => void;
  onDeletePerson: (id: string) => void;
  onImportBackup: (data: Person[]) => void;
  isPickingLocation: boolean;
  setIsPickingLocation: (val: boolean) => void;
  pickedLocation: { lat: number; lng: number } | null;
  setPickedLocation: (val: { lat: number; lng: number } | null) => void;
  onResetDatabase: () => void;
  hasNewPick: boolean;
  setHasNewPick: (val: boolean) => void;
  viewMode?: 'both' | 'list' | 'map';
  setViewMode?: (mode: 'both' | 'list' | 'map') => void;
}

export default function Sidebar({
  people,
  selectedPerson,
  onSelectPerson,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
  onImportBackup,
  isPickingLocation,
  setIsPickingLocation,
  pickedLocation,
  setPickedLocation,
  onResetDatabase,
  hasNewPick,
  setHasNewPick,
  viewMode = 'both',
  setViewMode,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<GroupType>('Todos');
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [geocodingLoading, setGeocodingLoading] = useState(false);
  const [geocodingError, setGeocodingError] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formGroup, setFormGroup] = useState('Quinta do Portal');
  const [formFamily, setFormFamily] = useState('');

  // Auto-geocoding state
  const [isGeocodingAll, setIsGeocodingAll] = useState(false);
  const [geocodingProgress, setGeocodingProgress] = useState({ current: 0, total: 0, name: '' });

  // Automatically reverse-geocode and update form address or person when a new location is picked on the map
  useEffect(() => {
    if (!pickedLocation || !isPickingLocation || !hasNewPick) return;

    const performReverseGeocode = async () => {
      setGeocodingLoading(true);
      setGeocodingError(null);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${pickedLocation.lat}&lon=${pickedLocation.lng}&format=json`
        );
        if (response.ok) {
          const data = await response.json();
          if (data && data.display_name) {
            let cleanAddress = data.display_name;
            const addr = data.address;
            if (addr) {
              const road = addr.road || addr.suburb || '';
              const houseNumber = addr.house_number || '';
              const neighbourhood = addr.neighbourhood || addr.suburb || 'Lomba do Pinheiro';
              const city = addr.city || addr.town || 'Porto Alegre';
              const state = addr.state || 'RS';
              
              if (road) {
                cleanAddress = `${road}${houseNumber ? `, ${houseNumber}` : ''} - ${neighbourhood}, ${city}, ${state}`;
              }
            }

            if (isAdding || isEditing) {
              setFormAddress(cleanAddress);
            } else if (selectedPerson) {
              onUpdatePerson({
                ...selectedPerson,
                address: cleanAddress,
                lat: pickedLocation.lat,
                lng: pickedLocation.lng,
              });
              setIsPickingLocation(false);
            }
            setHasNewPick(false); // Reset new pick flag
          }
        }
      } catch (err) {
        console.error('Error reverse geocoding:', err);
      } finally {
        setGeocodingLoading(false);
      }
    };

    performReverseGeocode();
  }, [pickedLocation, isPickingLocation, hasNewPick, isAdding, isEditing, selectedPerson, onUpdatePerson, setIsPickingLocation, setHasNewPick]);

  // Handle auto geocoding all contacts
  const handleAutoGeocodeAll = async () => {
    if (isGeocodingAll) return;
    if (!confirm('Esta ação irá buscar a localização exata de cada contato no mapa através do serviço de satélite do OpenStreetMap. O processo leva cerca de 1 a 2 segundos por contato devido a limites de segurança. Deseja iniciar?')) {
      return;
    }

    setIsGeocodingAll(true);
    setGeocodingProgress({ current: 0, total: people.length, name: '' });

    const updatedPeople = [...people];

    for (let i = 0; i < updatedPeople.length; i++) {
      const person = updatedPeople[i];
      setGeocodingProgress({ current: i + 1, total: people.length, name: person.name });

      // Only geocode if they have a real address text (i.e. not just the general neighborhood)
      const isAproximado = person.address.toLowerCase() === 'lomba do pinheiro, porto alegre, rs' || 
                           person.address.toLowerCase() === 'lomba do pinheiro' ||
                           person.address.toLowerCase() === 'belém velho, porto alegre, rs';

      if (!isAproximado) {
        let searchQuery = person.address;
        if (!searchQuery.toLowerCase().includes('porto alegre')) {
          searchQuery += ', Porto Alegre, RS, Brasil';
        }

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=1`
          );
          if (response.ok) {
            const data = await response.json();
            if (data && data.length > 0) {
              const lat = parseFloat(data[0].lat);
              const lng = parseFloat(data[0].lon);
              
              updatedPeople[i] = {
                ...person,
                lat,
                lng,
              };
            }
          }
        } catch (e) {
          console.error(`Error geocoding ${person.name}:`, e);
        }

        // Wait 1.1 seconds to comply with Nominatim policy
        await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    }

    // Save
    onImportBackup(updatedPeople);
    setIsGeocodingAll(false);
    alert('Mapeamento concluído com sucesso! Os endereços agora estão calibrados de forma exata no satélite.');
  };

  // Filtered people
  const filteredPeople = useMemo(() => {
    return people.filter((person) => {
      const matchesSearch = person.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (person.family && person.family.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesGroup = selectedGroup === 'Todos' || person.group === selectedGroup;
      
      return matchesSearch && matchesGroup;
    });
  }, [people, searchQuery, selectedGroup]);

  // Group counts
  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {
      'Todos': people.length,
      'Quinta do Portal': 0,
      'Rincão': 0,
      'Salão do Reino': 0,
      'Não designado': 0,
    };
    people.forEach((p) => {
      if (counts[p.group] !== undefined) {
        counts[p.group]++;
      }
    });
    return counts;
  }, [people]);

  // Handle Edit click
  const startEdit = (person: Person) => {
    setFormName(person.name);
    setFormAddress(person.address);
    setFormPhone(person.phone);
    setFormEmail(person.email || '');
    setFormGroup(person.group);
    setFormFamily(person.family || '');
    setPickedLocation({ lat: person.lat, lng: person.lng });
    setHasNewPick(false);
    setIsEditing(true);
    setGeocodingError(null);
  };

  // Handle Add click
  const startAdd = () => {
    setFormName('');
    setFormAddress('');
    setFormPhone('');
    setFormEmail('');
    setFormGroup('Quinta do Portal');
    setFormFamily('');
    setPickedLocation(null);
    setHasNewPick(false);
    setIsAdding(true);
    setIsPickingLocation(false);
    setGeocodingError(null);
  };

  // Cancel form
  const cancelForm = () => {
    setIsAdding(false);
    setIsEditing(false);
    setIsPickingLocation(false);
    setPickedLocation(null);
    setHasNewPick(false);
    setGeocodingError(null);
  };

  // Search geocode via Nominatim OSM
  const handleGeocode = async (addressStr: string) => {
    if (!addressStr.trim()) {
      setGeocodingError('Por favor, digite um endereço para buscar.');
      return;
    }

    setGeocodingLoading(true);
    setGeocodingError(null);

    try {
      // Append Porto Alegre, RS, Brasil to query for local accuracy
      let fullQuery = addressStr;
      if (!addressStr.toLowerCase().includes('porto alegre')) {
        fullQuery += ', Porto Alegre, RS, Brasil';
      }

      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(fullQuery)}&format=json&limit=1`
      );

      if (!response.ok) {
        throw new Error('Erro na rede ao conectar com o serviço de mapa.');
      }

      const data = await response.json();

      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        setPickedLocation({ lat, lng });
        setGeocodingError(null);
        // Toast style alert
        const alertBox = document.createElement('div');
        alertBox.className = 'fixed bottom-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-lg shadow-lg z-50 transition-opacity duration-500 text-sm';
        alertBox.textContent = 'Endereço localizado com sucesso!';
        document.body.appendChild(alertBox);
        setTimeout(() => {
          alertBox.style.opacity = '0';
          setTimeout(() => alertBox.remove(), 500);
        }, 2000);
      } else {
        setGeocodingError('Endereço não encontrado no mapa. Você pode clicar diretamente no mapa para definir o local.');
      }
    } catch (err: any) {
      console.error(err);
      setGeocodingError('Erro ao geododificar o endereço. Tente selecionar o local manualmente no mapa.');
    } finally {
      setGeocodingLoading(false);
    }
  };

  // Submit Add or Edit
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    // Default to central Porto Alegre if no coordinate picked
    const coords = pickedLocation || { lat: -30.0983, lng: -51.1275 };
    const firstName = formName.trim().split(' ')[0];

    if (isAdding) {
      onAddPerson({
        name: formName.trim(),
        firstName,
        address: formAddress.trim() || 'Lomba do Pinheiro, Porto Alegre, RS',
        phone: formPhone.trim() || 'Sem telefone',
        email: formEmail.trim() || undefined,
        group: formGroup,
        family: formFamily.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
      });
      setIsAdding(false);
    } else if (isEditing && selectedPerson) {
      onUpdatePerson({
        id: selectedPerson.id,
        name: formName.trim(),
        firstName,
        address: formAddress.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim() || undefined,
        group: formGroup,
        family: formFamily.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
      });
      setIsEditing(false);
    }

    setIsPickingLocation(false);
    setPickedLocation(null);
  };

  // Delete handler
  const handleDelete = (id: string) => {
    if (confirm('Tem certeza de que deseja remover esta pessoa do mapa?')) {
      onDeletePerson(id);
      onSelectPerson(null);
    }
  };

  // Export as JSON
  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(people, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `mapa_contatos_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import JSON file
  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].name && parsed[0].address) {
            onImportBackup(parsed);
            alert(`Sucesso! ${parsed.length} contatos importados.`);
          } else {
            alert('Formato de arquivo inválido. Certifique-se de carregar um arquivo JSON de backup válido.');
          }
        } catch (error) {
          alert('Erro ao analisar arquivo. Certifique-se de que é um arquivo JSON válido.');
        }
      };
    }
  };

  const getGroupBadgeColor = (group: string) => {
    switch (group) {
      case 'Quinta do Portal':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Rincão':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Salão do Reino':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Não designado':
        return 'bg-slate-100 text-slate-800 border-slate-200';
      default:
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    }
  };

  return (
    <div id="sidebar-container" className={`w-full ${viewMode === 'list' ? 'md:w-full' : 'md:w-[420px]'} h-full flex flex-col bg-white border-r border-slate-200 shadow-xl z-20 overflow-hidden`}>
      
      {/* HEADER */}
      <div className="p-6 border-b border-slate-100 bg-white flex flex-col gap-1 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Compass className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl font-bold tracking-tight text-slate-800">Portal de Contatos</h1>
          </div>
          {!isAdding && !isEditing && (
            <button
              onClick={startAdd}
              className="flex items-center space-x-1.5 bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-lg shadow-slate-100 active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Novo</span>
            </button>
          )}
        </div>
        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">
          Quinta do Portal • Porto Alegre, RS
        </p>
      </div>

      {/* RENDER FORMS OR MAIN CONTENT */}
      {isAdding || isEditing ? (
        /* ADD OR EDIT FORM */
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-bold text-slate-800 text-base flex items-center space-x-2">
              <Edit3 className="w-5 h-5 text-indigo-600" />
              <span>{isAdding ? 'Cadastrar Novo Contato' : 'Editar Dados'}</span>
            </h2>
            <button 
              type="button" 
              onClick={cancelForm}
              className="text-slate-400 hover:text-slate-600 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Nome Completo *</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Gilson Adelar"
                className="w-full text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Telefone / Celular</label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Ex: 51 99209-7948"
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Grupo de Associação</label>
                <select
                  value={formGroup}
                  onChange={(e) => setFormGroup(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                >
                  <option value="Quinta do Portal">Quinta do Portal</option>
                  <option value="Rincão">Rincão</option>
                  <option value="Salão do Reino">Salão do Reino</option>
                  <option value="Não designado">Não designado</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">E-mail (Opcional)</label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="Ex: mararoseli66@gmail.com"
                className="w-full text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Endereço Completo</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Rua, número, bairro - Porto Alegre, RS"
                  className="flex-1 text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => handleGeocode(formAddress)}
                  disabled={geocodingLoading}
                  className="bg-slate-900 hover:bg-indigo-600 text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition duration-150 disabled:bg-slate-300 active:scale-95 cursor-pointer"
                >
                  {geocodingLoading ? 'Buscando...' : 'Localizar'}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                Dica: Clique em "Localizar" para colocar o alfinete de forma automática no endereço digitado.
              </p>
            </div>

            {/* MANUAL POSITIONING SECTION */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                  <Map className="w-4 h-4 text-indigo-600" />
                  <span>Posicionamento no Mapa</span>
                </span>
                {pickedLocation ? (
                  <span className="text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-150 flex items-center space-x-1">
                    <Check className="w-3 h-3" />
                    <span>Definido</span>
                  </span>
                ) : (
                  <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                    Não definido
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Se o endereço for aproximado (ex: becos ou cooperativas), você pode ativar a seleção manual e clicar diretamente na rua correta do mapa.
              </p>
              
              <button
                type="button"
                onClick={() => setIsPickingLocation(!isPickingLocation)}
                className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                  isPickingLocation 
                    ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200' 
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100/70'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>{isPickingLocation ? 'Cancelar Seleção Manual' : 'Selecionar Manualmente no Mapa'}</span>
              </button>

              {pickedLocation && (
                <div className="text-[10px] text-slate-400 font-mono text-center">
                  Lat: {pickedLocation.lat.toFixed(5)} | Lng: {pickedLocation.lng.toFixed(5)}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Informações de Família (Opcional)</label>
              <textarea
                value={formFamily}
                onChange={(e) => setFormFamily(e.target.value)}
                placeholder="Ex: Esposa, filhos ou contatos associados listados no PDF"
                rows={2}
                className="w-full text-sm px-3.5 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
              />
            </div>

            {geocodingError && (
              <div className="p-3 bg-red-50 text-red-800 text-xs rounded-xl border border-red-100 flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{geocodingError}</span>
              </div>
            )}
          </div>

          {/* FORM ACTIONS */}
          <div className="flex space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={cancelForm}
              className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-lg shadow-indigo-100 transition active:scale-95"
            >
              Salvar Contato
            </button>
          </div>
        </form>
      ) : selectedPerson ? (
        /* DETAIL VIEW OF SELECTED PERSON */
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/20">
          <div className="flex items-center space-x-2 pb-2">
            <button
              onClick={() => onSelectPerson(null)}
              className="p-1.5 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition shadow-sm cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-xs font-semibold text-slate-500">Voltar para a lista</span>
          </div>

          <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200/75 shadow-lg shadow-slate-100/30">
            <div className="flex justify-between items-start gap-4">
              <div>
                <span className={`inline-block px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase border rounded-full ${getGroupBadgeColor(selectedPerson.group)}`}>
                  {selectedPerson.group}
                </span>
                <h2 className="text-2xl font-bold text-slate-800 mt-2.5 leading-tight">{selectedPerson.name}</h2>
              </div>
              <div className="flex space-x-1.5 shrink-0 mt-1">
                <button
                  onClick={() => startEdit(selectedPerson)}
                  title="Editar dados"
                  className="p-2.5 text-indigo-600 hover:text-white hover:bg-indigo-600 bg-indigo-50/70 rounded-xl transition-all shadow-sm cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(selectedPerson.id)}
                  title="Excluir contato"
                  className="p-2.5 text-red-600 hover:text-white hover:bg-red-600 bg-red-50/70 rounded-xl transition-all shadow-sm cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 pt-3 text-slate-700 border-t border-slate-100">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
                  <MapPin className="w-4 h-4 text-indigo-600" />
                </div>
                <div>
                  <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">Endereço</p>
                  <p className="font-semibold text-slate-800 text-sm mt-1 leading-relaxed">{selectedPerson.address}</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
                  <Phone className="w-4 h-4 text-indigo-600" />
                </div>
                <div>
                  <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">Celular / Telefone</p>
                  {selectedPerson.phone && selectedPerson.phone !== 'Sem telefone cadastrado' ? (
                    <a
                      href={`tel:${selectedPerson.phone.replace(/\D/g, '')}`}
                      className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline text-sm mt-1 block"
                    >
                      {selectedPerson.phone}
                    </a>
                  ) : (
                    <p className="text-sm text-slate-400 italic mt-1">Nenhum cadastrado</p>
                  )}
                </div>
              </div>

              {selectedPerson.email && (
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
                    <Mail className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">E-mail</p>
                    <a
                      href={`mailto:${selectedPerson.email}`}
                      className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline text-sm mt-1 block"
                    >
                      {selectedPerson.email}
                    </a>
                  </div>
                </div>
              )}

              {selectedPerson.family && (
                <div className="flex items-start space-x-3 pt-3 border-t border-slate-100">
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
                    <Users className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">Família / Associação</p>
                    <p className="text-slate-600 text-xs mt-1 whitespace-pre-line leading-relaxed">{selectedPerson.family}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* View on Map Button when in List-only mode */}
          {viewMode === 'list' && setViewMode && (
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center space-x-2 transition duration-150 shadow-lg shadow-indigo-100/50 cursor-pointer"
            >
              <Compass className="w-4 h-4 animate-bounce" />
              <span>Ver este Contato no Mapa</span>
            </button>
          )}

          {/* Quick Adjust Location Widget */}
          <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900 flex items-center space-x-1.5">
                <Map className="w-4 h-4 text-indigo-600" />
                <span>Ajustar Localização no Mapa</span>
              </span>
              {isPickingLocation && (
                <span className="text-[10px] text-indigo-700 font-bold bg-indigo-100 px-2 py-0.5 rounded-md border border-indigo-200 animate-pulse">
                  Modo Ativo
                </span>
              )}
            </div>
            <p className="text-[11px] text-indigo-700 leading-relaxed">
              Você pode reposicionar este contato clicando no botão abaixo e em seguida clicando no ponto exato do mapa. O endereço será atualizado automaticamente por satélite!
            </p>
            <button
              type="button"
              onClick={() => {
                if (isPickingLocation) {
                  setIsPickingLocation(false);
                } else {
                  setPickedLocation({ lat: selectedPerson.lat, lng: selectedPerson.lng });
                  setHasNewPick(false);
                  setIsPickingLocation(true);
                }
              }}
              className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                isPickingLocation
                  ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 shadow-sm'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-100/40'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>{isPickingLocation ? 'Cancelar Reposicionamento' : 'Reposicionar no Mapa'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* MAIN CONTACT LIST & SEARCH */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* SEARCH & FILTERS */}
          <div className="p-5 border-b border-slate-100 space-y-4 bg-slate-50/50 shrink-0">
            {/* SEARCH INPUT */}
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar por nome, endereço ou família..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-16 py-2.5 border border-slate-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
              />
              <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-xs text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 transition rounded-lg px-2 py-0.5 cursor-pointer"
                >
                  limpar
                </button>
              )}
            </div>

            {/* FILTER TABS */}
            <div className="flex overflow-x-auto gap-2 pb-1 scrollbar-none">
              {['Todos', 'Quinta do Portal', 'Rincão', 'Salão do Reino', 'Não designado'].map((group) => {
                const isSelected = selectedGroup === group;
                return (
                  <button
                    key={group}
                    onClick={() => setSelectedGroup(group as GroupType)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl border whitespace-nowrap transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md shadow-slate-100'
                        : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <span>{group}</span>
                    <span className="ml-1 text-[10px] opacity-75">
                      ({groupCounts[group] !== undefined ? groupCounts[group] : 0})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* AUTO-GEOCODING TOOL BANNER */}
          {isGeocodingAll ? (
            <div className="p-4 mx-5 mt-4 mb-2 bg-indigo-50 border border-indigo-150 rounded-2xl flex flex-col gap-2.5 shrink-0 animate-pulse">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
                <span className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-ping"></span>
                  <span>Mapeando endereço via satélite...</span>
                </span>
                <span>{geocodingProgress.current}/{geocodingProgress.total}</span>
              </div>
              <p className="text-[11px] text-indigo-700 truncate font-semibold">
                Buscando: <strong className="text-indigo-900">{geocodingProgress.name}</strong>
              </p>
              <div className="w-full bg-indigo-200/60 h-2 rounded-full overflow-hidden border border-indigo-100">
                <div 
                  className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${(geocodingProgress.current / geocodingProgress.total) * 100}%` }}
                ></div>
              </div>
            </div>
          ) : (
            <div className="mx-5 mt-4 mb-2 p-3.5 bg-gradient-to-tr from-indigo-50/60 to-slate-50/30 rounded-2xl border border-indigo-100/50 flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-950 flex items-center space-x-1.5">
                  <Compass className="w-4 h-4 text-indigo-600 animate-spin-slow" />
                  <span>Mapeador Inteligente</span>
                </span>
                <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md uppercase tracking-wider">OSM</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                Deseja calibrar a geolocalização exata de todos os endereços do PDF de forma automática através do satélite?
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAutoGeocodeAll}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 rounded-xl text-xs transition duration-150 shadow-sm shadow-indigo-100 cursor-pointer text-center"
                >
                  Mapear via Satélite
                </button>
                <button
                  type="button"
                  onClick={onResetDatabase}
                  className="bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-500 hover:text-red-600 font-bold px-2.5 py-1.5 rounded-xl text-xs transition duration-150 shadow-sm cursor-pointer"
                  title="Resetar banco de dados para o padrão do PDF"
                >
                  Resetar PDF
                </button>
              </div>
            </div>
          )}

          {/* LIST OF CONTACTS */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/30">
            {filteredPeople.length > 0 ? (
              filteredPeople.map((person) => {
                const isSelected = selectedPerson?.id === person.id;
                return (
                  <div
                    key={person.id}
                    onClick={() => onSelectPerson(person)}
                    className={`p-4 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col space-y-2.5 ${
                      isSelected 
                        ? 'bg-indigo-50/60 border-indigo-200 shadow-md shadow-indigo-50/30' 
                        : 'bg-white hover:bg-slate-50 border-slate-200/70 shadow-sm shadow-slate-100/40'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-center space-x-2">
                        <span className={`font-bold text-sm leading-tight ${isSelected ? 'text-indigo-950' : 'text-slate-800'}`}>
                          {person.name}
                        </span>
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded ${isSelected ? 'text-indigo-900 bg-indigo-100/80' : 'text-slate-600 bg-slate-100'}`}>
                          {person.firstName}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border shrink-0 ${getGroupBadgeColor(person.group)}`}>
                        {person.group}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5 text-xs text-slate-500">
                      <MapPin className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-500' : 'text-slate-400'} shrink-0`} />
                      <span className="truncate leading-none" title={person.address}>
                        {person.address}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-slate-100/70 text-slate-400">
                      {person.phone && person.phone !== 'Sem telefone cadastrado' ? (
                        <span className="flex items-center space-x-1 text-slate-600 font-medium">
                          <Phone className="w-2.5 h-2.5 text-indigo-500" />
                          <span>{person.phone}</span>
                        </span>
                      ) : (
                        <span className="italic text-slate-400">Sem telefone</span>
                      )}

                      {person.family && (
                        <span className="truncate max-w-[180px] text-slate-500 font-medium">
                          Família: {person.family}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhum contato encontrado para esta busca ou grupo.
              </div>
            )}
          </div>

          {/* BACKUP / DATABASE IMPORT EXPORT UTILS */}
          <div className="p-4 border-t border-slate-150 bg-white flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span className="font-bold text-slate-600">Backup de Dados:</span>
            <div className="flex space-x-2">
              <button
                onClick={handleExport}
                className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold px-2.5 py-1.5 rounded-xl transition shadow-sm cursor-pointer"
                title="Exportar todos os dados para JSON"
              >
                <Download className="w-3.5 h-3.5 text-indigo-600" />
                <span>Exportar</span>
              </button>

              <label className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold px-2.5 py-1.5 rounded-xl transition shadow-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>Importar</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImport}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
