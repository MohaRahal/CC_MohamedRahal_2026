import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Save } from 'lucide-react';
import AnimatedPage from '../pages/AnimatedPage';
import ProductDependencySelector from './ProductDependencySelector';
import { produtosService } from '../services/produtosService';
import { marcasService } from '../services/marcasService';
import { gruposService } from '../services/gruposService';
import { unidadeMedidasService } from '../services/unidadeMedidasService';

const empty = { produto: '', codMarca: '', codGrupo: '', codUnidade: '', codigoBarras: '', pesoBruto: '', pesoLiq: '', saldoProd: '', precoVenda: '', precoCompra: '', custoMedioProd: '' };
const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-ink-black focus:bg-white';

export default function ProdutoForm({ produtoData, id, embedded = false, onCancel, onCreated }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries({ ...empty, ...produtoData }).map(([key, value]) => [key, value ?? ''])));
  const [options, setOptions] = useState({ marca: [], grupo: [], unidade: [] });
  const [selector, setSelector] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([marcasService.getMarcas(), gruposService.getGrupos(), unidadeMedidasService.getUnidades(localStorage.getItem('token'))])
      .then(([marca, grupo, unidade]) => setOptions({ marca: marca || [], grupo: grupo || [], unidade: unidade || [] }))
      .catch((err) => setError(err.message));
  }, []);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        produto: form.produto.trim(), codMarca: Number(form.codMarca), codGrupo: Number(form.codGrupo), codUnidade: Number(form.codUnidade),
        codigoBarras: form.codigoBarras || '', pesoBruto: form.pesoBruto === '' ? null : Number(form.pesoBruto),
        pesoLiq: form.pesoLiq === '' ? null : Number(form.pesoLiq), precoVenda: Number(form.precoVenda), precoCompra: Number(form.precoCompra),
      };
      if (!id) { payload.saldoProd = 0; payload.custoMedioProd = Number(form.precoCompra || 0); }
      if (id) await produtosService.updateProduto(id, payload);
      else { const created = await produtosService.createProduto(payload); if (embedded) { await onCreated?.(created); return; } }
      navigate('/Estoque');
    } catch (err) { setError(err.message || 'Não foi possível salvar o produto.'); }
    finally { setSaving(false); }
  };

  const dependencies = [
    { kind: 'marca', label: 'Marca', field: 'codMarca', id: 'codMarca', name: 'marca' },
    { kind: 'grupo', label: 'Grupo', field: 'codGrupo', id: 'codGrupo', name: 'grupo' },
    { kind: 'unidade', label: 'Unidade de medida', field: 'codUnidade', id: 'codUnidade', name: 'unidade' },
  ];

  return <AnimatedPage><div className={`${embedded ? 'p-5 sm:p-7' : 'mx-auto min-h-screen w-full max-w-5xl bg-cream-paper px-4 pb-16 pt-24 sm:px-8'}`}>
    <form onSubmit={submit} className="space-y-6">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <section className="rounded-[28px] border border-sandstone/70 bg-white p-6"><h2 className="mb-5 text-lg font-semibold">Dados do produto</h2><div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm">Descrição *<input name="produto" value={form.produto} onChange={change} required className={`${inputClass} mt-2`} /></label>
        <label className="text-sm">Código de barras<input name="codigoBarras" value={form.codigoBarras} onChange={change} className={`${inputClass} mt-2`} /></label>
        {dependencies.map((dependency) => {
          const selected = options[dependency.kind].find((item) => String(item[dependency.id]) === String(form[dependency.field]));
          return <div key={dependency.kind}><label className="text-sm">{dependency.label} *</label><button type="button" onClick={() => setSelector(dependency.kind)} className={`${inputClass} mt-2 flex items-center justify-between gap-3 text-left`}><span>{selected?.[dependency.name] || `Selecionar ${dependency.label.toLowerCase()}`}</span><Plus size={17} /></button></div>;
        })}
        <label className="text-sm">Peso bruto (kg)<input name="pesoBruto" value={form.pesoBruto} onChange={change} type="number" min="0" step="0.01" className={`${inputClass} mt-2`} /></label>
        <label className="text-sm">Peso líquido (kg)<input name="pesoLiq" value={form.pesoLiq} onChange={change} type="number" min="0" step="0.01" className={`${inputClass} mt-2`} /></label>
      </div></section>
      <section className="rounded-[28px] border border-sandstone/70 bg-white p-6"><h2 className="mb-5 text-lg font-semibold">Preços e estoque</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">Preço de compra *<input name="precoCompra" value={form.precoCompra} onChange={change} required type="number" min="0" step="0.01" className={`${inputClass} mt-2`} /></label>
        <label className="text-sm">Preço de venda *<input name="precoVenda" value={form.precoVenda} onChange={change} required type="number" min="0" step="0.01" className={`${inputClass} mt-2`} /></label>
        {!id ? <label className="text-sm">Saldo inicial<input value="0" type="number" disabled className={`${inputClass} mt-2 cursor-not-allowed opacity-60`} /><span className="mt-1 block text-xs text-stone-gray">O saldo entra pelas compras.</span></label> : <div className="text-sm">Saldo atual<div className={`${inputClass} mt-2`}>{form.saldoProd || 0}</div></div>}
        <div className="text-sm">Custo médio<div className={`${inputClass} mt-2`}>{Number(id ? form.custoMedioProd || 0 : form.precoCompra || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div></div>
      </div><p className="mt-4 text-xs text-stone-gray">O custo médio é atualizado automaticamente pelas entradas de compra.</p></section>
      <div className="flex justify-end gap-3">{embedded ? <button type="button" onClick={onCancel} className="rounded-full border border-sandstone px-6 py-3 text-sm">Cancelar</button> : <Link to="/Estoque" className="rounded-full border border-sandstone px-6 py-3 text-sm">Cancelar</Link>}<button disabled={saving || !form.codMarca || !form.codGrupo || !form.codUnidade} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-6 py-3 text-sm text-white disabled:opacity-50"><Save size={17} /> {saving ? 'Salvando...' : 'Salvar produto'}</button></div>
    </form>
    {selector && <ProductDependencySelector kind={selector} onClose={() => setSelector(null)} onSelect={(item, updated) => { setOptions((current) => ({ ...current, [selector]: updated })); setForm((current) => ({ ...current, [dependencies.find((entry) => entry.kind === selector).field]: String(item[dependencies.find((entry) => entry.kind === selector).id]) })); }} />}
  </div></AnimatedPage>;
}
