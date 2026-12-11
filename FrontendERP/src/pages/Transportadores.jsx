import { useState, useEffect } from 'react';
import { CarFront, ChevronRight, Search, Plus, Loader2, Edit, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AnimatedPage from './AnimatedPage';
import EntityDetailsModal from '../components/EntityDetailsModal';
import { transportadoresService } from '../services/transportadoresService';
import { veiculosService } from '../services/veiculosService';
import { confirmAction } from '../components/feedback';

export default function Transportadores() {
  const navigate = useNavigate();
  const [transportadores, setTransportadores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedTransp, setSelectedTransp] = useState(null);
  const [transportadorVehicles, setTransportadorVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [vehiclesError, setVehiclesError] = useState('');

  useEffect(() => {
    // Initial request only; the loader is also reused after mutations.
    // eslint-disable-next-line react-hooks/immutability
    fetchTransportadores();
  }, []);

  useEffect(() => {
    if (!selectedTransp) return undefined;

    let isActive = true;
    const loadVehicles = async () => {
      setLoadingVehicles(true);
      setVehiclesError('');
      setTransportadorVehicles([]);

      try {
        const vehicles = await veiculosService.getVeiculosByTransportador(
          localStorage.getItem('token'),
          selectedTransp.codTransp
        );
        if (isActive) setTransportadorVehicles(vehicles || []);
      } catch (error) {
        console.error('Erro ao carregar veículos do transportador:', error);
        if (isActive) setVehiclesError('Não foi possível carregar os veículos deste transportador.');
      } finally {
        if (isActive) setLoadingVehicles(false);
      }
    };

    loadVehicles();
    return () => { isActive = false; };
  }, [selectedTransp]);

  const fetchTransportadores = async () => {
    try {
      setLoading(true);
      const data = await transportadoresService.getTransportadores();
      setTransportadores(data || []);
    } catch (error) {
      console.error("Erro ao carregar transportadores:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (await confirmAction("Tem certeza que deseja excluir este transportador?")) {
      try {
        await transportadoresService.deleteTransportador(id);
        setTransportadores((current) => current.filter((transportador) => transportador.codTransp !== id));
      } catch (error) {
        console.error("Erro ao excluir transportador:", error);
        alert("Erro ao excluir transportador.");
      }
    }
  };
  const filtered = transportadores.filter(t =>
    t.transportador?.toLowerCase().includes(searchTerm.toLowerCase()) 
  );

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] pt-24 pb-12 px-2 sm:px-4 text-gray-800 font-sans">
        <div className="w-full">
          
          <div className="mb-8 flex justify-end">
            <div className="flex gap-2">
              <Link to="/Transportadores/novo" className="flex items-center gap-2 bg-black text-white px-5 py-2.5 text-sm rounded hover:bg-gray-800 transition-colors shadow-sm">
                <Plus size={16} />
                Novo Transportador
              </Link>
            </div>
          </div>

          <div className="mb-6 relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              required
              type="text"
              placeholder="Buscar por razão social ou CNPJ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-all shadow-sm "
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
            {loading ? (
              <div className="flex justify-center items-center py-20">
                <Loader2 className="animate-spin text-gray-400" size={24} />
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-max">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider w-24">Cód</th>
                    <th className="py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">Transportador</th>
                    <th className="py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">Nome Fantasia</th>
                    <th className="py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">Ativo</th>
                    <th className="py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider w-24">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-16 text-center text-sm text-gray-500">
                        Nenhum transportador encontrado.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(f => (
                      <tr key={f.codTransp} onClick={() => setSelectedTransp(f)} className="hover:bg-gray-50/50 transition-colors group cursor-pointer">
                        <td className="py-4 px-6 text-[13px] text-gray-400 font-mono">
                          #{f.codTransp}
                        </td>
                        <td className="py-4 px-6 text-[13px] text-gray-800 font-medium whitespace-nowrap">
                          {f.transportador}
                        </td>
                        <td className="py-4 px-6 text-[13px] text-gray-800 font-medium whitespace-nowrap">
                          {f.apelido_NomeFantasia}
                        </td>
                        <td className="py-4 px-6 text-[13px] text-center">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            f.ativo ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
                          }`}>
                            {f.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-[13px] whitespace-nowrap">
                          <div className="flex gap-2">
                            <Link to={`/Transportadores/editar/${f.codTransp}`} onClick={(event) => event.stopPropagation()} className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors">
                              <Edit size={16} />
                            </Link>
                            <button onClick={(event) => { event.stopPropagation(); handleDelete(f.codTransp); }} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

        </div>
      </div>
      {selectedTransp && (
        <EntityDetailsModal
          title={selectedTransp.transportador}
          subtitle="Detalhes do transportador"
          onClose={() => setSelectedTransp(null)}
          onEdit={() => navigate(`/Transportadores/editar/${selectedTransp.codTransp}`)}
          fields={[
            { label: 'Código', value: `#${selectedTransp.codTransp?.toString().padStart(4, '0')}` },
            { label: 'Nome fantasia', value: selectedTransp.apelido_NomeFantasia },
            { label: 'Status', value: selectedTransp.ativo ? 'Ativo' : 'Inativo' },
            { label: 'Inscrição estadual', value: selectedTransp.inscEstTransp },
            { label: 'Telefone', value: selectedTransp.fone },
            { label: 'E-mail', value: selectedTransp.email },
            { label: 'Site', value: selectedTransp.site, fullWidth: true },
            { label: 'Endereço', value: selectedTransp.ender, fullWidth: true },
            { label: 'Número', value: selectedTransp.numero },
            { label: 'Complemento', value: selectedTransp.complemento },
            { label: 'Bairro', value: selectedTransp.bairro },
            { label: 'CEP', value: selectedTransp.cep },
            { label: 'Cidade', value: selectedTransp.cidade?.cidade },
            { label: 'Cadastrado por', value: selectedTransp.usuario?.usuario },
            { label: 'Cadastrado em', value: selectedTransp.criado_em ? new Date(selectedTransp.criado_em).toLocaleDateString('pt-BR') : null, fullWidth: true },
          ]}
          tabs={[
            {
              id: 'vehicles',
              label: 'Veículos',
              count: loadingVehicles ? '…' : transportadorVehicles.length,
              content: (
                <div>
                  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-ink-black">Veículos vinculados</h3>
                      <p className="mt-0.5 text-sm text-stone-gray">Frota cadastrada para este transportador.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/veiculos/novo?transportador=${selectedTransp.codTransp}`)}
                      className="flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink-black px-4 py-2.5 text-sm font-semibold text-white hover:bg-fresh-grass hover:text-ink-black"
                    >
                      <Plus size={16} /> Adicionar veículo
                    </button>
                  </div>

                  {loadingVehicles ? (
                    <div className="flex items-center justify-center gap-3 rounded-[24px] bg-cream-paper py-14 text-sm text-stone-gray">
                      <Loader2 size={20} className="animate-spin" /> Carregando veículos...
                    </div>
                  ) : vehiclesError ? (
                    <div className="rounded-[24px] bg-red-50 px-5 py-8 text-center text-sm text-red-600">{vehiclesError}</div>
                  ) : transportadorVehicles.length === 0 ? (
                    <div className="flex flex-col items-center rounded-[24px] bg-cream-paper px-6 py-12 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-stone-gray">
                        <CarFront size={22} />
                      </div>
                      <p className="mt-4 font-semibold text-ink-black">Nenhum veículo cadastrado</p>
                      <p className="mt-1 max-w-sm text-sm text-stone-gray">Adicione o primeiro veículo à frota deste transportador.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {transportadorVehicles.map((vehicle) => (
                        <button
                          key={vehicle.codVeiculo}
                          type="button"
                          onClick={() => navigate(`/veiculos/editar/${vehicle.codVeiculo}`)}
                          className="group flex w-full items-center gap-4 rounded-[22px] border border-hairline-mist bg-white p-4 text-left transition-colors hover:border-fresh-grass"
                        >
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream-paper text-ink-black group-hover:bg-fresh-grass">
                            <CarFront size={20} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink-black">
                              {vehicle.placaMercosul || vehicle.placaVeiculo || `Veículo #${vehicle.codVeiculo}`}
                            </span>
                            <span className="mt-1 block truncate text-xs text-stone-gray">
                              {vehicle.modelo?.modelo || (vehicle.codModelo ? `Modelo #${vehicle.codModelo}` : 'Modelo não informado')}
                              {vehicle.chassi ? ` • Chassi ${vehicle.chassi}` : ''}
                            </span>
                          </span>
                          <ChevronRight size={18} className="shrink-0 text-stone-gray transition-transform group-hover:translate-x-0.5 group-hover:text-ink-black" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
    </AnimatedPage>
  );
}
