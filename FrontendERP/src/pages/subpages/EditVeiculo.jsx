import { useEffect, useState } from 'react';
import { ArrowLeft, Car, Loader2, Plus, Save, Truck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AnimatedPage from '../AnimatedPage';
import { notify } from '../../components/feedback';
import { CreateModeloModal, CreateTransportadorModal } from '../../components/VehicleDependencyModals';
import { modelosService } from '../../services/modelosService';
import { transportadoresService } from '../../services/transportadoresService';
import { veiculosService } from '../../services/veiculosService';

const initialForm = {
  placaVeiculo: '', placaMercosul: '', chassi: '', codModelo: '',
  codTransportador: '', codANTT: '',
};

export default function EditVeiculo() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [formData, setFormData] = useState(initialForm);
  const [modelos, setModelos] = useState([]);
  const [transportadores, setTransportadores] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModeloModalOpen, setIsModeloModalOpen] = useState(false);
  const [isTransportadorModalOpen, setIsTransportadorModalOpen] = useState(false);

  useEffect(() => {
    let isActive = true;
    const loadData = async () => {
      try {
        const token = localStorage.getItem('token');
        const [modelosData, transportadoresData, veiculo] = await Promise.all([
          modelosService.getModelos(token),
          transportadoresService.getTransportadores(token),
          veiculosService.getVeiculo(token, id),
        ]);
        if (!isActive) return;

        setModelos(modelosData || []);
        setTransportadores(transportadoresData || []);
        setFormData({
          placaVeiculo: veiculo.placaVeiculo || '',
          placaMercosul: veiculo.placaMercosul || '',
          chassi: veiculo.chassi || '',
          codModelo: veiculo.codModelo ? String(veiculo.codModelo) : '',
          codTransportador: veiculo.codTransportador ? String(veiculo.codTransportador) : '',
          codANTT: veiculo.codANTT || '',
        });
      } catch (error) {
        console.error('Erro ao carregar veículo:', error);
        notify(error.message || 'Não foi possível carregar o veículo.', 'error');
        navigate('/Veiculos');
      } finally {
        if (isActive) setFetching(false);
      }
    };
    loadData();
    return () => { isActive = false; };
  }, [id, navigate]);

  const handleModeloSelected = (modelo) => {
    setModelos((current) => [...current.filter((item) => item.codModelo !== modelo.codModelo), modelo]
      .sort((a, b) => a.modelo.localeCompare(b.modelo, 'pt-BR')));
    setFormData((current) => ({ ...current, codModelo: String(modelo.codModelo) }));
  };

  const handleTransportadorCreated = (transportador) => {
    setTransportadores((current) => [...current, transportador].sort((a, b) => a.transportador.localeCompare(b.transportador, 'pt-BR')));
    setFormData((current) => ({ ...current, codTransportador: String(transportador.codTransp) }));
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: ['placaVeiculo', 'placaMercosul', 'chassi', 'codANTT'].includes(name) ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.placaVeiculo.trim() && !formData.placaMercosul.trim()) {
      notify('Informe a placa antiga ou a placa Mercosul.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      await veiculosService.updateVeiculo(localStorage.getItem('token'), id, {
        placaVeiculo: formData.placaVeiculo.trim(),
        placaMercosul: formData.placaMercosul.trim(),
        chassi: formData.chassi.trim(),
        codModelo: Number(formData.codModelo),
        codTransportador: Number(formData.codTransportador),
        codANTT: formData.codANTT.trim(),
      });
      notify('Veículo atualizado com sucesso.', 'success');
      navigate('/Veiculos');
    } catch (error) {
      console.error('Erro ao atualizar veículo:', error);
      notify(error.message || 'Não foi possível atualizar o veículo.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:cursor-not-allowed disabled:opacity-60';
  const sectionTitle = 'flex items-center gap-2 border-b border-gray-100 pb-4 text-sm font-semibold uppercase tracking-wider text-gray-700';

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] px-5 pb-12 pt-24 font-sans text-gray-800 sm:px-8">
        <div className="mx-auto w-full max-w-5xl">
          <Link to="/Veiculos" className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-black">
            <ArrowLeft size={16} /> Voltar para Veículos
          </Link>

          <div className="mb-8">
            <h1 className="text-3xl font-light tracking-tight text-gray-900">Editar Veículo</h1>
            <p className="mt-1 text-sm text-gray-500">Atualize a identificação e os vínculos do veículo.</p>
          </div>

          {fetching ? (
            <div className="flex items-center justify-center rounded-2xl border border-gray-100 bg-white py-24 shadow-sm">
              <Loader2 className="animate-spin text-gray-400" size={30} />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-8 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
              <section className="grid gap-6">
                <div className={sectionTitle}><Car size={16} className="text-gray-400" /> Identificação</div>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="placaMercosul" className="text-sm font-medium text-gray-700">Placa Mercosul</label>
                    <input id="placaMercosul" name="placaMercosul" maxLength="7" value={formData.placaMercosul} onChange={handleChange} placeholder="ABC1D23" className={inputClass} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="placaVeiculo" className="text-sm font-medium text-gray-700">Placa antiga</label>
                    <input id="placaVeiculo" name="placaVeiculo" maxLength="8" value={formData.placaVeiculo} onChange={handleChange} placeholder="ABC-1234" className={inputClass} />
                  </div>
                  <div className="flex flex-col gap-2 md:col-span-2">
                    <label htmlFor="chassi" className="text-sm font-medium text-gray-700">Chassi</label>
                    <input id="chassi" name="chassi" value={formData.chassi} onChange={handleChange} placeholder="Número do chassi" className={inputClass} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="codANTT" className="text-sm font-medium text-gray-700">Registro ANTT</label>
                    <input id="codANTT" name="codANTT" value={formData.codANTT} onChange={handleChange} placeholder="Registro ANTT" className={inputClass} />
                  </div>
                </div>
              </section>

              <section className="grid gap-6">
                <div className={sectionTitle}><Car size={16} className="text-gray-400" /> Modelo</div>
                <div className="grid gap-6">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="codModelo" className="text-sm font-medium text-gray-700">Modelo <span className="text-red-500">*</span></label>
                      <button type="button" onClick={() => setIsModeloModalOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                        <Plus size={13} /> Cadastrar modelo
                      </button>
                    </div>
                    <select id="codModelo" name="codModelo" value={formData.codModelo} onChange={handleChange} required className={inputClass}>
                      <option value="">Selecione um modelo</option>
                      {modelos.map((modelo) => <option key={modelo.codModelo} value={modelo.codModelo}>{modelo.modelo}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section className="grid gap-6">
                <div className={sectionTitle}><Truck size={16} className="text-gray-400" /> Vínculos</div>
                <div className="grid gap-6">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="codTransportador" className="text-sm font-medium text-gray-700">Transportador <span className="text-red-500">*</span></label>
                      <button type="button" onClick={() => setIsTransportadorModalOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                        <Plus size={13} /> Cadastrar transportador
                      </button>
                    </div>
                    <select id="codTransportador" name="codTransportador" value={formData.codTransportador} onChange={handleChange} required className={inputClass}>
                      <option value="">Selecione um transportador</option>
                      {transportadores.map((item) => <option key={item.codTransp} value={item.codTransp}>{item.transportador}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-100 pt-6 sm:flex-row">
                <Link to="/Veiculos" className="rounded-xl border border-gray-200 px-6 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">Cancelar</Link>
                <button type="submit" disabled={isSubmitting} className="flex items-center justify-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white transition-all hover:scale-105 hover:bg-carbon disabled:cursor-not-allowed disabled:opacity-60">
                  {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {isModeloModalOpen && (
        <CreateModeloModal onClose={() => setIsModeloModalOpen(false)} onSelected={handleModeloSelected} />
      )}
      {isTransportadorModalOpen && (
        <CreateTransportadorModal onClose={() => setIsTransportadorModalOpen(false)} onCreated={handleTransportadorCreated} />
      )}
    </AnimatedPage>
  );
}
