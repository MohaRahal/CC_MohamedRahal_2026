import { useEffect, useState } from 'react';
import { Car, Edit2, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AnimatedPage from './AnimatedPage';
import EntityDetailsModal from '../components/EntityDetailsModal';
import Toast from '../components/Toast';
import { confirmAction } from '../components/feedback';
import { veiculosService } from '../services/veiculosService';

const displayPlate = (veiculo) => veiculo.placaMercosul || veiculo.placaVeiculo || 'Sem placa';

export default function Veiculos() {
  const navigate = useNavigate();
  const [veiculos, setVeiculos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [selectedVeiculo, setSelectedVeiculo] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let isActive = true;
    const loadVeiculos = async () => {
      try {
        const data = await veiculosService.getVeiculos(localStorage.getItem('token'));
        if (isActive) setVeiculos(data || []);
      } catch (error) {
        console.error('Erro ao carregar veículos:', error);
        if (isActive) setToast({ type: 'error', message: error.message });
      } finally {
        if (isActive) setLoading(false);
      }
    };
    loadVeiculos();
    return () => { isActive = false; };
  }, []);

  const handleDelete = async (veiculo) => {
    const confirmed = await confirmAction(
      `Tem certeza que deseja excluir o veículo “${displayPlate(veiculo)}”?`,
      { title: 'Excluir veículo', confirmLabel: 'Sim, excluir' },
    );
    if (!confirmed) return;

    try {
      setDeletingId(veiculo.codVeiculo);
      await veiculosService.deleteVeiculo(localStorage.getItem('token'), veiculo.codVeiculo);
      setVeiculos((current) => current.filter((item) => item.codVeiculo !== veiculo.codVeiculo));
      if (selectedVeiculo?.codVeiculo === veiculo.codVeiculo) setSelectedVeiculo(null);
      setToast({ type: 'success', message: 'Veículo excluído com sucesso.' });
    } catch (error) {
      console.error('Erro ao excluir veículo:', error);
      setToast({ type: 'error', message: error.message });
    } finally {
      setDeletingId(null);
    }
  };

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('pt-BR');
  const filteredVeiculos = veiculos.filter((veiculo) => [
    veiculo.placaVeiculo,
    veiculo.placaMercosul,
    veiculo.modelo?.modelo,
    veiculo.transportador?.transportador,
  ].some((value) => (value || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch)));

  const formatDate = (value) => value
    ? new Date(value).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
    : 'Não informado';

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] px-2 pb-12 pt-24 font-sans text-gray-800 sm:px-4">
        <div className="w-full">
          <div className="mb-8 flex justify-end">
            <Link
              to="/Veiculos/novo"
              className="flex items-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white shadow-md transition-all hover:scale-105 hover:bg-carbon"
            >
              <Plus size={16} /> Novo Veículo
            </Link>
          </div>

          <div className="relative mb-6">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              placeholder="Buscar por placa, modelo ou transportador..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm transition-all focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="animate-spin text-gray-400" size={24} />
              </div>
            ) : (
              <table className="w-full min-w-max border-collapse text-left">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="w-24 px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Cód</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Veículo</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Modelo</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Transportador</th>
                    <th className="w-24 px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredVeiculos.length === 0 ? (
                    <tr><td colSpan="5" className="py-16 text-center text-sm text-gray-500">Nenhum veículo encontrado.</td></tr>
                  ) : filteredVeiculos.map((veiculo) => (
                    <tr
                      key={veiculo.codVeiculo}
                      onClick={() => setSelectedVeiculo(veiculo)}
                      className="group cursor-pointer transition-colors hover:bg-gray-50/80"
                      title="Clique para ver os detalhes"
                    >
                      <td className="px-6 py-4 font-mono text-[13px] text-gray-400">
                        #{veiculo.codVeiculo?.toString().padStart(4, '0')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500"><Car size={17} /></span>
                          <div>
                            <p className="text-[14px] font-medium text-gray-800">{displayPlate(veiculo)}</p>
                            {veiculo.placaMercosul && veiculo.placaVeiculo && (
                              <p className="mt-0.5 text-xs text-gray-400">Anterior: {veiculo.placaVeiculo}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-[13px] font-medium text-gray-700">{veiculo.modelo?.modelo || 'Não informado'}</p>
                      </td>
                      <td className="px-6 py-4 text-[13px] text-gray-600">
                        {veiculo.transportador?.transportador || 'Não informado'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/Veiculos/editar/${veiculo.codVeiculo}`}
                            onClick={(event) => event.stopPropagation()}
                            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                            title="Editar"
                          ><Edit2 size={16} /></Link>
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); handleDelete(veiculo); }}
                            disabled={deletingId === veiculo.codVeiculo}
                            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            title="Excluir"
                          >
                            {deletingId === veiculo.codVeiculo
                              ? <Loader2 size={16} className="animate-spin" />
                              : <Trash2 size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {selectedVeiculo && (
        <EntityDetailsModal
          title={displayPlate(selectedVeiculo)}
          subtitle="Detalhes do veículo"
          onClose={() => setSelectedVeiculo(null)}
          onEdit={() => navigate(`/Veiculos/editar/${selectedVeiculo.codVeiculo}`)}
          fields={[
            { label: 'Código', value: `#${selectedVeiculo.codVeiculo}` },
            { label: 'Placa Mercosul', value: selectedVeiculo.placaMercosul },
            { label: 'Placa antiga', value: selectedVeiculo.placaVeiculo },
            { label: 'Chassi', value: selectedVeiculo.chassi },
            { label: 'Modelo', value: selectedVeiculo.modelo?.modelo },
            { label: 'Transportador', value: selectedVeiculo.transportador?.transportador },
            { label: 'Registro ANTT', value: selectedVeiculo.codANTT },
            { label: 'Cadastrado em', value: formatDate(selectedVeiculo.criado_em) },
            { label: 'Atualizado em', value: formatDate(selectedVeiculo.atualizado_em), fullWidth: true },
          ]}
        />
      )}

      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </AnimatedPage>
  );
}
