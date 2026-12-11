import { useEffect, useState } from 'react';
import { ArrowLeft, Car, Check, Loader2, Plus, Save, Truck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export default function AddVeiculo({ embedded = false, onCancel, onCreated, linkedTransportadorId: linkedTransportadorIdProp = '' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedTransportadorId = linkedTransportadorIdProp || searchParams.get('transportador') || '';
  const [formData, setFormData] = useState({ ...initialForm, codTransportador: linkedTransportadorId });
  const [modelos, setModelos] = useState([]);
  const [transportadores, setTransportadores] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModeloModalOpen, setIsModeloModalOpen] = useState(false);
  const [isTransportadorModalOpen, setIsTransportadorModalOpen] = useState(false);

  useEffect(() => {
    let isActive = true;
    const loadOptions = async () => {
      try {
        const token = localStorage.getItem('token');
        const [modelosData, transportadoresData] = await Promise.all([
          modelosService.getModelos(token),
          transportadoresService.getTransportadores(token),
        ]);
        if (!isActive) return;
        setModelos(modelosData || []);
        setTransportadores(transportadoresData || []);
      } catch (error) {
        console.error('Erro ao carregar opções do veículo:', error);
        if (isActive) notify(error.message || 'Não foi possível carregar as opções.', 'error');
      } finally {
        if (isActive) setLoadingOptions(false);
      }
    };
    loadOptions();
    return () => { isActive = false; };
  }, []);

  const linkedTransportador = transportadores.find(
    (item) => Number(item.codTransp) === Number(linkedTransportadorId),
  );
  const returnPath = linkedTransportadorId ? '/Transportadores' : '/Veiculos';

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
      const payload = {
        placaVeiculo: formData.placaVeiculo.trim(),
        placaMercosul: formData.placaMercosul.trim(),
        chassi: formData.chassi.trim(),
        codModelo: Number(formData.codModelo),
        codTransportador: Number(formData.codTransportador),
        codANTT: formData.codANTT.trim(),
      };
      const result = await veiculosService.createVeiculo(localStorage.getItem('token'), payload);
      notify('Veículo cadastrado com sucesso.', 'success');
      if (embedded) await onCreated?.({ ...payload, codVeiculo: result?.codVeiculo, modelo: modelos.find((item) => item.codModelo === payload.codModelo) });
      else navigate(returnPath);
    } catch (error) {
      console.error('Erro ao cadastrar veículo:', error);
      notify(error.message || 'Não foi possível cadastrar o veículo.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:cursor-not-allowed disabled:opacity-60';
  const sectionTitle = 'flex items-center gap-2 border-b border-gray-100 pb-4 text-sm font-semibold uppercase tracking-wider text-gray-700';

  return (
    <AnimatedPage>
      <div className={`${embedded ? 'px-4 py-5 sm:px-7' : 'min-h-screen bg-[#fafafa] px-5 pb-12 pt-24 sm:px-8'} font-sans text-gray-800`}>
        <div className="mx-auto w-full max-w-5xl">
          {!embedded && <Link to={returnPath} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-black">
            <ArrowLeft size={16} /> Voltar para Veículos
          </Link>}

          {!embedded && <div className="mb-8">
            <h1 className="text-3xl font-light tracking-tight text-gray-900">Novo Veículo</h1>
            <p className="mt-1 text-sm text-gray-500">Cadastre a identificação e os vínculos do veículo.</p>
          </div>}

          {linkedTransportadorId && (
            <div className="mb-6 flex items-center gap-3 rounded-[22px] bg-fresh-grass/25 px-5 py-4 text-sm text-ink-black">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fresh-grass"><Check size={18} /></span>
              <div>
                <p className="font-semibold">Transportador já vinculado</p>
                <p className="mt-0.5 text-stone-gray">
                  O veículo será cadastrado para {linkedTransportador?.transportador || `o transportador #${linkedTransportadorId}`}.
                </p>
              </div>
            </div>
          )}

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
                  <select id="codModelo" name="codModelo" value={formData.codModelo} onChange={handleChange} required disabled={loadingOptions} className={inputClass}>
                    <option value="">{loadingOptions ? 'Carregando modelos...' : 'Selecione um modelo'}</option>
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
                    {!linkedTransportadorId && (
                      <button type="button" onClick={() => setIsTransportadorModalOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                        <Plus size={13} /> Cadastrar transportador
                      </button>
                    )}
                  </div>
                  <select id="codTransportador" name="codTransportador" value={formData.codTransportador} onChange={handleChange} required disabled={loadingOptions || Boolean(linkedTransportadorId)} className={inputClass}>
                    <option value="">Selecione um transportador</option>
                    {transportadores.map((item) => <option key={item.codTransp} value={item.codTransp}>{item.transportador}</option>)}
                  </select>
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-100 pt-6 sm:flex-row">
              {embedded ? <button type="button" onClick={onCancel} className="rounded-xl border border-gray-200 px-6 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">Cancelar</button> : <Link to={returnPath} className="rounded-xl border border-gray-200 px-6 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">Cancelar</Link>}
              <button type="submit" disabled={isSubmitting || loadingOptions} className="flex items-center justify-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white transition-all hover:scale-105 hover:bg-carbon disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {isSubmitting ? 'Salvando...' : 'Salvar Veículo'}
              </button>
            </div>
          </form>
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
