import { useEffect, useState } from 'react';
import { ArrowLeft, CarFront, Loader2, Plus, Save, Tag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AnimatedPage from '../AnimatedPage';
import { notify } from '../../components/feedback';
import { marcasService } from '../../services/marcasService';
import { modelosService } from '../../services/modelosService';

export default function AddModelo() {
  const navigate = useNavigate();
  const [marcas, setMarcas] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ modelo: '', codMarca: '' });

  useEffect(() => {
    let isActive = true;

    const loadMarcas = async () => {
      try {
        const data = await marcasService.getMarcas();
        if (isActive) setMarcas(data || []);
      } catch (error) {
        console.error('Erro ao carregar marcas:', error);
        if (isActive) notify(error.message || 'Não foi possível carregar as marcas.', 'error');
      } finally {
        if (isActive) setLoadingOptions(false);
      }
    };

    loadMarcas();
    return () => { isActive = false; };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setIsSubmitting(true);
      await modelosService.createModelo({
        modelo: formData.modelo.trim(),
        codMarca: Number(formData.codMarca),
      });
      notify('Modelo cadastrado com sucesso.', 'success');
      navigate('/Modelos');
    } catch (error) {
      console.error('Erro ao criar modelo:', error);
      notify(error.message || 'Não foi possível cadastrar o modelo.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black';

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] px-8 pb-12 pt-24 font-sans text-gray-800">
        <div className="mx-auto w-full max-w-3xl">
          <Link to="/Modelos" className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-black">
            <ArrowLeft size={16} /> Voltar para Modelos
          </Link>

          <div className="mb-8">
            <h1 className="text-3xl font-light tracking-tight text-gray-900">Novo Modelo</h1>
            <p className="mt-1 text-sm text-gray-500">Informe o modelo e selecione sua marca.</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-6 rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-4 text-sm font-semibold uppercase tracking-wider text-gray-700">
              <CarFront size={16} className="text-gray-400" /> Dados do modelo
            </div>

            <div className="grid gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-gray-700" htmlFor="modelo">
                  Nome do modelo <span className="text-red-500">*</span>
                </label>
                <input
                  id="modelo"
                  name="modelo"
                  value={formData.modelo}
                  onChange={(event) => setFormData((current) => ({ ...current, modelo: event.target.value }))}
                  required
                  placeholder="Ex: FH 540, Sprinter 417"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-gray-700" htmlFor="codMarca">
                    Marca <span className="text-red-500">*</span>
                  </label>
                  <Link to="/Marcas/novo" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                    <Plus size={13} /> Nova marca
                  </Link>
                </div>
                <div className="relative">
                  <Tag size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <select
                    id="codMarca"
                    name="codMarca"
                    value={formData.codMarca}
                    onChange={(event) => setFormData((current) => ({ ...current, codMarca: event.target.value }))}
                    required
                    disabled={loadingOptions}
                    className={`${inputClass} appearance-none pl-11 disabled:cursor-wait disabled:opacity-60`}
                  >
                    <option value="">{loadingOptions ? 'Carregando marcas...' : 'Selecione uma marca'}</option>
                    {marcas.map((marca) => <option key={marca.codMarca} value={marca.codMarca}>{marca.marca}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-4 border-t border-gray-100 pt-6">
              <Link to="/Modelos" className="rounded-xl border border-gray-200 px-6 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50">
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || loadingOptions}
                className="flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white transition-all hover:scale-105 hover:bg-carbon disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {isSubmitting ? 'Salvando...' : 'Salvar Modelo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AnimatedPage>
  );
}
