import { useEffect, useState } from 'react';
import { CarFront, Edit2, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AnimatedPage from './AnimatedPage';
import EntityDetailsModal from '../components/EntityDetailsModal';
import Toast from '../components/Toast';
import { confirmAction } from '../components/feedback';
import { marcasService } from '../services/marcasService';
import { modelosService } from '../services/modelosService';

export default function Modelos() {
  const navigate = useNavigate();
  const [modelos, setModelos] = useState([]);
  const [marcas, setMarcas] = useState({});
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModelo, setSelectedModelo] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let isActive = true;

    const loadData = async () => {
      try {
        const token = localStorage.getItem('token');
        const [modelosData, marcasData] = await Promise.all([
          modelosService.getModelos(token),
          marcasService.getMarcas(token),
        ]);

        if (isActive) {
          setModelos(modelosData || []);
          setMarcas(Object.fromEntries((marcasData || []).map((marca) => [marca.codMarca, marca.marca])));
        }
      } catch (error) {
        console.error('Erro ao carregar modelos:', error);
        if (isActive) setToast({ type: 'error', message: error.message || 'Não foi possível carregar os modelos.' });
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadData();
    return () => { isActive = false; };
  }, []);

  const handleDelete = async (modelo) => {
    const confirmed = await confirmAction(
      `Tem certeza que deseja excluir o modelo “${modelo.modelo}”?`,
      { title: 'Excluir modelo', confirmLabel: 'Sim, excluir' }
    );
    if (!confirmed) return;

    try {
      setDeletingId(modelo.codModelo);
      await modelosService.deleteModelo(modelo.codModelo);
      setModelos((current) => current.filter((item) => item.codModelo !== modelo.codModelo));
      if (selectedModelo?.codModelo === modelo.codModelo) setSelectedModelo(null);
      setToast({ type: 'success', message: 'Modelo excluído com sucesso.' });
    } catch (error) {
      console.error('Erro ao excluir modelo:', error);
      setToast({ type: 'error', message: error.message || 'Não foi possível excluir o modelo.' });
    } finally {
      setDeletingId(null);
    }
  };

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('pt-BR');
  const filteredModelos = modelos.filter((modelo) =>
    (modelo.modelo || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
    || (marcas[modelo.codMarca] || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
  );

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
              to="/Modelos/novo"
              className="flex items-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white shadow-md transition-all hover:scale-105 hover:bg-carbon"
            >
              <Plus size={16} /> Novo Modelo
            </Link>
          </div>

          <div className="relative mb-6">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              placeholder="Buscar por modelo ou marca..."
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
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Modelo</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Marca</th>
                    <th className="w-24 px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredModelos.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-16 text-center text-sm text-gray-500">Nenhum modelo encontrado.</td>
                    </tr>
                  ) : filteredModelos.map((modelo) => (
                    <tr
                      key={modelo.codModelo}
                      onClick={() => setSelectedModelo(modelo)}
                      className="group cursor-pointer transition-colors hover:bg-gray-50/80"
                      title="Clique para ver os detalhes"
                    >
                      <td className="px-6 py-4 font-mono text-[13px] text-gray-400">
                        #{modelo.codModelo?.toString().padStart(4, '0')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                            <CarFront size={17} />
                          </span>
                          <span className="text-[14px] font-medium text-gray-800">{modelo.modelo}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[13px] font-medium text-gray-600">
                        {marcas[modelo.codMarca] || `Marca #${modelo.codMarca}`}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/Modelos/editar/${modelo.codModelo}`}
                            onClick={(event) => event.stopPropagation()}
                            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                            title="Editar"
                          >
                            <Edit2 size={16} />
                          </Link>
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); handleDelete(modelo); }}
                            disabled={deletingId === modelo.codModelo}
                            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            title="Excluir"
                          >
                            {deletingId === modelo.codModelo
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

      {selectedModelo && (
        <EntityDetailsModal
          title={selectedModelo.modelo}
          subtitle="Detalhes do modelo"
          onClose={() => setSelectedModelo(null)}
          onEdit={() => navigate(`/Modelos/editar/${selectedModelo.codModelo}`)}
          fields={[
            { label: 'Código', value: `#${selectedModelo.codModelo}` },
            { label: 'Modelo', value: selectedModelo.modelo },
            { label: 'Marca', value: marcas[selectedModelo.codMarca] || `#${selectedModelo.codMarca}` },
            { label: 'Cadastrado em', value: formatDate(selectedModelo.criado_em) },
            { label: 'Atualizado em', value: formatDate(selectedModelo.atualizado_em), fullWidth: true },
          ]}
        />
      )}

      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </AnimatedPage>
  );
}
